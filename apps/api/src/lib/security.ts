import type { AdminPermissionCode } from '@arcadex/types';
import type { AdminContext, Env, RequestMeta } from '../types';
import { errorResponse, log } from './http';
import {
  isSupabaseAdminConfigured,
  supabaseRest,
  verifySupabaseJwt,
} from './supabaseAdmin';

const memoryBuckets = new Map<string, { count: number; resetAtMs: number }>();

export async function checkRateLimit(
  env: Env,
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; remaining: number; resetAt: string }> {
  const now = Date.now();
  const existingMem = memoryBuckets.get(bucketKey);
  if (existingMem && existingMem.resetAtMs > now) {
    if (existingMem.count >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: new Date(existingMem.resetAtMs).toISOString(),
      };
    }
    existingMem.count += 1;
  } else {
    memoryBuckets.set(bucketKey, { count: 1, resetAtMs: now + windowSeconds * 1000 });
  }

  // Persist across Worker isolates when Supabase is configured
  if (isSupabaseAdminConfigured(env)) {
    try {
      const { data: rows } = await supabaseRest<
        Array<{ bucket_key: string; count: number; reset_at: string }>
      >(env, `rate_limit_buckets?bucket_key=eq.${encodeURIComponent(bucketKey)}&select=*`);

      const current = rows[0];
      const nextResetIso = new Date(now + windowSeconds * 1000).toISOString();

      if (!current || new Date(current.reset_at).getTime() <= now) {
        await supabaseRest(env, 'rate_limit_buckets?on_conflict=bucket_key', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: { bucket_key: bucketKey, count: 1, reset_at: nextResetIso },
        });
        return { allowed: true, remaining: Math.max(0, maxRequests - 1), resetAt: nextResetIso };
      }

      if (current.count >= maxRequests) {
        return { allowed: false, remaining: 0, resetAt: current.reset_at };
      }

      await supabaseRest(
        env,
        `rate_limit_buckets?bucket_key=eq.${encodeURIComponent(bucketKey)}`,
        {
          method: 'PATCH',
          body: { count: current.count + 1 },
        },
      );
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - (current.count + 1)),
        resetAt: current.reset_at,
      };
    } catch (err) {
      log('warn', 'rate_limit_db_fallback', {
        bucketKey,
        error: err instanceof Error ? err.message : 'unknown',
      });
    }
  }

  const mem = memoryBuckets.get(bucketKey)!;
  return {
    allowed: mem.count <= maxRequests,
    remaining: Math.max(0, maxRequests - mem.count),
    resetAt: new Date(mem.resetAtMs).toISOString(),
  };
}

interface AdminRow {
  id: string;
  email: string;
  display_name: string;
  role_id: string;
  status: 'active' | 'suspended' | 'revoked';
  token_valid_after: string;
  admin_roles: {
    id: string;
    slug: string;
    name: string;
    admin_role_permissions: Array<{
      admin_permissions: { code: AdminPermissionCode } | null;
    }>;
  } | null;
}

export async function authenticateAdmin(
  request: Request,
  env: Env,
  meta: RequestMeta,
  cors: Record<string, string>,
  requiredPermission?: AdminPermissionCode,
): Promise<{ ok: true; ctx: AdminContext } | { ok: false; response: Response }> {
  if (!isSupabaseAdminConfigured(env)) {
    return {
      ok: false,
      response: errorResponse(
        'Backend Supabase credentials are not configured.',
        503,
        cors,
        'SUPABASE_NOT_CONFIGURED',
      ),
    };
  }

  const authHeader = request.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return {
      ok: false,
      response: errorResponse('Missing authorization token.', 401, cors, 'UNAUTHORIZED'),
    };
  }

  try {
    const { user, iat } = await verifySupabaseJwt(env, token);
    const select =
      'id,email,display_name,role_id,status,token_valid_after,admin_roles(id,slug,name,admin_role_permissions(admin_permissions(code)))';
    const { data: admins } = await supabaseRest<AdminRow[]>(
      env,
      `admin_users?id=eq.${encodeURIComponent(user.id)}&select=${encodeURIComponent(select)}`,
    );

    const admin = admins[0];
    if (!admin) {
      await writeAuditLog(env, {
        adminId: user.id,
        adminEmail: user.email ?? '',
        action: 'auth.unauthorized_admin_access',
        resourceType: 'admin_panel',
        resourceId: user.id,
        afterData: { path: new URL(request.url).pathname },
        ipHash: meta.ipHash,
        userAgent: meta.userAgent,
      });
      return {
        ok: false,
        response: errorResponse('Administrator account not found.', 403, cors, 'NOT_AN_ADMIN'),
      };
    }

    if (admin.status !== 'active') {
      return {
        ok: false,
        response: errorResponse(
          `Administrator account is ${admin.status}.`,
          403,
          cors,
          'ADMIN_INACTIVE',
        ),
      };
    }

    const validAfterSec = Math.floor(new Date(admin.token_valid_after).getTime() / 1000);
    if (iat + 2 < validAfterSec) {
      return {
        ok: false,
        response: errorResponse(
          'Your session was revoked. Please sign in again.',
          401,
          cors,
          'SESSION_REVOKED',
        ),
      };
    }

    const permissions = new Set<AdminPermissionCode>();
    for (const rp of admin.admin_roles?.admin_role_permissions ?? []) {
      if (rp.admin_permissions?.code) {
        permissions.add(rp.admin_permissions.code);
      }
    }

    if (requiredPermission && !permissions.has(requiredPermission)) {
      return {
        ok: false,
        response: errorResponse(
          `Missing required permission: ${requiredPermission}`,
          403,
          cors,
          'FORBIDDEN',
        ),
      };
    }

    return {
      ok: true,
      ctx: {
        adminId: admin.id,
        email: admin.email,
        displayName: admin.display_name,
        roleId: admin.role_id,
        roleSlug: admin.admin_roles?.slug ?? 'unknown',
        roleName: admin.admin_roles?.name ?? 'Unknown',
        permissions,
        tokenIat: iat,
        ipHash: meta.ipHash,
        userAgent: meta.userAgent,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Authentication failed.';
    return {
      ok: false,
      response: errorResponse(message, 401, cors, 'AUTH_FAILED'),
    };
  }
}

export async function writeAuditLog(
  env: Env,
  params: {
    adminId: string | null;
    adminEmail: string;
    action: string;
    resourceType: string;
    resourceId?: string;
    beforeData?: Record<string, unknown> | null;
    afterData?: Record<string, unknown> | null;
    ipHash: string;
    userAgent: string;
  },
): Promise<void> {
  if (!isSupabaseAdminConfigured(env)) return;
  try {
    await supabaseRest(env, 'admin_audit_logs', {
      method: 'POST',
      body: {
        admin_id: params.adminId,
        admin_email: params.adminEmail,
        action: params.action,
        resource_type: params.resourceType,
        resource_id: params.resourceId ?? '',
        before_data: params.beforeData ?? null,
        after_data: params.afterData ?? null,
        ip_hash: params.ipHash,
        user_agent: params.userAgent,
      },
    });
  } catch (err) {
    log('error', 'audit_log_write_failed', {
      action: params.action,
      error: err instanceof Error ? err.message : 'unknown',
    });
  }
}

/**
 * Sanitizes CMS HTML before storing or rendering static pages.
 * Strips dangerous tags, inline event handlers, and javascript:/data: URIs.
 */
export function sanitizeCmsHtml(rawHtml: string): string {
  return rawHtml
    .replace(/<\s*(script|iframe|object|embed|form|style|link|meta|base)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|form|style|link|meta|base)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(['"])\s*(javascript|vbscript|data):[^'"]*\2/gi, '$1=$2#$2')
    .trim();
}

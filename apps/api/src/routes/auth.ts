import { z } from 'zod';
import type { Env, RequestMeta } from '../types';
import { errorResponse, jsonResponse, parseJsonBody } from '../lib/http';
import {
  authenticateAdmin,
  checkRateLimit,
  writeAuditLog,
} from '../lib/security';
import { supabaseRest } from '../lib/supabaseAdmin';

const loginAttemptSchema = z.object({
  email: z.string().email().max(200),
  success: z.boolean().optional(),
  reason: z.string().max(200).optional(),
});

export async function handleAuthRoutes(
  request: Request,
  env: Env,
  meta: RequestMeta,
  cors: Record<string, string>,
  pathname: string,
): Promise<Response | null> {
  // Rate-limited preflight / attempt check before Supabase signInWithPassword
  if (pathname === '/api/admin/auth/login-check' && request.method === 'POST') {
    const body = await parseJsonBody(request);
    const parsed = loginAttemptSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Valid email is required.', 400, cors, 'VALIDATION_ERROR');
    }

    const emailKey = parsed.data.email.trim().toLowerCase();
    const ipRate = await checkRateLimit(env, `admin-login:ip:${meta.ipHash}`, 15, 900);
    const emailRate = await checkRateLimit(env, `admin-login:email:${emailKey}`, 8, 900);

    if (!ipRate.allowed || !emailRate.allowed) {
      await writeAuditLog(env, {
        adminId: null,
        adminEmail: emailKey,
        action: 'auth.login_rate_limited',
        resourceType: 'admin_auth',
        afterData: { ipRateRemaining: ipRate.remaining, emailRateRemaining: emailRate.remaining },
        ipHash: meta.ipHash,
        userAgent: meta.userAgent,
      });
      return errorResponse(
        'Too many login attempts. Please wait 15 minutes before trying again.',
        429,
        cors,
        'RATE_LIMITED',
      );
    }

    return jsonResponse(
      {
        allowed: true,
        remaining: Math.min(ipRate.remaining, emailRate.remaining),
      },
      200,
      cors,
    );
  }

  // Record failed login attempt (no auth token yet)
  if (pathname === '/api/admin/auth/login-failed' && request.method === 'POST') {
    const body = await parseJsonBody(request);
    const parsed = loginAttemptSchema.safeParse(body);
    if (parsed.success) {
      await writeAuditLog(env, {
        adminId: null,
        adminEmail: parsed.data.email.trim().toLowerCase(),
        action: 'auth.login_failed',
        resourceType: 'admin_auth',
        afterData: { reason: parsed.data.reason ?? 'invalid_credentials' },
        ipHash: meta.ipHash,
        userAgent: meta.userAgent,
      });
    }
    return jsonResponse({ recorded: true }, 200, cors);
  }

  // Verify active admin session + return profile & RBAC permissions
  if (pathname === '/api/admin/auth/session' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors);
    if (!auth.ok) return auth.response;

    await supabaseRest(env, `admin_users?id=eq.${encodeURIComponent(auth.ctx.adminId)}`, {
      method: 'PATCH',
      body: { last_login_at: new Date().toISOString() },
    });

    return jsonResponse(
      {
        admin: {
          id: auth.ctx.adminId,
          email: auth.ctx.email,
          displayName: auth.ctx.displayName,
          roleId: auth.ctx.roleId,
          roleSlug: auth.ctx.roleSlug,
          roleName: auth.ctx.roleName,
          permissions: Array.from(auth.ctx.permissions),
        },
      },
      200,
      cors,
    );
  }

  // Record successful login event
  if (pathname === '/api/admin/auth/login-success' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors);
    if (!auth.ok) return auth.response;

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'auth.login_success',
      resourceType: 'admin_auth',
      resourceId: auth.ctx.adminId,
      afterData: { role: auth.ctx.roleSlug },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ recorded: true }, 200, cors);
  }

  // Logout & optional revoke all sessions for this admin
  if (pathname === '/api/admin/auth/logout' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors);
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody<{ revokeAll?: boolean }>(request);
    if (body?.revokeAll) {
      await supabaseRest(env, `admin_users?id=eq.${encodeURIComponent(auth.ctx.adminId)}`, {
        method: 'PATCH',
        body: { token_valid_after: new Date().toISOString() },
      });
    }

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: body?.revokeAll ? 'auth.logout_revoke_all' : 'auth.logout',
      resourceType: 'admin_auth',
      resourceId: auth.ctx.adminId,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ ok: true }, 200, cors);
  }

  return null;
}

import { z } from 'zod';
import type { Env, RequestMeta } from '../types';
import { errorResponse, jsonResponse, parseJsonBody } from '../lib/http';
import { authenticateAdmin, writeAuditLog } from '../lib/security';
import { authAdminRequest, supabaseRest, type SupabaseAuthUser } from '../lib/supabaseAdmin';

const userStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
  reason: z.string().trim().max(300).default(''),
});

interface DbProfileRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  status: 'active' | 'suspended' | 'deleted';
  suspended_reason: string;
  suspended_at: string | null;
  last_active_at: string | null;
  total_plays: number;
  total_playtime_seconds: number;
  streak_days: number;
  created_at: string;
  updated_at: string;
}

export async function handleUserRoutes(
  request: Request,
  env: Env,
  meta: RequestMeta,
  cors: Record<string, string>,
  pathname: string,
): Promise<Response | null> {
  if (pathname === '/api/admin/users' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'users:read');
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase();
    const status = (url.searchParams.get('status') ?? 'all').trim();
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') ?? 25) || 25));
    const offset = (page - 1) * limit;

    const filters = ['select=*', 'order=created_at.desc', `limit=${limit}`, `offset=${offset}`];
    if (status && status !== 'all') filters.push(`status=eq.${encodeURIComponent(status)}`);
    else filters.push('status=neq.deleted');

    if (search) {
      const safe = search.replace(/[*(),]/g, '');
      filters.push(`or=(username.ilike.*${encodeURIComponent(safe)}*,display_name.ilike.*${encodeURIComponent(safe)}*)`);
    }

    const [{ data: profiles, count }, authRes, { data: adminRows }] = await Promise.all([
      supabaseRest<DbProfileRow[]>(env, `profiles?${filters.join('&')}`, { prefer: 'count=exact' }),
      authAdminRequest<{ users?: SupabaseAuthUser[] }>(env, `users?page=${page}&per_page=100`).catch(
        () => ({ users: [] as SupabaseAuthUser[] }),
      ),
      supabaseRest<Array<{ id: string; admin_roles: { name: string } | null }>>(
        env,
        'admin_users?select=id,admin_roles(name)',
      ).catch(() => ({ data: [] as Array<{ id: string; admin_roles: { name: string } | null }> })),
    ]);

    const emailMap = new Map<string, { email: string; lastSignIn: string | null }>();
    for (const u of authRes.users ?? []) {
      emailMap.set(u.id, { email: u.email ?? '', lastSignIn: u.last_sign_in_at ?? null });
    }
    const adminMap = new Map<string, string>();
    for (const a of adminRows) {
      adminMap.set(a.id, a.admin_roles?.name ?? 'Admin');
    }

    const users = profiles.map((p) => ({
      id: p.id,
      username: p.username,
      displayName: p.display_name,
      email: emailMap.get(p.id)?.email ?? '',
      avatarUrl: p.avatar_url,
      status: p.status,
      role: adminMap.get(p.id) ?? 'Player',
      totalPlays: p.total_plays,
      totalPlaytimeSeconds: p.total_playtime_seconds,
      streakDays: p.streak_days,
      lastActiveAt: p.last_active_at ?? emailMap.get(p.id)?.lastSignIn ?? null,
      createdAt: p.created_at,
    }));

    return jsonResponse({ users, total: count ?? users.length, page, limit }, 200, cors);
  }

  const match = pathname.match(/^\/api\/admin\/users\/([^/]+)(?:\/([^/]+))?$/);
  if (!match) return null;

  const userId = decodeURIComponent(match[1]);
  const action = match[2] ?? '';

  if (!action && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'users:read');
    if (!auth.ok) return auth.response;

    const [{ data: profiles }, authUser, { data: sessions }, { data: scores }] = await Promise.all([
      supabaseRest<DbProfileRow[]>(env, `profiles?id=eq.${encodeURIComponent(userId)}&select=*`),
      authAdminRequest<SupabaseAuthUser>(env, `users/${encodeURIComponent(userId)}`).catch(() => null),
      supabaseRest<unknown[]>(
        env,
        `game_sessions?user_id=eq.${encodeURIComponent(userId)}&select=*,games(title,slug)&order=started_at.desc&limit=25`,
      ),
      supabaseRest<unknown[]>(
        env,
        `scores?user_id=eq.${encodeURIComponent(userId)}&select=*,games(title,slug)&order=created_at.desc&limit=25`,
      ),
    ]);

    if (!profiles[0]) return errorResponse('User not found.', 404, cors, 'NOT_FOUND');

    return jsonResponse(
      {
        profile: {
          ...profiles[0],
          email: authUser?.email ?? '',
          lastSignInAt: authUser?.last_sign_in_at ?? null,
        },
        sessions,
        scores,
      },
      200,
      cors,
    );
  }

  if (action === 'status' && request.method === 'PATCH') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'users:manage');
    if (!auth.ok) return auth.response;

    if (userId === auth.ctx.adminId) {
      return errorResponse('You cannot suspend your own account.', 400, cors, 'SELF_ACTION_BLOCKED');
    }

    const body = await parseJsonBody(request);
    const parsed = userStatusSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid user status payload.', 400, cors, 'VALIDATION_ERROR');
    }

    const { status, reason } = parsed.data;
    const isSuspending = status === 'suspended';

    await supabaseRest(env, `profiles?id=eq.${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: {
        status,
        suspended_reason: isSuspending ? reason : '',
        suspended_at: isSuspending ? new Date().toISOString() : null,
      },
    });

    // Enforce ban at Supabase Auth layer too
    await authAdminRequest(env, `users/${encodeURIComponent(userId)}`, 'PUT', {
      ban_duration: isSuspending ? '876000h' : 'none',
    }).catch(() => undefined);

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: isSuspending ? 'user.suspend' : 'user.reactivate',
      resourceType: 'user',
      resourceId: userId,
      afterData: { status, reason },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ ok: true, status }, 200, cors);
  }

  if (!action && request.method === 'DELETE') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'users:manage');
    if (!auth.ok) return auth.response;

    if (userId === auth.ctx.adminId) {
      return errorResponse('You cannot delete your own account.', 400, cors, 'SELF_ACTION_BLOCKED');
    }

    const hard = new URL(request.url).searchParams.get('hard') === 'true';
    if (hard) {
      await authAdminRequest(env, `users/${encodeURIComponent(userId)}`, 'DELETE');
    } else {
      await supabaseRest(env, `profiles?id=eq.${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        body: { status: 'deleted', deleted_at: new Date().toISOString() },
      });
      await authAdminRequest(env, `users/${encodeURIComponent(userId)}`, 'PUT', {
        ban_duration: '876000h',
      }).catch(() => undefined);
    }

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: hard ? 'user.hard_delete' : 'user.soft_delete',
      resourceType: 'user',
      resourceId: userId,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ deleted: true, hard }, 200, cors);
  }

  return null;
}

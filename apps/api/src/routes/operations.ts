import { z } from 'zod';
import type { Env, RequestMeta } from '../types';
import { errorResponse, jsonResponse, parseJsonBody } from '../lib/http';
import { authenticateAdmin, sanitizeCmsHtml, writeAuditLog } from '../lib/security';
import {
  authAdminRequest,
  isSupabaseAdminConfigured,
  supabaseRest,
  type SupabaseAuthUser,
} from '../lib/supabaseAdmin';

const challengeSchema = z.object({
  title: z.string().trim().min(2).max(120),
  gameId: z.string().uuid(),
  slotKey: z.string().trim().min(1).max(40).default('daily'),
  instructions: z.string().trim().max(2000).default(''),
  difficulty: z.enum(['easy', 'medium', 'hard', 'expert']).default('medium'),
  rewardType: z.string().trim().max(40).default('xp'),
  rewardValue: z.number().int().min(0).max(100000).default(100),
  rewardLabel: z.string().trim().max(80).default('100 XP'),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  status: z.enum(['draft', 'scheduled', 'published', 'ended']).default('draft'),
});

const createAdminSchema = z.object({
  email: z.string().trim().email().max(200),
  displayName: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128).optional(),
  roleId: z.string().uuid(),
});

const updateAdminSchema = z.object({
  roleId: z.string().uuid().optional(),
  status: z.enum(['active', 'suspended', 'revoked']).optional(),
  displayName: z.string().trim().min(2).max(80).optional(),
  revokeSessions: z.boolean().optional(),
});

export async function handleOperationsRoutes(
  request: Request,
  env: Env,
  meta: RequestMeta,
  cors: Record<string, string>,
  pathname: string,
): Promise<Response | null> {
  // -------------------------------------------------------------------------
  // Leaderboards
  // -------------------------------------------------------------------------
  if (pathname === '/api/admin/leaderboards' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:read');
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const gameId = url.searchParams.get('gameId') ?? '';
    const period = url.searchParams.get('period') ?? 'all';
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') ?? 50) || 50));

    const filters = [
      'select=id,game_id,user_id,session_id,score,is_flagged,flag_reason,metadata,created_at,games(title,slug),profiles:user_id(username,display_name)',
      'order=score.desc,created_at.asc',
      `limit=${limit}`,
    ];
    if (gameId) filters.push(`game_id=eq.${encodeURIComponent(gameId)}`);
    if (period === 'daily') {
      filters.push(`created_at=gte.${encodeURIComponent(new Date(Date.now() - 86400000).toISOString())}`);
    } else if (period === 'weekly') {
      filters.push(`created_at=gte.${encodeURIComponent(new Date(Date.now() - 7 * 86400000).toISOString())}`);
    }

    // Fallback query without join alias if profiles FK isn't directly inferred on scores.user_id -> auth.users
    let scores: unknown[];
    try {
      const res = await supabaseRest<unknown[]>(env, `scores?${filters.join('&')}`);
      scores = res.data;
    } catch {
      const fallbackFilters = filters.map((f) =>
        f.startsWith('select=')
          ? 'select=id,game_id,user_id,session_id,score,is_flagged,flag_reason,metadata,created_at,games(title,slug)'
          : f,
      );
      const res = await supabaseRest<Array<{ user_id: string } & Record<string, unknown>>>(
        env,
        `scores?${fallbackFilters.join('&')}`,
      );
      const { data: profiles } = await supabaseRest<Array<{ id: string; username: string; display_name: string }>>(
        env,
        'profiles?select=id,username,display_name',
      );
      const pMap = new Map(profiles.map((p) => [p.id, p]));
      scores = res.data.map((row) => ({ ...row, profiles: pMap.get(row.user_id) ?? null }));
    }

    return jsonResponse({ scores, period }, 200, cors);
  }

  const scoreDeleteMatch = pathname.match(/^\/api\/admin\/leaderboards\/scores\/([^/]+)$/);
  if (scoreDeleteMatch && request.method === 'DELETE') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'leaderboards:manage');
    if (!auth.ok) return auth.response;

    const scoreId = decodeURIComponent(scoreDeleteMatch[1]);
    await supabaseRest(env, `scores?id=eq.${encodeURIComponent(scoreId)}`, { method: 'DELETE' });

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'leaderboard.delete_score',
      resourceType: 'score',
      resourceId: scoreId,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ deleted: true }, 200, cors);
  }

  if (pathname === '/api/admin/leaderboards/reset' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'leaderboards:manage');
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody<{ gameId?: string }>(request);
    if (!body?.gameId) {
      return errorResponse('gameId is required to reset a leaderboard.', 400, cors, 'VALIDATION_ERROR');
    }

    await supabaseRest(env, `scores?game_id=eq.${encodeURIComponent(body.gameId)}`, { method: 'DELETE' });

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'leaderboard.reset',
      resourceType: 'game',
      resourceId: body.gameId,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ reset: true }, 200, cors);
  }

  // -------------------------------------------------------------------------
  // Daily Challenges
  // -------------------------------------------------------------------------
  if (pathname === '/api/admin/challenges' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:read');
    if (!auth.ok) return auth.response;

    const [{ data: challenges }, { data: parts }] = await Promise.all([
      supabaseRest<Array<Record<string, unknown>>>(
        env,
        'daily_challenges?select=*,games(title,slug)&order=starts_at.desc',
      ),
      supabaseRest<Array<{ challenge_id: string; status: string }>>(
        env,
        'challenge_participations?select=challenge_id,status',
      ),
    ]);

    const stats = new Map<string, { total: number; completed: number }>();
    for (const p of parts) {
      const s = stats.get(p.challenge_id) ?? { total: 0, completed: 0 };
      s.total += 1;
      if (p.status === 'completed') s.completed += 1;
      stats.set(p.challenge_id, s);
    }

    return jsonResponse(
      {
        challenges: challenges.map((c) => {
          const st = stats.get(String(c.id)) ?? { total: 0, completed: 0 };
          const gameObj = c.games as { title?: string } | null;
          return {
            id: c.id,
            title: c.title,
            gameId: c.game_id,
            gameTitle: gameObj?.title ?? '',
            slotKey: c.slot_key,
            instructions: c.instructions,
            difficulty: c.difficulty,
            rewardType: c.reward_type,
            rewardValue: c.reward_value,
            rewardLabel: c.reward_label,
            startsAt: c.starts_at,
            endsAt: c.ends_at,
            status: c.status,
            participationCount: st.total,
            completionCount: st.completed,
            createdAt: c.created_at,
            updatedAt: c.updated_at,
          };
        }),
      },
      200,
      cors,
    );
  }

  if (pathname === '/api/admin/challenges' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'challenges:manage');
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody(request);
    const parsed = challengeSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid challenge payload.', 400, cors, 'VALIDATION_ERROR', parsed.error.flatten());
    }

    const d = parsed.data;
    if (new Date(d.endsAt) <= new Date(d.startsAt)) {
      return errorResponse('End date must be after start date.', 400, cors, 'INVALID_DATES');
    }

    // Enforce single active published challenge per slot overlapping the window
    if (d.status === 'published') {
      const { data: overlaps } = await supabaseRest<Array<{ id: string }>>(
        env,
        `daily_challenges?slot_key=eq.${encodeURIComponent(d.slotKey)}&status=eq.published&starts_at=lt.${encodeURIComponent(d.endsAt)}&ends_at=gt.${encodeURIComponent(d.startsAt)}&select=id`,
      );
      if (overlaps.length > 0) {
        return errorResponse(
          `Slot "${d.slotKey}" already has an active published challenge in that date range.`,
          409,
          cors,
          'SLOT_CONFLICT',
        );
      }
    }

    const { data: created } = await supabaseRest<unknown[]>(env, 'daily_challenges', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        title: d.title,
        game_id: d.gameId,
        slot_key: d.slotKey,
        instructions: d.instructions,
        difficulty: d.difficulty,
        reward_type: d.rewardType,
        reward_value: d.rewardValue,
        reward_label: d.rewardLabel,
        starts_at: d.startsAt,
        ends_at: d.endsAt,
        status: d.status,
        created_by: auth.ctx.adminId,
      },
    });

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'challenge.create',
      resourceType: 'daily_challenge',
      afterData: { title: d.title, gameId: d.gameId, status: d.status },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ challenge: created[0] }, 201, cors);
  }

  const chMatch = pathname.match(/^\/api\/admin\/challenges\/([^/]+)$/);
  if (chMatch) {
    const challengeId = decodeURIComponent(chMatch[1]);
    if (request.method === 'PATCH') {
      const auth = await authenticateAdmin(request, env, meta, cors, 'challenges:manage');
      if (!auth.ok) return auth.response;

      const body = await parseJsonBody(request);
      const parsed = challengeSchema.partial().safeParse(body);
      if (!parsed.success) {
        return errorResponse('Invalid challenge update.', 400, cors, 'VALIDATION_ERROR');
      }

      const d = parsed.data;
      const patch: Record<string, unknown> = {};
      if (d.title !== undefined) patch.title = d.title;
      if (d.gameId !== undefined) patch.game_id = d.gameId;
      if (d.slotKey !== undefined) patch.slot_key = d.slotKey;
      if (d.instructions !== undefined) patch.instructions = d.instructions;
      if (d.difficulty !== undefined) patch.difficulty = d.difficulty;
      if (d.rewardType !== undefined) patch.reward_type = d.rewardType;
      if (d.rewardValue !== undefined) patch.reward_value = d.rewardValue;
      if (d.rewardLabel !== undefined) patch.reward_label = d.rewardLabel;
      if (d.startsAt !== undefined) patch.starts_at = d.startsAt;
      if (d.endsAt !== undefined) patch.ends_at = d.endsAt;
      if (d.status !== undefined) patch.status = d.status;

      const { data: updated } = await supabaseRest<unknown[]>(
        env,
        `daily_challenges?id=eq.${encodeURIComponent(challengeId)}`,
        { method: 'PATCH', prefer: 'return=representation', body: patch },
      );

      await writeAuditLog(env, {
        adminId: auth.ctx.adminId,
        adminEmail: auth.ctx.email,
        action: 'challenge.update',
        resourceType: 'daily_challenge',
        resourceId: challengeId,
        afterData: patch,
        ipHash: meta.ipHash,
        userAgent: meta.userAgent,
      });

      return jsonResponse({ challenge: updated[0] }, 200, cors);
    }

    if (request.method === 'DELETE') {
      const auth = await authenticateAdmin(request, env, meta, cors, 'challenges:manage');
      if (!auth.ok) return auth.response;

      await supabaseRest(env, `daily_challenges?id=eq.${encodeURIComponent(challengeId)}`, {
        method: 'DELETE',
      });

      await writeAuditLog(env, {
        adminId: auth.ctx.adminId,
        adminEmail: auth.ctx.email,
        action: 'challenge.delete',
        resourceType: 'daily_challenge',
        resourceId: challengeId,
        ipHash: meta.ipHash,
        userAgent: meta.userAgent,
      });

      return jsonResponse({ deleted: true }, 200, cors);
    }
  }

  // -------------------------------------------------------------------------
  // CMS: Homepage Sections & Static Pages
  // -------------------------------------------------------------------------
  if (pathname === '/api/admin/cms/sections' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'cms:manage');
    if (!auth.ok) return auth.response;

    const { data: sections } = await supabaseRest<Array<Record<string, unknown>>>(
      env,
      'homepage_sections?order=sort_order.asc&select=*',
    );
    return jsonResponse(
      {
        sections: sections.map((s) => ({
          id: s.id,
          sectionKey: s.section_key,
          title: s.title,
          subtitle: s.subtitle,
          sectionType: s.section_type,
          sortOrder: s.sort_order,
          isEnabled: s.is_enabled,
          config: s.config,
          updatedAt: s.updated_at,
        })),
      },
      200,
      cors,
    );
  }

  if (pathname === '/api/admin/cms/sections/reorder' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'cms:manage');
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody<{ orderedIds?: string[] }>(request);
    if (!Array.isArray(body?.orderedIds)) {
      return errorResponse('orderedIds array required.', 400, cors, 'VALIDATION_ERROR');
    }

    await Promise.all(
      body.orderedIds.map((id, idx) =>
        supabaseRest(env, `homepage_sections?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: { sort_order: idx + 1, updated_by: auth.ctx.adminId },
        }),
      ),
    );

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'cms.reorder_sections',
      resourceType: 'homepage_section',
      afterData: { orderedIds: body.orderedIds },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ ok: true }, 200, cors);
  }

  const secMatch = pathname.match(/^\/api\/admin\/cms\/sections\/([^/]+)$/);
  if (secMatch && request.method === 'PATCH') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'cms:manage');
    if (!auth.ok) return auth.response;

    const sectionId = decodeURIComponent(secMatch[1]);
    const body = await parseJsonBody<{
      title?: string;
      subtitle?: string;
      isEnabled?: boolean;
      sortOrder?: number;
      config?: Record<string, unknown>;
    }>(request);

    const patch: Record<string, unknown> = { updated_by: auth.ctx.adminId };
    if (body?.title !== undefined) patch.title = body.title;
    if (body?.subtitle !== undefined) patch.subtitle = body.subtitle;
    if (body?.isEnabled !== undefined) patch.is_enabled = body.isEnabled;
    if (body?.sortOrder !== undefined) patch.sort_order = body.sortOrder;
    if (body?.config !== undefined) patch.config = body.config;

    const { data: updated } = await supabaseRest<unknown[]>(
      env,
      `homepage_sections?id=eq.${encodeURIComponent(sectionId)}`,
      { method: 'PATCH', prefer: 'return=representation', body: patch },
    );

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'cms.update_section',
      resourceType: 'homepage_section',
      resourceId: sectionId,
      afterData: patch,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ section: updated[0] }, 200, cors);
  }

  if (pathname === '/api/admin/cms/pages' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'cms:manage');
    if (!auth.ok) return auth.response;

    const { data: pages } = await supabaseRest<Array<Record<string, unknown>>>(
      env,
      'site_pages?order=slug.asc&select=*',
    );
    return jsonResponse(
      {
        pages: pages.map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.title,
          contentHtml: p.content_html,
          draftHtml: p.draft_html,
          seoTitle: p.seo_title,
          metaDescription: p.meta_description,
          status: p.status,
          updatedAt: p.updated_at,
        })),
      },
      200,
      cors,
    );
  }

  const pageMatch = pathname.match(/^\/api\/admin\/cms\/pages\/([^/]+)$/);
  if (pageMatch && request.method === 'PATCH') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'cms:manage');
    if (!auth.ok) return auth.response;

    const slug = decodeURIComponent(pageMatch[1]);
    const body = await parseJsonBody<{
      title?: string;
      draftHtml?: string;
      contentHtml?: string;
      publish?: boolean;
      seoTitle?: string;
      metaDescription?: string;
      status?: 'draft' | 'published';
    }>(request);

    const patch: Record<string, unknown> = { updated_by: auth.ctx.adminId };
    if (body?.title !== undefined) patch.title = body.title.trim();
    if (body?.draftHtml !== undefined) patch.draft_html = sanitizeCmsHtml(body.draftHtml);
    if (body?.contentHtml !== undefined) patch.content_html = sanitizeCmsHtml(body.contentHtml);
    if (body?.publish && body.draftHtml !== undefined) {
      patch.content_html = sanitizeCmsHtml(body.draftHtml);
      patch.status = 'published';
    } else if (body?.status !== undefined) {
      patch.status = body.status;
    }
    if (body?.seoTitle !== undefined) patch.seo_title = body.seoTitle.trim();
    if (body?.metaDescription !== undefined) patch.meta_description = body.metaDescription.trim();

    const { data: updated } = await supabaseRest<unknown[]>(
      env,
      `site_pages?slug=eq.${encodeURIComponent(slug)}`,
      { method: 'PATCH', prefer: 'return=representation', body: patch },
    );

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'cms.update_page',
      resourceType: 'site_page',
      resourceId: slug,
      afterData: { status: patch.status, title: patch.title },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ page: updated[0] }, 200, cors);
  }

  // -------------------------------------------------------------------------
  // Settings & SEO
  // -------------------------------------------------------------------------
  if ((pathname === '/api/admin/settings' || pathname === '/api/admin/seo') && request.method === 'GET') {
    const perm = pathname === '/api/admin/seo' ? 'seo:manage' : 'settings:manage';
    const auth = await authenticateAdmin(request, env, meta, cors, perm);
    if (!auth.ok) return auth.response;

    const [{ data: settingsRows }, { data: adConfigs }, { count: publishedCount }] = await Promise.all([
      supabaseRest<Array<Record<string, unknown>>>(env, "site_settings?id=eq.default&select=*"),
      supabaseRest<Array<{ provider_name: string; provider_status: string }>>(
        env,
        'ad_configurations?scope=eq.global&select=provider_name,provider_status',
      ),
      supabaseRest<unknown[]>(env, 'games?status=eq.published&deleted_at=is.null&select=id&limit=1', {
        prefer: 'count=exact',
      }),
    ]);

    return jsonResponse(
      {
        settings: settingsRows[0] ?? null,
        integrations: {
          supabaseConfigured: isSupabaseAdminConfigured(env),
          r2Bound: Boolean(env.GAME_ASSETS),
          r2PublicUrlConfigured: Boolean(env.PUBLIC_R2_ASSETS_URL),
          adProviderName: adConfigs[0]?.provider_name ?? 'none',
          adProviderStatus: adConfigs[0]?.provider_status ?? 'not_connected',
        },
        sitemapStatus: {
          publishedGamesCount: publishedCount ?? 0,
          dynamicEndpoint: '/api/public/sitemap.xml',
        },
      },
      200,
      cors,
    );
  }

  if ((pathname === '/api/admin/settings' || pathname === '/api/admin/seo') && request.method === 'PATCH') {
    const perm = pathname === '/api/admin/seo' ? 'seo:manage' : 'settings:manage';
    const auth = await authenticateAdmin(request, env, meta, cors, perm);
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody<Record<string, unknown>>(request);
    if (!body) return errorResponse('Invalid JSON payload.', 400, cors, 'VALIDATION_ERROR');

    const patch: Record<string, unknown> = { updated_by: auth.ctx.adminId };
    if (body.general !== undefined) patch.general = body.general;
    if (body.platform !== undefined) patch.platform = body.platform;
    if (body.seo !== undefined) patch.seo = body.seo;
    if (body.appearance !== undefined) patch.appearance = body.appearance;

    const { data: updated } = await supabaseRest<unknown[]>(env, 'site_settings?id=eq.default', {
      method: 'PATCH',
      prefer: 'return=representation',
      body: patch,
    });

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: pathname === '/api/admin/seo' ? 'seo.update' : 'settings.update',
      resourceType: 'site_settings',
      resourceId: 'default',
      afterData: patch,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ settings: updated[0] }, 200, cors);
  }

  // -------------------------------------------------------------------------
  // Admin Roles, Permissions, Admin Users & Audit Logs
  // -------------------------------------------------------------------------
  if (pathname === '/api/admin/roles' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'admins:manage');
    if (!auth.ok) return auth.response;

    const [{ data: roles }, { data: permissions }] = await Promise.all([
      supabaseRest<Array<Record<string, unknown>>>(
        env,
        'admin_roles?select=*,admin_role_permissions(permission_id,admin_permissions(code))&order=name.asc',
      ),
      supabaseRest<unknown[]>(env, 'admin_permissions?order=module.asc,code.asc&select=*'),
    ]);

    return jsonResponse(
      {
        roles: roles.map((r) => ({
          id: r.id,
          slug: r.slug,
          name: r.name,
          description: r.description,
          isSystem: r.is_system,
          permissions: ((r.admin_role_permissions as Array<{ admin_permissions?: { code: string } }>) ?? [])
            .map((rp) => rp.admin_permissions?.code)
            .filter(Boolean),
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        })),
        permissions,
      },
      200,
      cors,
    );
  }

  const roleMatch = pathname.match(/^\/api\/admin\/roles\/([^/]+)$/);
  if (roleMatch && request.method === 'PATCH') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'admins:manage');
    if (!auth.ok) return auth.response;

    const roleId = decodeURIComponent(roleMatch[1]);
    const body = await parseJsonBody<{ permissionCodes?: string[]; name?: string; description?: string }>(request);
    if (!body) return errorResponse('Invalid role payload.', 400, cors, 'VALIDATION_ERROR');

    if (body.name || body.description !== undefined) {
      await supabaseRest(env, `admin_roles?id=eq.${encodeURIComponent(roleId)}`, {
        method: 'PATCH',
        body: {
          ...(body.name ? { name: body.name } : {}),
          ...(body.description !== undefined ? { description: body.description } : {}),
        },
      });
    }

    if (Array.isArray(body.permissionCodes)) {
      const { data: perms } = await supabaseRest<Array<{ id: string; code: string }>>(
        env,
        'admin_permissions?select=id,code',
      );
      const codeToId = new Map(perms.map((p) => [p.code, p.id]));
      const permIds = body.permissionCodes.map((c) => codeToId.get(c)).filter((x): x is string => Boolean(x));

      await supabaseRest(env, `admin_role_permissions?role_id=eq.${encodeURIComponent(roleId)}`, {
        method: 'DELETE',
      });
      if (permIds.length > 0) {
        await supabaseRest(env, 'admin_role_permissions', {
          method: 'POST',
          body: permIds.map((pid) => ({ role_id: roleId, permission_id: pid })),
        });
      }
    }

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'admin_role.update',
      resourceType: 'admin_role',
      resourceId: roleId,
      afterData: body as Record<string, unknown>,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ ok: true }, 200, cors);
  }

  if (pathname === '/api/admin/admins' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'admins:manage');
    if (!auth.ok) return auth.response;

    const { data: admins } = await supabaseRest<Array<Record<string, unknown>>>(
      env,
      'admin_users?select=*,admin_roles(slug,name)&order=created_at.desc',
    );
    return jsonResponse(
      {
        admins: admins.map((a) => ({
          id: a.id,
          email: a.email,
          displayName: a.display_name,
          roleId: a.role_id,
          roleSlug: (a.admin_roles as { slug?: string } | null)?.slug ?? '',
          roleName: (a.admin_roles as { name?: string } | null)?.name ?? '',
          status: a.status,
          tokenValidAfter: a.token_valid_after,
          lastLoginAt: a.last_login_at,
          createdAt: a.created_at,
        })),
      },
      200,
      cors,
    );
  }

  if (pathname === '/api/admin/admins' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'admins:manage');
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody(request);
    const parsed = createAdminSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid admin user payload.', 400, cors, 'VALIDATION_ERROR', parsed.error.flatten());
    }

    const { email, displayName, password, roleId } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    // Check if Supabase Auth user already exists or create one
    const listRes = await authAdminRequest<{ users?: SupabaseAuthUser[] }>(
      env,
      'users?page=1&per_page=1000',
    );
    let authUser = (listRes.users ?? []).find((u) => (u.email ?? '').toLowerCase() === normalizedEmail);

    if (!authUser) {
      if (!password) {
        return errorResponse(
          'Password (min 8 chars) is required when creating a brand-new administrator account.',
          400,
          cors,
          'PASSWORD_REQUIRED',
        );
      }
      authUser = await authAdminRequest<SupabaseAuthUser>(env, 'users', 'POST', {
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: { display_name: displayName },
      });
    }

    const { data: created } = await supabaseRest<unknown[]>(env, 'admin_users', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        id: authUser.id,
        email: normalizedEmail,
        display_name: displayName,
        role_id: roleId,
        status: 'active',
        created_by: auth.ctx.adminId,
      },
    });

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'admin.create',
      resourceType: 'admin_user',
      resourceId: authUser.id,
      afterData: { email: normalizedEmail, roleId },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ admin: created[0] }, 201, cors);
  }

  const adminMatch = pathname.match(/^\/api\/admin\/admins\/([^/]+)$/);
  if (adminMatch && request.method === 'PATCH') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'admins:manage');
    if (!auth.ok) return auth.response;

    const targetId = decodeURIComponent(adminMatch[1]);
    const body = await parseJsonBody(request);
    const parsed = updateAdminSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid admin update payload.', 400, cors, 'VALIDATION_ERROR');
    }

    if (targetId === auth.ctx.adminId && parsed.data.status && parsed.data.status !== 'active') {
      return errorResponse('You cannot suspend or revoke your own admin account.', 400, cors, 'SELF_ACTION_BLOCKED');
    }

    const patch: Record<string, unknown> = {};
    if (parsed.data.roleId) patch.role_id = parsed.data.roleId;
    if (parsed.data.status) patch.status = parsed.data.status;
    if (parsed.data.displayName) patch.display_name = parsed.data.displayName;
    if (parsed.data.revokeSessions || parsed.data.status === 'suspended' || parsed.data.status === 'revoked') {
      patch.token_valid_after = new Date().toISOString();
    }

    const { data: updated } = await supabaseRest<unknown[]>(
      env,
      `admin_users?id=eq.${encodeURIComponent(targetId)}`,
      { method: 'PATCH', prefer: 'return=representation', body: patch },
    );

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'admin.update',
      resourceType: 'admin_user',
      resourceId: targetId,
      afterData: patch,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ admin: updated[0] }, 200, cors);
  }

  if (pathname === '/api/admin/audit-logs' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'audit:read');
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const action = url.searchParams.get('action') ?? '';
    const resourceType = url.searchParams.get('resourceType') ?? '';
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') ?? 30) || 30));
    const offset = (page - 1) * limit;

    const filters = ['select=*', 'order=created_at.desc', `limit=${limit}`, `offset=${offset}`];
    if (action) filters.push(`action=ilike.*${encodeURIComponent(action.replace(/[*(),]/g, ''))}*`);
    if (resourceType) filters.push(`resource_type=eq.${encodeURIComponent(resourceType)}`);

    const { data: logs, count } = await supabaseRest<Array<Record<string, unknown>>>(
      env,
      `admin_audit_logs?${filters.join('&')}`,
      { prefer: 'count=exact' },
    );

    return jsonResponse(
      {
        logs: logs.map((l) => ({
          id: l.id,
          adminId: l.admin_id,
          adminEmail: l.admin_email,
          action: l.action,
          resourceType: l.resource_type,
          resourceId: l.resource_id,
          beforeData: l.before_data,
          afterData: l.after_data,
          ipHash: l.ip_hash,
          userAgent: l.user_agent,
          createdAt: l.created_at,
        })),
        total: count ?? logs.length,
        page,
        limit,
      },
      200,
      cors,
    );
  }

  return null;
}

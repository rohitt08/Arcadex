import { z } from 'zod';
import type { Env, RequestMeta } from '../types';
import { errorResponse, jsonResponse, parseJsonBody } from '../lib/http';
import { checkRateLimit } from '../lib/security';
import {
  isSupabaseAdminConfigured,
  supabaseRest,
  verifySupabaseJwt,
} from '../lib/supabaseAdmin';
import { mapDbGameToDto } from './games';
import { mapDbCategoryToDto } from './categories';
import { mapAdConfig } from './ads';
import { inferMimeType, normalizeEntryPath } from '../lib/zipValidator';

const eventSchema = z.object({
  type: z.enum(['page_view', 'game_start', 'game_session_end', 'level_complete', 'ad_event', 'rating']),
  visitorId: z.string().trim().min(4).max(80),
  path: z.string().trim().max(300).optional(),
  isReturning: z.boolean().optional(),
  gameId: z.string().uuid().optional(),
  sessionId: z.string().uuid().optional(),
  durationSeconds: z.number().int().min(0).max(86400).optional(),
  levelsCompleted: z.number().int().min(0).max(10000).optional(),
  adFormat: z.enum(['rewarded', 'interstitial', 'display']).optional(),
  adEventType: z.enum(['request', 'impression', 'completed', 'error', 'reward_granted']).optional(),
  providerName: z.string().max(80).optional(),
  rating: z.number().int().min(1).max(5).optional(),
  metadata: z.record(z.unknown()).optional(),
});

const scoreSchema = z.object({
  gameId: z.string().uuid(),
  sessionId: z.string().uuid(),
  score: z.number().finite().min(0).max(1_000_000_000),
  metadata: z.record(z.unknown()).default({}),
});

export async function handlePublicRoutes(
  request: Request,
  env: Env,
  meta: RequestMeta,
  cors: Record<string, string>,
  pathname: string,
): Promise<Response | null> {
  // Isolated R2 asset & HTML5 game serving route when custom R2 CDN domain is not used
  if (pathname.startsWith('/play/') && request.method === 'GET') {
    if (!env.GAME_ASSETS) {
      return errorResponse('Game asset storage is not configured.', 503, cors, 'R2_NOT_BOUND');
    }

    const rawKey = pathname.slice('/play/'.length);
    const safeKey = normalizeEntryPath(rawKey);
    if (!safeKey) {
      return errorResponse('Invalid asset path.', 400, cors, 'INVALID_PATH');
    }

    const object = await env.GAME_ASSETS.get(safeKey);
    if (!object) {
      return errorResponse('Asset not found.', 404, cors, 'NOT_FOUND');
    }

    const contentType = object.httpMetadata?.contentType || inferMimeType(safeKey);
    const headers = new Headers({
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': safeKey.startsWith('media/') ? 'public, max-age=86400' : 'public, max-age=3600',
    });

    // Enforce restrictive sandbox CSP on game HTML documents so uploaded builds stay isolated
    if (contentType.startsWith('text/html')) {
      headers.set(
        'Content-Security-Policy',
        "default-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data:; img-src 'self' https: data: blob:; media-src 'self' https: data: blob:; connect-src 'self' https:; frame-ancestors *;",
      );
    }

    return new Response(object.body, { status: 200, headers });
  }

  // Public bootstrap: published games, enabled categories, homepage sections, settings, active challenges, ad configs
  if (pathname === '/api/public/bootstrap' && request.method === 'GET') {
    if (!isSupabaseAdminConfigured(env)) {
      return jsonResponse({ configured: false, games: [], categories: [] }, 200, cors);
    }

    const nowIso = new Date().toISOString();
    const [
      { data: games },
      { data: categories },
      { data: sections },
      { data: settings },
      { data: challenges },
      { data: adConfigs },
    ] = await Promise.all([
      supabaseRest<any[]>(env, 'games?status=eq.published&deleted_at=is.null&order=published_at.desc&select=*'),
      supabaseRest<any[]>(env, 'categories?is_enabled=eq.true&order=sort_order.asc,name.asc&select=*'),
      supabaseRest<any[]>(env, 'homepage_sections?is_enabled=eq.true&order=sort_order.asc&select=*'),
      supabaseRest<any[]>(env, 'site_settings?id=eq.default&select=*'),
      supabaseRest<any[]>(
        env,
        `daily_challenges?status=eq.published&starts_at=lte.${encodeURIComponent(nowIso)}&ends_at=gte.${encodeURIComponent(nowIso)}&select=*,games(title,slug,thumbnail_url)`,
      ),
      supabaseRest<any[]>(env, 'ad_configurations?select=*'),
    ]);

    return jsonResponse(
      {
        configured: true,
        games: games.map(mapDbGameToDto),
        categories: categories.map(mapDbCategoryToDto),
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
        settings: settings[0] ?? null,
        challenges,
        ads: {
          global: adConfigs.find((c) => c.scope === 'global')
            ? mapAdConfig(adConfigs.find((c) => c.scope === 'global'))
            : null,
          byGame: adConfigs.filter((c) => c.scope === 'game').map(mapAdConfig),
        },
      },
      200,
      cors,
    );
  }

  // Public games / categories endpoints (upgrading MVP stubs)
  if (pathname === '/api/games' && request.method === 'GET') {
    if (!isSupabaseAdminConfigured(env)) {
      return jsonResponse({ games: [], total: 0, source: 'unconfigured' }, 200, cors);
    }
    const { data: games } = await supabaseRest<any[]>(
      env,
      'games?status=eq.published&deleted_at=is.null&order=published_at.desc&select=*',
    );
    return jsonResponse({ games: games.map(mapDbGameToDto), total: games.length, source: 'supabase' }, 200, cors);
  }

  if (pathname === '/api/categories' && request.method === 'GET') {
    if (!isSupabaseAdminConfigured(env)) {
      return jsonResponse({ categories: [], source: 'unconfigured' }, 200, cors);
    }
    const { data: cats } = await supabaseRest<any[]>(
      env,
      'categories?is_enabled=eq.true&order=sort_order.asc,name.asc&select=*',
    );
    return jsonResponse({ categories: cats.map(mapDbCategoryToDto), source: 'supabase' }, 200, cors);
  }

  // Static page content
  const pageMatch = pathname.match(/^\/api\/public\/pages\/([^/]+)$/);
  if (pageMatch && request.method === 'GET') {
    if (!isSupabaseAdminConfigured(env)) {
      return jsonResponse({ page: null }, 200, cors);
    }
    const slug = decodeURIComponent(pageMatch[1]);
    const { data: pages } = await supabaseRest<any[]>(
      env,
      `site_pages?slug=eq.${encodeURIComponent(slug)}&status=eq.published&select=slug,title,content_html,seo_title,meta_description,updated_at`,
    );
    return jsonResponse({ page: pages[0] ?? null }, 200, cors);
  }

  // Public leaderboard read
  if (pathname === '/api/public/leaderboards' && request.method === 'GET') {
    if (!isSupabaseAdminConfigured(env)) {
      return jsonResponse({ scores: [] }, 200, cors);
    }
    const url = new URL(request.url);
    const gameId = url.searchParams.get('gameId') ?? '';
    const period = url.searchParams.get('period') ?? 'all';
    const filters = [
      'is_flagged=eq.false',
      'select=id,game_id,user_id,score,created_at',
      'order=score.desc,created_at.asc',
      'limit=25',
    ];
    if (gameId) filters.push(`game_id=eq.${encodeURIComponent(gameId)}`);
    if (period === 'daily') {
      filters.push(`created_at=gte.${encodeURIComponent(new Date(Date.now() - 86400000).toISOString())}`);
    } else if (period === 'weekly') {
      filters.push(`created_at=gte.${encodeURIComponent(new Date(Date.now() - 7 * 86400000).toISOString())}`);
    }
    const [{ data: scores }, { data: profiles }] = await Promise.all([
      supabaseRest<Array<{ id: string; game_id: string; user_id: string; score: number; created_at: string }>>(
        env,
        `scores?${filters.join('&')}`,
      ),
      supabaseRest<Array<{ id: string; username: string; display_name: string }>>(
        env,
        'profiles?select=id,username,display_name',
      ),
    ]);
    const pMap = new Map(profiles.map((p) => [p.id, p]));
    return jsonResponse(
      {
        scores: scores.map((s) => ({
          id: s.id,
          gameId: s.game_id,
          score: s.score,
          createdAt: s.created_at,
          playerName: pMap.get(s.user_id)?.display_name ?? pMap.get(s.user_id)?.username ?? 'Player',
        })),
      },
      200,
      cors,
    );
  }

  // Record site, game session, ad, and rating events
  if (pathname === '/api/public/events' && request.method === 'POST') {
    if (!isSupabaseAdminConfigured(env)) {
      return jsonResponse({ recorded: false }, 200, cors);
    }

    const body = await parseJsonBody(request);
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid event payload.', 400, cors, 'VALIDATION_ERROR');
    }

    let userId: string | null = null;
    const authHeader = request.headers.get('Authorization') ?? '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const verified = await verifySupabaseJwt(env, authHeader.slice(7).trim());
        userId = verified.user.id;
      } catch {
        // Guest fallback
      }
    }

    const d = parsed.data;
    if (d.type === 'page_view') {
      await supabaseRest(env, 'site_events', {
        method: 'POST',
        body: {
          visitor_id: d.visitorId,
          user_id: userId,
          event_type: 'page_view',
          path: d.path ?? '/',
          is_returning: Boolean(d.isReturning),
          device_type: meta.deviceType,
          browser: meta.browser,
          country_code: meta.country,
        },
      });
      return jsonResponse({ ok: true }, 200, cors);
    }

    if (d.type === 'game_start' && d.gameId) {
      const [{ data: sessions }, { data: games }] = await Promise.all([
        supabaseRest<Array<{ id: string }>>(env, 'game_sessions', {
          method: 'POST',
          prefer: 'return=representation',
          body: {
            game_id: d.gameId,
            user_id: userId,
            visitor_id: d.visitorId,
            device_type: meta.deviceType,
            browser: meta.browser,
            country_code: meta.country,
            is_returning: Boolean(d.isReturning),
          },
        }),
        supabaseRest<Array<{ play_count: number }>>(
          env,
          `games?id=eq.${encodeURIComponent(d.gameId)}&select=play_count`,
        ),
      ]);

      const nextPlays = Number(games[0]?.play_count ?? 0) + 1;
      await supabaseRest(env, `games?id=eq.${encodeURIComponent(d.gameId)}`, {
        method: 'PATCH',
        body: { play_count: nextPlays },
      });

      return jsonResponse({ ok: true, sessionId: sessions[0]?.id ?? null }, 200, cors);
    }

    if (d.type === 'game_session_end' && d.sessionId) {
      await supabaseRest(env, `game_sessions?id=eq.${encodeURIComponent(d.sessionId)}`, {
        method: 'PATCH',
        body: {
          ended_at: new Date().toISOString(),
          duration_seconds: d.durationSeconds ?? 0,
          levels_completed: d.levelsCompleted ?? 0,
        },
      });
      return jsonResponse({ ok: true }, 200, cors);
    }

    if (d.type === 'ad_event' && d.adFormat && d.adEventType) {
      await supabaseRest(env, 'ad_events', {
        method: 'POST',
        body: {
          game_id: d.gameId ?? null,
          session_id: d.sessionId ?? null,
          ad_format: d.adFormat,
          event_type: d.adEventType,
          provider_name: d.providerName ?? 'none',
          country_code: meta.country,
          device_type: meta.deviceType,
        },
      });
      return jsonResponse({ ok: true }, 200, cors);
    }

    if (d.type === 'rating' && d.gameId && d.rating) {
      await supabaseRest(env, 'game_ratings', {
        method: 'POST',
        body: {
          game_id: d.gameId,
          user_id: userId,
          visitor_id: d.visitorId,
          rating: d.rating,
        },
      });
      return jsonResponse({ ok: true }, 200, cors);
    }

    return jsonResponse({ ok: true }, 200, cors);
  }

  // Server-side validated & rate-limited score submission
  if (pathname === '/api/public/scores' && request.method === 'POST') {
    if (!isSupabaseAdminConfigured(env)) {
      return errorResponse('Score service is not configured.', 503, cors, 'NOT_CONFIGURED');
    }

    const authHeader = request.headers.get('Authorization') ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return errorResponse('Sign in required to submit leaderboard scores.', 401, cors, 'UNAUTHORIZED');
    }

    const { user } = await verifySupabaseJwt(env, token);
    const rate = await checkRateLimit(env, `score-submit:${user.id}`, 20, 60);
    if (!rate.allowed) {
      return errorResponse('Score submission rate limit exceeded.', 429, cors, 'RATE_LIMITED');
    }

    const body = await parseJsonBody(request);
    const parsed = scoreSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid score payload.', 400, cors, 'VALIDATION_ERROR');
    }

    const { gameId, sessionId, score, metadata } = parsed.data;
    const [{ data: games }, { data: sessions }] = await Promise.all([
      supabaseRest<Array<{ id: string; status: string; leaderboard_enabled: boolean }>>(
        env,
        `games?id=eq.${encodeURIComponent(gameId)}&select=id,status,leaderboard_enabled`,
      ),
      supabaseRest<Array<{ id: string; game_id: string; started_at: string }>>(
        env,
        `game_sessions?id=eq.${encodeURIComponent(sessionId)}&game_id=eq.${encodeURIComponent(gameId)}&select=id,game_id,started_at`,
      ),
    ]);

    if (!games[0] || games[0].status !== 'published' || !games[0].leaderboard_enabled) {
      return errorResponse('Leaderboard disabled or game unavailable.', 400, cors, 'LEADERBOARD_UNAVAILABLE');
    }

    if (!sessions[0]) {
      return errorResponse('Valid game session reference is required.', 400, cors, 'INVALID_SESSION');
    }

    // Check suspicious identical score bursts within 10s
    const tenSecAgo = new Date(Date.now() - 10000).toISOString();
    const { data: recentDupes } = await supabaseRest<Array<{ id: string }>>(
      env,
      `scores?user_id=eq.${encodeURIComponent(user.id)}&game_id=eq.${encodeURIComponent(gameId)}&score=eq.${Math.round(score)}&created_at=gte.${encodeURIComponent(tenSecAgo)}&select=id`,
    );

    const isFlagged = recentDupes.length > 0;
    const { data: inserted } = await supabaseRest<unknown[]>(env, 'scores', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        game_id: gameId,
        user_id: user.id,
        session_id: sessionId,
        score: Math.round(score),
        is_flagged: isFlagged,
        flag_reason: isFlagged ? 'Repeated rapid identical score submission' : '',
        metadata,
      },
    });

    return jsonResponse({ score: inserted[0], flagged: isFlagged }, 201, cors);
  }

  // Dynamic XML Sitemap from published games & enabled categories
  if (pathname === '/api/public/sitemap.xml' && request.method === 'GET') {
    const baseUrl = (env.PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');
    const staticRoutes = [
      '/',
      '/games',
      '/categories',
      '/new-games',
      '/popular-games',
      '/about',
      '/contact',
      '/privacy-policy',
      '/terms',
      '/copyright',
    ];

    let dynamicRoutes: string[] = [];
    if (isSupabaseAdminConfigured(env)) {
      const [{ data: games }, { data: cats }] = await Promise.all([
        supabaseRest<Array<{ slug: string }>>(
          env,
          'games?status=eq.published&deleted_at=is.null&select=slug',
        ),
        supabaseRest<Array<{ slug: string }>>(env, 'categories?is_enabled=eq.true&select=slug'),
      ]);
      dynamicRoutes = [
        ...cats.map((c) => `/category/${c.slug}`),
        ...games.map((g) => `/games/${g.slug}`),
      ];
    }

    const lastmod = new Date().toISOString().split('T')[0];
    const all = [...staticRoutes, ...dynamicRoutes];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all
      .map(
        (r) =>
          `  <url>\n    <loc>${baseUrl}${r}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${r === '/' ? 'daily' : 'weekly'}</changefreq>\n    <priority>${r === '/' ? '1.0' : r.startsWith('/games/') ? '0.9' : '0.7'}</priority>\n  </url>`,
      )
      .join('\n')}\n</urlset>`;

    return new Response(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        ...cors,
      },
    });
  }

  return null;
}

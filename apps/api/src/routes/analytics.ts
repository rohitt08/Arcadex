import type { Env, RequestMeta } from '../types';
import { jsonResponse } from '../lib/http';
import { authenticateAdmin } from '../lib/security';
import { isSupabaseAdminConfigured, supabaseRest } from '../lib/supabaseAdmin';

function resolveDateRange(url: URL): { fromIso: string; toIso: string; preset: string } {
  const preset = url.searchParams.get('preset') ?? '30d';
  const customFrom = url.searchParams.get('from');
  const customTo = url.searchParams.get('to');
  const now = new Date();

  if (customFrom && customTo) {
    return {
      fromIso: new Date(customFrom).toISOString(),
      toIso: new Date(customTo).toISOString(),
      preset: 'custom',
    };
  }

  let days = 30;
  if (preset === 'today') {
    const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    return { fromIso: startOfDay.toISOString(), toIso: now.toISOString(), preset };
  }
  if (preset === '7d') days = 7;
  else if (preset === '90d') days = 90;

  return {
    fromIso: new Date(now.getTime() - days * 86400000).toISOString(),
    toIso: now.toISOString(),
    preset,
  };
}

export async function handleAnalyticsRoutes(
  request: Request,
  env: Env,
  meta: RequestMeta,
  cors: Record<string, string>,
  pathname: string,
): Promise<Response | null> {
  if (pathname === '/api/admin/analytics/overview' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'dashboard:read');
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const range = resolveDateRange(url);
    const todayStartIso = new Date(
      Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()),
    ).toISOString();

    const [
      { data: games },
      { data: categories },
      { count: userCount },
      { data: sessions },
      { data: siteEvents },
      { data: adEvents },
      { data: adConfigs },
      { data: recentUsers },
      { data: recentActions },
      { data: recentUploads },
    ] = await Promise.all([
      supabaseRest<
        Array<{
          id: string;
          title: string;
          slug: string;
          status: string;
          category_id: string;
          play_count: number;
          published_at: string | null;
        }>
      >(env, 'games?deleted_at=is.null&select=id,title,slug,status,category_id,play_count,published_at'),
      supabaseRest<Array<{ id: string; name: string; slug: string }>>(env, 'categories?select=id,name,slug'),
      supabaseRest<unknown[]>(env, 'profiles?status=neq.deleted&select=id&limit=1', { prefer: 'count=exact' }),
      supabaseRest<
        Array<{
          game_id: string;
          device_type: string;
          country_code: string;
          browser: string;
          duration_seconds: number;
          started_at: string;
          is_returning: boolean;
        }>
      >(
        env,
        `game_sessions?started_at=gte.${encodeURIComponent(range.fromIso)}&started_at=lte.${encodeURIComponent(range.toIso)}&select=game_id,device_type,country_code,browser,duration_seconds,started_at,is_returning&limit=10000`,
      ),
      supabaseRest<
        Array<{
          visitor_id: string;
          is_returning: boolean;
          device_type: string;
          country_code: string;
          created_at: string;
        }>
      >(
        env,
        `site_events?created_at=gte.${encodeURIComponent(range.fromIso)}&created_at=lte.${encodeURIComponent(range.toIso)}&select=visitor_id,is_returning,device_type,country_code,created_at&limit=10000`,
      ),
      supabaseRest<
        Array<{
          reported_revenue_usd: number | null;
          estimated_revenue_usd: number | null;
          created_at: string;
        }>
      >(
        env,
        `ad_events?created_at=gte.${encodeURIComponent(range.fromIso)}&created_at=lte.${encodeURIComponent(range.toIso)}&select=reported_revenue_usd,estimated_revenue_usd,created_at&limit=10000`,
      ),
      supabaseRest<Array<{ provider_status: string; provider_name: string }>>(
        env,
        'ad_configurations?scope=eq.global&select=provider_status,provider_name',
      ),
      supabaseRest<Array<{ id: string; username: string; display_name: string; created_at: string }>>(
        env,
        'profiles?order=created_at.desc&limit=5&select=id,username,display_name,created_at',
      ),
      supabaseRest<unknown[]>(env, 'admin_audit_logs?order=created_at.desc&limit=8&select=*'),
      supabaseRest<Array<{ id: string; game_id: string; version: string; validation_status: string; created_at: string }>>(
        env,
        'game_versions?order=created_at.desc&limit=6&select=id,game_id,version,validation_status,created_at',
      ),
    ]);

    const publishedGames = games.filter((g) => g.status === 'published');
    const draftGames = games.filter((g) => g.status === 'draft');
    const totalPlays = games.reduce((sum, g) => sum + Number(g.play_count ?? 0), 0);
    const todayPlays = sessions.filter((s) => s.started_at >= todayStartIso).length;

    const uniqueVisitors = new Set(siteEvents.map((e) => e.visitor_id));
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const gameMap = new Map(games.map((g) => [g.id, g]));

    const seriesMap = new Map<
      string,
      {
        date: string;
        visitors: Set<string>;
        returningVisitors: Set<string>;
        newVisitors: Set<string>;
        plays: number;
        revenueUsd: number;
      }
    >();

    const ensureDay = (day: string) => {
      let entry = seriesMap.get(day);
      if (!entry) {
        entry = {
          date: day,
          visitors: new Set(),
          returningVisitors: new Set(),
          newVisitors: new Set(),
          plays: 0,
          revenueUsd: 0,
        };
        seriesMap.set(day, entry);
      }
      return entry;
    };

    const deviceMap = new Map<string, number>();
    const countryMap = new Map<string, number>();

    for (const ev of siteEvents) {
      const day = ev.created_at.slice(0, 10);
      const b = ensureDay(day);
      b.visitors.add(ev.visitor_id);
      if (ev.is_returning) b.returningVisitors.add(ev.visitor_id);
      else b.newVisitors.add(ev.visitor_id);

      if (ev.device_type) deviceMap.set(ev.device_type, (deviceMap.get(ev.device_type) ?? 0) + 1);
      if (ev.country_code) countryMap.set(ev.country_code, (countryMap.get(ev.country_code) ?? 0) + 1);
    }

    const playsByGame = new Map<string, number>();
    for (const s of sessions) {
      const day = s.started_at.slice(0, 10);
      ensureDay(day).plays += 1;
      playsByGame.set(s.game_id, (playsByGame.get(s.game_id) ?? 0) + 1);
      if (siteEvents.length === 0) {
        if (s.device_type) deviceMap.set(s.device_type, (deviceMap.get(s.device_type) ?? 0) + 1);
        if (s.country_code) countryMap.set(s.country_code, (countryMap.get(s.country_code) ?? 0) + 1);
      }
    }

    let reportedRevTotal = 0;
    let hasReportedRev = false;
    let estimatedRevTotal = 0;
    let hasEstimatedRev = false;

    for (const a of adEvents) {
      const day = a.created_at.slice(0, 10);
      const b = ensureDay(day);
      if (a.reported_revenue_usd !== null && a.reported_revenue_usd !== undefined) {
        hasReportedRev = true;
        reportedRevTotal += Number(a.reported_revenue_usd);
        b.revenueUsd += Number(a.reported_revenue_usd);
      } else if (a.estimated_revenue_usd !== null && a.estimated_revenue_usd !== undefined) {
        hasEstimatedRev = true;
        estimatedRevTotal += Number(a.estimated_revenue_usd);
        b.revenueUsd += Number(a.estimated_revenue_usd);
      }
    }

    const topGames = [...games]
      .sort((a, b) => Number(b.play_count) - Number(a.play_count))
      .slice(0, 8)
      .map((g) => ({
        id: g.id,
        title: g.title,
        slug: g.slug,
        plays: playsByGame.get(g.id) ?? Number(g.play_count),
        categoryName: catMap.get(g.category_id)?.name ?? 'Uncategorized',
      }));

    const catStats = new Map<string, { plays: number; gameCount: number }>();
    for (const g of games) {
      const curr = catStats.get(g.category_id) ?? { plays: 0, gameCount: 0 };
      curr.plays += Number(g.play_count ?? 0);
      curr.gameCount += 1;
      catStats.set(g.category_id, curr);
    }

    const topCategories = categories
      .map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        plays: catStats.get(c.id)?.plays ?? 0,
        gameCount: catStats.get(c.id)?.gameCount ?? 0,
      }))
      .sort((a, b) => b.plays - a.plays)
      .slice(0, 8);

    return jsonResponse(
      {
        range: { from: range.fromIso, to: range.toIso, preset: range.preset },
        kpis: {
          totalGames: games.length,
          publishedGames: publishedGames.length,
          draftGames: draftGames.length,
          totalUsers: userCount ?? recentUsers.length,
          totalVisitors: uniqueVisitors.size,
          totalPlays,
          todayPlays,
          totalSessions: sessions.length,
          estimatedAdRevenueUsd: hasEstimatedRev ? Number(estimatedRevTotal.toFixed(2)) : null,
          reportedAdRevenueUsd: hasReportedRev ? Number(reportedRevTotal.toFixed(2)) : null,
        },
        integrations: {
          supabaseConfigured: isSupabaseAdminConfigured(env),
          r2Bound: Boolean(env.GAME_ASSETS),
          adProviderStatus: adConfigs[0]?.provider_status ?? 'not_connected',
          adProviderName: adConfigs[0]?.provider_name ?? 'none',
        },
        series: Array.from(seriesMap.values())
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((d) => ({
            date: d.date,
            visitors: d.visitors.size,
            returningVisitors: d.returningVisitors.size,
            newVisitors: d.newVisitors.size,
            plays: d.plays,
            revenueUsd: Number(d.revenueUsd.toFixed(4)),
          })),
        topGames,
        topCategories,
        devices: Array.from(deviceMap.entries()).map(([name, count]) => ({ name, count })),
        countries: Array.from(countryMap.entries())
          .map(([code, count]) => ({ code, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 12),
        recent: {
          publishedGames: [...publishedGames]
            .sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''))
            .slice(0, 5),
          users: recentUsers.map((u) => ({
            id: u.id,
            username: u.username,
            displayName: u.display_name,
            createdAt: u.created_at,
          })),
          adminActions: recentActions,
          uploads: recentUploads.map((u) => ({
            ...u,
            gameTitle: gameMap.get(u.game_id)?.title ?? u.game_id,
          })),
        },
      },
      200,
      cors,
    );
  }

  if (pathname === '/api/admin/analytics/games' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'analytics:read');
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const range = resolveDateRange(url);
    const categoryId = url.searchParams.get('categoryId') ?? '';

    const gameQuery = categoryId
      ? `games?deleted_at=is.null&category_id=eq.${encodeURIComponent(categoryId)}&select=id,title,slug,category_id,play_count,status`
      : 'games?deleted_at=is.null&select=id,title,slug,category_id,play_count,status';

    const [{ data: games }, { data: sessions }, { data: adEvents }] = await Promise.all([
      supabaseRest<Array<{ id: string; title: string; slug: string; category_id: string; play_count: number; status: string }>>(
        env,
        gameQuery,
      ),
      supabaseRest<
        Array<{
          game_id: string;
          visitor_id: string;
          duration_seconds: number;
          levels_completed: number;
          is_returning: boolean;
          country_code: string;
          device_type: string;
        }>
      >(
        env,
        `game_sessions?started_at=gte.${encodeURIComponent(range.fromIso)}&started_at=lte.${encodeURIComponent(range.toIso)}&select=game_id,visitor_id,duration_seconds,levels_completed,is_returning,country_code,device_type&limit=10000`,
      ),
      supabaseRest<Array<{ game_id: string | null; event_type: string }>>(
        env,
        `ad_events?created_at=gte.${encodeURIComponent(range.fromIso)}&created_at=lte.${encodeURIComponent(range.toIso)}&select=game_id,event_type&limit=10000`,
      ),
    ]);

    const perGame = games.map((g) => {
      const gs = sessions.filter((s) => s.game_id === g.id);
      const uniquePlayers = new Set(gs.map((s) => s.visitor_id).filter(Boolean)).size;
      const totalDuration = gs.reduce((sum, s) => sum + Number(s.duration_seconds ?? 0), 0);
      const avgDurationSeconds = gs.length > 0 ? Math.round(totalDuration / gs.length) : 0;
      const returningCount = gs.filter((s) => s.is_returning).length;
      const completedLevels = gs.filter((s) => Number(s.levels_completed ?? 0) > 0).length;
      const adImpressions = adEvents.filter((a) => a.game_id === g.id && a.event_type === 'impression').length;

      return {
        id: g.id,
        title: g.title,
        slug: g.slug,
        status: g.status,
        totalPlays: Number(g.play_count ?? 0),
        periodSessions: gs.length,
        uniquePlayers,
        avgDurationSeconds,
        sessionsPerVisitor: uniquePlayers > 0 ? Number((gs.length / uniquePlayers).toFixed(2)) : 0,
        completionRate: gs.length > 0 ? Math.round((completedLevels / gs.length) * 100) : 0,
        returnRate: gs.length > 0 ? Math.round((returningCount / gs.length) * 100) : 0,
        adImpressions,
      };
    });

    return jsonResponse({ range, games: perGame }, 200, cors);
  }

  if (pathname === '/api/admin/analytics/reports' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'analytics:read');
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const range = resolveDateRange(url);
    const gameId = url.searchParams.get('gameId') ?? '';
    const country = url.searchParams.get('country') ?? '';
    const device = url.searchParams.get('device') ?? '';
    const format = url.searchParams.get('format') ?? 'json';

    const filters = [
      `started_at=gte.${encodeURIComponent(range.fromIso)}`,
      `started_at=lte.${encodeURIComponent(range.toIso)}`,
      'select=id,game_id,device_type,browser,country_code,duration_seconds,levels_completed,started_at,games(title,slug)',
      'order=started_at.desc',
      'limit=5000',
    ];
    if (gameId) filters.push(`game_id=eq.${encodeURIComponent(gameId)}`);
    if (country) filters.push(`country_code=eq.${encodeURIComponent(country.toUpperCase())}`);
    if (device) filters.push(`device_type=eq.${encodeURIComponent(device)}`);

    const { data: rows } = await supabaseRest<
      Array<{
        id: string;
        game_id: string;
        device_type: string;
        browser: string;
        country_code: string;
        duration_seconds: number;
        levels_completed: number;
        started_at: string;
        games: { title: string; slug: string } | null;
      }>
    >(env, `game_sessions?${filters.join('&')}`);

    if (format === 'csv') {
      const header = 'session_id,game_title,game_slug,device,browser,country,duration_seconds,levels_completed,started_at';
      const csvEscape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = rows.map((r) =>
        [
          r.id,
          r.games?.title ?? '',
          r.games?.slug ?? '',
          r.device_type,
          r.browser,
          r.country_code,
          r.duration_seconds,
          r.levels_completed,
          r.started_at,
        ]
          .map(csvEscape)
          .join(','),
      );

      return new Response([header, ...lines].join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="arcadex-analytics-${range.preset}.csv"`,
          ...cors,
        },
      });
    }

    return jsonResponse({ range, total: rows.length, rows }, 200, cors);
  }

  return null;
}

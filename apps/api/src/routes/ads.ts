import { z } from 'zod';
import type { Env, RequestMeta } from '../types';
import { errorResponse, jsonResponse, parseJsonBody } from '../lib/http';
import { authenticateAdmin, writeAuditLog } from '../lib/security';
import { supabaseRest } from '../lib/supabaseAdmin';

const adConfigSchema = z.object({
  monetizationEnabled: z.boolean().optional(),
  providerName: z.string().trim().max(80).optional(),
  providerStatus: z.enum(['not_connected', 'pending', 'active', 'disabled']).optional(),
  interstitialEnabled: z.boolean().optional(),
  rewardedEnabled: z.boolean().optional(),
  displayEnabled: z.boolean().optional(),
  interstitialFrequency: z.number().int().min(1).max(50).optional(),
  cooldownSeconds: z.number().int().min(0).max(3600).optional(),
  rewardedPlacements: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  eligibleRewardTypes: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  fallbackBehavior: z.enum(['skip', 'house_promo', 'disabled']).optional(),
  excluded: z.boolean().optional(),
});

interface DbAdConfigRow {
  id: string;
  scope: 'global' | 'game';
  game_id: string | null;
  monetization_enabled: boolean;
  provider_name: string;
  provider_status: 'not_connected' | 'pending' | 'active' | 'disabled';
  interstitial_enabled: boolean;
  rewarded_enabled: boolean;
  display_enabled: boolean;
  interstitial_frequency: number;
  cooldown_seconds: number;
  rewarded_placements: string[];
  eligible_reward_types: string[];
  fallback_behavior: 'skip' | 'house_promo' | 'disabled';
  excluded: boolean;
  updated_at: string;
}

export function mapAdConfig(row: DbAdConfigRow) {
  return {
    id: row.id,
    scope: row.scope,
    gameId: row.game_id,
    monetizationEnabled: row.monetization_enabled,
    providerName: row.provider_name,
    providerStatus: row.provider_status,
    interstitialEnabled: row.interstitial_enabled,
    rewardedEnabled: row.rewarded_enabled,
    displayEnabled: row.display_enabled,
    interstitialFrequency: row.interstitial_frequency,
    cooldownSeconds: row.cooldown_seconds,
    rewardedPlacements: row.rewarded_placements ?? [],
    eligibleRewardTypes: row.eligible_reward_types ?? [],
    fallbackBehavior: row.fallback_behavior,
    excluded: row.excluded,
    updatedAt: row.updated_at,
  };
}

function buildAdPatch(d: z.infer<typeof adConfigSchema>) {
  const patch: Record<string, unknown> = {};
  if (d.monetizationEnabled !== undefined) patch.monetization_enabled = d.monetizationEnabled;
  if (d.providerName !== undefined) patch.provider_name = d.providerName;
  if (d.providerStatus !== undefined) patch.provider_status = d.providerStatus;
  if (d.interstitialEnabled !== undefined) patch.interstitial_enabled = d.interstitialEnabled;
  if (d.rewardedEnabled !== undefined) patch.rewarded_enabled = d.rewardedEnabled;
  if (d.displayEnabled !== undefined) patch.display_enabled = d.displayEnabled;
  if (d.interstitialFrequency !== undefined) patch.interstitial_frequency = d.interstitialFrequency;
  if (d.cooldownSeconds !== undefined) patch.cooldown_seconds = d.cooldownSeconds;
  if (d.rewardedPlacements !== undefined) patch.rewarded_placements = d.rewardedPlacements;
  if (d.eligibleRewardTypes !== undefined) patch.eligible_reward_types = d.eligibleRewardTypes;
  if (d.fallbackBehavior !== undefined) patch.fallback_behavior = d.fallbackBehavior;
  if (d.excluded !== undefined) patch.excluded = d.excluded;
  return patch;
}

export async function handleAdsRoutes(
  request: Request,
  env: Env,
  meta: RequestMeta,
  cors: Record<string, string>,
  pathname: string,
): Promise<Response | null> {
  if (pathname === '/api/admin/ads/config' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'ads:read');
    if (!auth.ok) return auth.response;

    const [{ data: configs }, { data: games }] = await Promise.all([
      supabaseRest<DbAdConfigRow[]>(env, 'ad_configurations?select=*'),
      supabaseRest<Array<{ id: string; title: string; slug: string; ads_enabled: boolean }>>(
        env,
        'games?deleted_at=is.null&select=id,title,slug,ads_enabled&order=title.asc',
      ),
    ]);

    const globalRow = configs.find((c) => c.scope === 'global');
    const gameOverrides = configs.filter((c) => c.scope === 'game').map(mapAdConfig);

    return jsonResponse(
      {
        globalConfig: globalRow ? mapAdConfig(globalRow) : null,
        gameOverrides,
        games: games.map((g) => ({
          id: g.id,
          title: g.title,
          slug: g.slug,
          adsEnabled: g.ads_enabled,
        })),
      },
      200,
      cors,
    );
  }

  if (pathname === '/api/admin/ads/config' && request.method === 'PATCH') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'ads:manage');
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody(request);
    const parsed = adConfigSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid ad configuration.', 400, cors, 'VALIDATION_ERROR', parsed.error.flatten());
    }

    const patch = buildAdPatch(parsed.data);
    patch.updated_by = auth.ctx.adminId;

    const { data: existing } = await supabaseRest<DbAdConfigRow[]>(
      env,
      'ad_configurations?scope=eq.global&select=*',
    );

    let updatedRow: DbAdConfigRow;
    if (existing[0]) {
      const { data } = await supabaseRest<DbAdConfigRow[]>(
        env,
        `ad_configurations?id=eq.${encodeURIComponent(existing[0].id)}`,
        { method: 'PATCH', prefer: 'return=representation', body: patch },
      );
      updatedRow = data[0];
    } else {
      const { data } = await supabaseRest<DbAdConfigRow[]>(env, 'ad_configurations', {
        method: 'POST',
        prefer: 'return=representation',
        body: { scope: 'global', ...patch },
      });
      updatedRow = data[0];
    }

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'ads.update_global_config',
      resourceType: 'ad_configuration',
      resourceId: updatedRow.id,
      beforeData: existing[0] ? (mapAdConfig(existing[0]) as Record<string, unknown>) : null,
      afterData: mapAdConfig(updatedRow) as Record<string, unknown>,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ globalConfig: mapAdConfig(updatedRow) }, 200, cors);
  }

  const gameAdMatch = pathname.match(/^\/api\/admin\/ads\/games\/([^/]+)$/);
  if (gameAdMatch && request.method === 'PATCH') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'ads:manage');
    if (!auth.ok) return auth.response;

    const gameId = decodeURIComponent(gameAdMatch[1]);
    const body = await parseJsonBody(request);
    const parsed = adConfigSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid per-game ad config.', 400, cors, 'VALIDATION_ERROR');
    }

    const patch = buildAdPatch(parsed.data);
    patch.updated_by = auth.ctx.adminId;

    if (parsed.data.excluded !== undefined) {
      await supabaseRest(env, `games?id=eq.${encodeURIComponent(gameId)}`, {
        method: 'PATCH',
        body: { ads_enabled: !parsed.data.excluded },
      });
    }

    const { data: existing } = await supabaseRest<DbAdConfigRow[]>(
      env,
      `ad_configurations?scope=eq.game&game_id=eq.${encodeURIComponent(gameId)}&select=*`,
    );

    let row: DbAdConfigRow;
    if (existing[0]) {
      const { data } = await supabaseRest<DbAdConfigRow[]>(
        env,
        `ad_configurations?id=eq.${encodeURIComponent(existing[0].id)}`,
        { method: 'PATCH', prefer: 'return=representation', body: patch },
      );
      row = data[0];
    } else {
      const { data } = await supabaseRest<DbAdConfigRow[]>(env, 'ad_configurations', {
        method: 'POST',
        prefer: 'return=representation',
        body: { scope: 'game', game_id: gameId, ...patch },
      });
      row = data[0];
    }

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'ads.update_game_config',
      resourceType: 'ad_configuration',
      resourceId: gameId,
      afterData: mapAdConfig(row) as Record<string, unknown>,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ config: mapAdConfig(row) }, 200, cors);
  }

  if (pathname === '/api/admin/ads/analytics' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'ads:read');
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const days = Math.min(365, Math.max(1, Number(url.searchParams.get('days') ?? 30) || 30));
    const sinceIso = new Date(Date.now() - days * 86400000).toISOString();

    const [{ data: events }, { data: configs }] = await Promise.all([
      supabaseRest<
        Array<{
          game_id: string | null;
          ad_format: string;
          event_type: string;
          reported_revenue_usd: number | null;
          estimated_revenue_usd: number | null;
          created_at: string;
        }>
      >(env, `ad_events?created_at=gte.${encodeURIComponent(sinceIso)}&select=*&limit=10000`),
      supabaseRest<DbAdConfigRow[]>(env, 'ad_configurations?scope=eq.global&select=*'),
    ]);

    let requests = 0;
    let impressions = 0;
    let completions = 0;
    let errors = 0;
    let rewardGrants = 0;
    let reportedRevenueUsd = 0;
    let hasReportedRevenue = false;
    let estimatedRevenueUsd = 0;
    let hasEstimatedRevenue = false;

    const byDate = new Map<
      string,
      { date: string; requests: number; impressions: number; completions: number; reportedUsd: number; estimatedUsd: number }
    >();

    for (const ev of events) {
      if (ev.event_type === 'request') requests += 1;
      else if (ev.event_type === 'impression') impressions += 1;
      else if (ev.event_type === 'completed') completions += 1;
      else if (ev.event_type === 'error') errors += 1;
      else if (ev.event_type === 'reward_granted') rewardGrants += 1;

      if (ev.reported_revenue_usd !== null && ev.reported_revenue_usd !== undefined) {
        hasReportedRevenue = true;
        reportedRevenueUsd += Number(ev.reported_revenue_usd);
      }
      if (ev.estimated_revenue_usd !== null && ev.estimated_revenue_usd !== undefined) {
        hasEstimatedRevenue = true;
        estimatedRevenueUsd += Number(ev.estimated_revenue_usd);
      }

      const day = ev.created_at.slice(0, 10);
      const bucket = byDate.get(day) ?? {
        date: day,
        requests: 0,
        impressions: 0,
        completions: 0,
        reportedUsd: 0,
        estimatedUsd: 0,
      };
      if (ev.event_type === 'request') bucket.requests += 1;
      if (ev.event_type === 'impression') bucket.impressions += 1;
      if (ev.event_type === 'completed') bucket.completions += 1;
      bucket.reportedUsd += Number(ev.reported_revenue_usd ?? 0);
      bucket.estimatedUsd += Number(ev.estimated_revenue_usd ?? 0);
      byDate.set(day, bucket);
    }

    const fillRate = requests > 0 ? Number(((impressions / requests) * 100).toFixed(2)) : 0;
    const completionRate = impressions > 0 ? Number(((completions / impressions) * 100).toFixed(2)) : 0;

    return jsonResponse(
      {
        providerStatus: configs[0]?.provider_status ?? 'not_connected',
        providerName: configs[0]?.provider_name ?? 'none',
        summary: {
          requests,
          impressions,
          completions,
          errors,
          rewardGrants,
          fillRate,
          completionRate,
          reportedRevenueUsd: hasReportedRevenue ? Number(reportedRevenueUsd.toFixed(4)) : null,
          estimatedRevenueUsd: hasEstimatedRevenue ? Number(estimatedRevenueUsd.toFixed(4)) : null,
        },
        series: Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date)),
      },
      200,
      cors,
    );
  }

  return null;
}

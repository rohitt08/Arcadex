import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import type { AdConfiguration } from '@arcadex/types';
import { adminFetch } from '@/lib/admin/apiClient';
import { useAdminAuth } from '@/lib/admin/AdminAuthContext';
import {
  AdminButton,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  useToast,
} from '../AdminUi';

interface AdAnalyticsSummary {
  providerStatus: string;
  providerName: string;
  summary: {
    requests: number;
    impressions: number;
    completions: number;
    errors: number;
    rewardGrants: number;
    fillRate: number;
    completionRate: number;
    reportedRevenueUsd: number | null;
    estimatedRevenueUsd: number | null;
  };
}

export default function AdsPage() {
  const { hasPermission } = useAdminAuth();
  const { pushToast } = useToast();
  const canManage = hasPermission('ads:manage');

  const [config, setConfig] = useState<AdConfiguration | null>(null);
  const [games, setGames] = useState<Array<{ id: string; title: string; slug: string; adsEnabled: boolean }>>([]);
  const [overrides, setOverrides] = useState<AdConfiguration[]>([]);
  const [analytics, setAnalytics] = useState<AdAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfgRes, anRes] = await Promise.all([
        adminFetch<{
          globalConfig: AdConfiguration | null;
          gameOverrides: AdConfiguration[];
          games: Array<{ id: string; title: string; slug: string; adsEnabled: boolean }>;
        }>('/api/admin/ads/config'),
        adminFetch<AdAnalyticsSummary>('/api/admin/ads/analytics?days=30'),
      ]);
      setConfig(cfgRes.globalConfig);
      setOverrides(cfgRes.gameOverrides);
      setGames(cfgRes.games);
      setAnalytics(anRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load advertisement settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveGlobal = async (e: FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    try {
      await adminFetch('/api/admin/ads/config', {
        method: 'PATCH',
        body: {
          monetizationEnabled: config.monetizationEnabled,
          providerName: config.providerName,
          providerStatus: config.providerStatus,
          interstitialEnabled: config.interstitialEnabled,
          rewardedEnabled: config.rewardedEnabled,
          displayEnabled: config.displayEnabled,
          interstitialFrequency: config.interstitialFrequency,
          cooldownSeconds: config.cooldownSeconds,
          rewardedPlacements: config.rewardedPlacements,
          eligibleRewardTypes: config.eligibleRewardTypes,
          fallbackBehavior: config.fallbackBehavior,
        },
      });
      pushToast('success', 'Global advertisement settings updated.');
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const toggleGameAds = async (gameId: string, currentlyEnabled: boolean) => {
    try {
      await adminFetch(`/api/admin/ads/games/${gameId}`, {
        method: 'PATCH',
        body: { excluded: currentlyEnabled },
      });
      pushToast('success', currentlyEnabled ? 'Excluded game from ads.' : 'Enabled ads for game.');
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Advertisements & Monetization"
        description="Centralized AdManager settings, per-game exclusions, and real ad telemetry."
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <LoadingPanel label="Loading AdManager settings..." />}

      {!loading && analytics && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {[
            { label: 'Ad Requests', value: analytics.summary.requests },
            { label: 'Impressions', value: analytics.summary.impressions },
            { label: 'Completions', value: analytics.summary.completions },
            { label: 'Reward Grants', value: analytics.summary.rewardGrants },
            { label: 'Fill Rate', value: `${analytics.summary.fillRate}%` },
            {
              label: 'Provider Revenue',
              value:
                analytics.summary.reportedRevenueUsd !== null
                  ? `$${analytics.summary.reportedRevenueUsd.toFixed(2)}`
                  : 'Not connected',
            },
            {
              label: 'Estimated Revenue',
              value:
                analytics.summary.estimatedRevenueUsd !== null
                  ? `~$${analytics.summary.estimatedRevenueUsd.toFixed(2)}`
                  : 'Unavailable',
            },
          ].map((m) => (
            <div key={m.label} className="adm-card p-3.5">
              <p className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
                {m.label}
              </p>
              <p className="adm-tabular mt-1 text-base font-bold">
                {typeof m.value === 'number' ? m.value.toLocaleString() : m.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {!loading && config && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <form onSubmit={handleSaveGlobal} className="adm-card space-y-4 p-5 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Global Ad Configuration</h2>
              <StatusBadge
                label={config.providerStatus.replace('_', ' ')}
                tone={config.providerStatus === 'active' ? 'success' : 'warn'}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">Provider Name</label>
                <input
                  value={config.providerName}
                  onChange={(e) => setConfig({ ...config, providerName: e.target.value })}
                  disabled={!canManage}
                  placeholder="none / adsense / gamepix / poki"
                  className="adm-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Integration Status</label>
                <select
                  value={config.providerStatus}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      providerStatus: e.target.value as AdConfiguration['providerStatus'],
                    })
                  }
                  disabled={!canManage}
                  className="adm-input w-full px-3 py-2"
                >
                  <option value="not_connected">Not Connected</option>
                  <option value="pending">Pending Approval</option>
                  <option value="active">Active</option>
                  <option value="disabled">Disabled</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Interstitial Frequency (plays)</label>
                <input
                  type="number"
                  min={1}
                  value={config.interstitialFrequency}
                  onChange={(e) =>
                    setConfig({ ...config, interstitialFrequency: Number(e.target.value) || 1 })
                  }
                  disabled={!canManage}
                  className="adm-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Cooldown (seconds)</label>
                <input
                  type="number"
                  min={0}
                  value={config.cooldownSeconds}
                  onChange={(e) =>
                    setConfig({ ...config, cooldownSeconds: Number(e.target.value) || 0 })
                  }
                  disabled={!canManage}
                  className="adm-input w-full px-3 py-2"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block font-semibold">Fallback Behavior</label>
                <select
                  value={config.fallbackBehavior}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      fallbackBehavior: e.target.value as AdConfiguration['fallbackBehavior'],
                    })
                  }
                  disabled={!canManage}
                  className="adm-input w-full px-3 py-2"
                >
                  <option value="skip">Skip ad silently</option>
                  <option value="house_promo">Show house promo</option>
                  <option value="disabled">Disable ad slot</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              {[
                { key: 'monetizationEnabled', label: 'Enable Global Monetization' },
                { key: 'interstitialEnabled', label: 'Allow Interstitial Ads (between rounds only)' },
                { key: 'rewardedEnabled', label: 'Allow Rewarded Video Ads (opt-in only)' },
                { key: 'displayEnabled', label: 'Allow Display Ads on Portal Pages' },
              ].map((t) => (
                <label key={t.key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canManage}
                    checked={Boolean((config as unknown as Record<string, unknown>)[t.key])}
                    onChange={(e) => setConfig({ ...config, [t.key]: e.target.checked })}
                  />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>

            {canManage && (
              <div className="flex justify-end">
                <AdminButton type="submit" loading={saving}>
                  <Save className="h-3.5 w-3.5" />
                  Save Ad Settings
                </AdminButton>
              </div>
            )}
          </form>

          <div className="adm-card p-5 text-xs">
            <h2 className="mb-3 text-sm font-bold">Per-Game Ad Controls</h2>
            {games.length === 0 ? (
              <p style={{ color: 'var(--adm-text-muted)' }}>No games in catalogue yet.</p>
            ) : (
              <div className="max-h-80 space-y-2 overflow-y-auto">
                {games.map((g) => {
                  const ov = overrides.find((o) => o.gameId === g.id);
                  const enabled = g.adsEnabled && !ov?.excluded;
                  return (
                    <div
                      key={g.id}
                      className="flex items-center justify-between rounded-lg border px-3 py-2"
                      style={{ borderColor: 'var(--adm-border)' }}
                    >
                      <div>
                        <p className="font-semibold">{g.title}</p>
                        <p className="text-[11px]" style={{ color: 'var(--adm-text-subtle)' }}>
                          /{g.slug}
                        </p>
                      </div>
                      <AdminButton
                        size="sm"
                        variant={enabled ? 'secondary' : 'danger'}
                        disabled={!canManage}
                        onClick={() => void toggleGameAds(g.id, enabled)}
                      >
                        {enabled ? 'Ads Enabled' : 'Excluded'}
                      </AdminButton>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

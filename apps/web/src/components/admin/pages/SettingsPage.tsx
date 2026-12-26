import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import type { SiteSettings } from '@arcadex/types';
import { adminFetch } from '@/lib/admin/apiClient';
import {
  AdminButton,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  useToast,
} from '../AdminUi';

export default function SettingsPage() {
  const { pushToast } = useToast();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [integrations, setIntegrations] = useState<{
    supabaseConfigured: boolean;
    r2Bound: boolean;
    r2PublicUrlConfigured: boolean;
    adProviderName: string;
    adProviderStatus: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<{
        settings: SiteSettings | null;
        integrations: typeof integrations;
      }>('/api/admin/settings');
      setSettings(res.settings);
      setIntegrations(res.integrations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      await adminFetch('/api/admin/settings', {
        method: 'PATCH',
        body: {
          general: settings.general,
          platform: settings.platform,
          appearance: settings.appearance,
        },
      });
      pushToast('success', 'Website settings saved.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Website Settings"
        description="Configure platform-wide behavior, appearance, and inspect live integration health."
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <LoadingPanel label="Loading website settings..." />}

      {!loading && settings && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <form onSubmit={handleSave} className="adm-card space-y-5 p-5 text-xs lg:col-span-2">
            <div>
              <h2 className="mb-3 text-sm font-bold">General</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Website Name</label>
                  <input
                    value={settings.general.siteName}
                    onChange={(e) =>
                      setSettings({ ...settings, general: { ...settings.general, siteName: e.target.value } })
                    }
                    className="adm-input w-full px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Contact Email</label>
                  <input
                    value={settings.general.contactEmail}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        general: { ...settings.general, contactEmail: e.target.value },
                      })
                    }
                    className="adm-input w-full px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Logo URL</label>
                  <input
                    value={settings.general.logoUrl}
                    onChange={(e) =>
                      setSettings({ ...settings, general: { ...settings.general, logoUrl: e.target.value } })
                    }
                    className="adm-input w-full px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Favicon URL</label>
                  <input
                    value={settings.general.faviconUrl}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        general: { ...settings.general, faviconUrl: e.target.value },
                      })
                    }
                    className="adm-input w-full px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Website Description</label>
                  <input
                    value={settings.general.description}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        general: { ...settings.general, description: e.target.value },
                      })
                    }
                    className="adm-input w-full px-3 py-2"
                  />
                </div>
              </div>
            </div>

            <div className="border-t pt-4" style={{ borderColor: 'var(--adm-border)' }}>
              <h2 className="mb-3 text-sm font-bold">Platform Controls</h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  { key: 'maintenanceMode', label: 'Maintenance Mode' },
                  { key: 'guestPlayEnabled', label: 'Guest Gameplay Enabled' },
                  { key: 'registrationEnabled', label: 'Public Player Registration' },
                  { key: 'ratingsEnabled', label: 'User Ratings' },
                  { key: 'leaderboardsEnabled', label: 'Leaderboards Enabled' },
                  { key: 'fullscreenEnabled', label: 'Fullscreen Support' },
                ].map((opt) => (
                  <label key={opt.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean((settings.platform as Record<string, boolean>)[opt.key])}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          platform: { ...settings.platform, [opt.key]: e.target.checked },
                        })
                      }
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="border-t pt-4" style={{ borderColor: 'var(--adm-border)' }}>
              <h2 className="mb-3 text-sm font-bold">Appearance</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold">Primary Color</label>
                  <input
                    value={settings.appearance.primaryColor}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        appearance: { ...settings.appearance, primaryColor: e.target.value },
                      })
                    }
                    className="adm-input w-full px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Accent Color</label>
                  <input
                    value={settings.appearance.accentColor}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        appearance: { ...settings.appearance, accentColor: e.target.value },
                      })
                    }
                    className="adm-input w-full px-3 py-2 font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <AdminButton type="submit" loading={saving}>
                <Save className="h-3.5 w-3.5" />
                Save Settings
              </AdminButton>
            </div>
          </form>

          <div className="adm-card space-y-3 p-5 text-xs">
            <h2 className="text-sm font-bold">Integration Status</h2>
            <p style={{ color: 'var(--adm-text-muted)' }}>
              Secret keys remain strictly on the Cloudflare Worker and are never exposed to browser code.
            </p>
            {integrations && (
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between">
                  <span>Supabase PostgreSQL + Auth</span>
                  <StatusBadge
                    label={integrations.supabaseConfigured ? 'Connected' : 'Missing Secrets'}
                    tone={integrations.supabaseConfigured ? 'success' : 'danger'}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span>Cloudflare R2 Bucket</span>
                  <StatusBadge
                    label={integrations.r2Bound ? 'Bound' : 'Not Bound'}
                    tone={integrations.r2Bound ? 'success' : 'warn'}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span>R2 Custom CDN URL</span>
                  <StatusBadge
                    label={integrations.r2PublicUrlConfigured ? 'Configured' : 'Worker Proxy'}
                    tone={integrations.r2PublicUrlConfigured ? 'success' : 'neutral'}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span>Ad Provider ({integrations.adProviderName})</span>
                  <StatusBadge
                    label={integrations.adProviderStatus.replace('_', ' ')}
                    tone={integrations.adProviderStatus === 'active' ? 'success' : 'neutral'}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

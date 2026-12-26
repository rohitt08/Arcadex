import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Globe, Save } from 'lucide-react';
import type { SiteSettings } from '@arcadex/types';
import { adminFetch, getApiBaseUrl } from '@/lib/admin/apiClient';
import {
  AdminButton,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  useToast,
} from '../AdminUi';

export default function SeoPage() {
  const { pushToast } = useToast();
  const [seo, setSeo] = useState<SiteSettings['seo'] | null>(null);
  const [sitemapStatus, setSitemapStatus] = useState<{
    publishedGamesCount: number;
    dynamicEndpoint: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<{
        settings: { seo: SiteSettings['seo'] } | null;
        sitemapStatus: { publishedGamesCount: number; dynamicEndpoint: string };
      }>('/api/admin/seo');
      setSeo(
        res.settings?.seo ?? {
          defaultTitle: '',
          defaultDescription: '',
          defaultOgImage: '',
          allowIndexing: true,
          robotsAllow: true,
        },
      );
      setSitemapStatus(res.sitemapStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load SEO configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!seo) return;
    setSaving(true);
    try {
      await adminFetch('/api/admin/seo', { method: 'PATCH', body: { seo } });
      pushToast('success', 'SEO configuration updated.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="SEO Management"
        description="Global meta defaults, search indexing controls, and live XML sitemap synchronization."
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <LoadingPanel label="Loading SEO configuration..." />}

      {!loading && seo && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <form onSubmit={handleSave} className="adm-card space-y-4 p-5 text-xs lg:col-span-2">
            <div>
              <label className="mb-1 block font-semibold">Default Website Title</label>
              <input
                value={seo.defaultTitle}
                onChange={(e) => setSeo({ ...seo, defaultTitle: e.target.value })}
                className="adm-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Default Meta Description</label>
              <textarea
                rows={3}
                value={seo.defaultDescription}
                onChange={(e) => setSeo({ ...seo, defaultDescription: e.target.value })}
                className="adm-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Default Social Sharing Image (OG Image)</label>
              <input
                value={seo.defaultOgImage}
                onChange={(e) => setSeo({ ...seo, defaultOgImage: e.target.value })}
                className="adm-input w-full px-3 py-2"
              />
            </div>
            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seo.allowIndexing}
                  onChange={(e) => setSeo({ ...seo, allowIndexing: e.target.checked })}
                />
                <span>Allow search engine indexing on published pages (drafts stay noindex)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seo.robotsAllow}
                  onChange={(e) => setSeo({ ...seo, robotsAllow: e.target.checked })}
                />
                <span>Permit crawling in robots policy</span>
              </label>
            </div>
            <div className="flex justify-end pt-2">
              <AdminButton type="submit" loading={saving}>
                <Save className="h-3.5 w-3.5" />
                Save SEO Defaults
              </AdminButton>
            </div>
          </form>

          <div className="adm-card space-y-3 p-5 text-xs">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
              <h2 className="text-sm font-bold">Sitemap Status</h2>
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: 'var(--adm-text-muted)' }}>Dynamic Sitemap</span>
              <StatusBadge label="Live" tone="success" />
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: 'var(--adm-text-muted)' }}>Published Game URLs</span>
              <span className="adm-tabular font-bold">{sitemapStatus?.publishedGamesCount ?? 0}</span>
            </div>
            <p className="leading-relaxed" style={{ color: 'var(--adm-text-muted)' }}>
              Draft, unpublished, testing, and archived games are automatically excluded from both{' '}
              <code>sitemap.xml</code> and search indexing.
            </p>
            {sitemapStatus && (
              <a
                href={`${getApiBaseUrl()}${sitemapStatus.dynamicEndpoint}`}
                target="_blank"
                rel="noreferrer"
                className="inline-block font-mono text-[11px] underline"
                style={{ color: 'var(--adm-accent)' }}
              >
                Open Live XML Sitemap
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

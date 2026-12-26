import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Bold, Eye, Heading2, Italic, Link2, List, Save, Send } from 'lucide-react';
import type { HomepageSection, SitePage } from '@arcadex/types';
import { adminFetch } from '@/lib/admin/apiClient';
import {
  AdminButton,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  useToast,
} from '../AdminUi';

export default function CmsPage() {
  const { pushToast } = useToast();
  const [tab, setTab] = useState<'homepage' | 'pages'>('homepage');
  const [sections, setSections] = useState<HomepageSection[]>([]);
  const [pages, setPages] = useState<SitePage[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('about');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, pRes] = await Promise.all([
        adminFetch<{ sections: HomepageSection[] }>('/api/admin/cms/sections'),
        adminFetch<{ pages: SitePage[] }>('/api/admin/cms/pages'),
      ]);
      setSections(sRes.sections);
      setPages(pRes.pages);
      if (pRes.pages.length > 0 && !pRes.pages.some((p) => p.slug === selectedSlug)) {
        setSelectedSlug(pRes.pages[0].slug);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load CMS content.');
    } finally {
      setLoading(false);
    }
  }, [selectedSlug]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateSection = async (sec: HomepageSection) => {
    setSaving(true);
    try {
      await adminFetch(`/api/admin/cms/sections/${sec.id}`, {
        method: 'PATCH',
        body: {
          title: sec.title,
          subtitle: sec.subtitle,
          isEnabled: sec.isEnabled,
          config: sec.config,
        },
      });
      pushToast('success', `Saved "${sec.title}".`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const moveSection = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setSections(next);
    try {
      await adminFetch('/api/admin/cms/sections/reorder', {
        method: 'POST',
        body: { orderedIds: next.map((s) => s.id) },
      });
      pushToast('success', 'Homepage section order saved.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Reorder failed.');
      await load();
    }
  };

  const activePage = pages.find((p) => p.slug === selectedSlug) ?? null;

  const insertMarkup = (tagStart: string, tagEnd: string) => {
    if (!activePage) return;
    const nextHtml = `${activePage.draftHtml}\n${tagStart}Text${tagEnd}`;
    setPages((prev) => prev.map((p) => (p.slug === activePage.slug ? { ...p, draftHtml: nextHtml } : p)));
  };

  const savePage = async (publish: boolean) => {
    if (!activePage) return;
    setSaving(true);
    try {
      await adminFetch(`/api/admin/cms/pages/${activePage.slug}`, {
        method: 'PATCH',
        body: {
          title: activePage.title,
          draftHtml: activePage.draftHtml,
          seoTitle: activePage.seoTitle,
          metaDescription: activePage.metaDescription,
          publish,
        },
      });
      pushToast('success', publish ? `Published /${activePage.slug}.` : 'Saved draft.');
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to save page.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Content Management"
        description="Manage homepage hero, section ordering, promotional banners, and static informational pages."
        actions={
          <div className="flex gap-1.5">
            <AdminButton
              variant={tab === 'homepage' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('homepage')}
            >
              Homepage Sections
            </AdminButton>
            <AdminButton
              variant={tab === 'pages' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('pages')}
            >
              Static Pages
            </AdminButton>
          </div>
        }
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <LoadingPanel label="Loading CMS content..." />}

      {!loading && tab === 'homepage' && (
        <div className="space-y-3">
          {sections.map((sec, idx) => (
            <div key={sec.id} className="adm-card p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px]" style={{ color: 'var(--adm-text-subtle)' }}>
                    #{idx + 1} · {sec.sectionKey}
                  </span>
                  <StatusBadge label={sec.isEnabled ? 'Visible' : 'Hidden'} tone={sec.isEnabled ? 'success' : 'neutral'} />
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void moveSection(idx, -1)}
                    className="rounded border p-1 disabled:opacity-30 cursor-pointer"
                    style={{ borderColor: 'var(--adm-border)' }}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sections.length - 1}
                    onClick={() => void moveSection(idx, 1)}
                    className="rounded border p-1 disabled:opacity-30 cursor-pointer"
                    style={{ borderColor: 'var(--adm-border)' }}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Section Title</label>
                  <input
                    value={sec.title}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((s) => (s.id === sec.id ? { ...s, title: e.target.value } : s)),
                      )
                    }
                    className="adm-input w-full px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Subtitle / Description</label>
                  <input
                    value={sec.subtitle}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((s) => (s.id === sec.id ? { ...s, subtitle: e.target.value } : s)),
                      )
                    }
                    className="adm-input w-full px-3 py-1.5"
                  />
                </div>
                {sec.sectionType === 'hero' && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold">Hero Artwork Image URL (optional)</label>
                    <input
                      value={String(sec.config?.artworkUrl ?? '')}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((s) =>
                            s.id === sec.id
                              ? { ...s, config: { ...s.config, artworkUrl: e.target.value } }
                              : s,
                          ),
                        )
                      }
                      className="adm-input w-full px-3 py-1.5"
                    />
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sec.isEnabled}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((s) => (s.id === sec.id ? { ...s, isEnabled: e.target.checked } : s)),
                      )
                    }
                  />
                  <span>Display section on homepage</span>
                </label>
                <AdminButton size="sm" onClick={() => void updateSection(sec)} loading={saving}>
                  <Save className="h-3.5 w-3.5" />
                  Save Section
                </AdminButton>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && tab === 'pages' && activePage && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="adm-card space-y-1 p-3 lg:col-span-3">
            {pages.map((p) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => setSelectedSlug(p.slug)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: p.slug === selectedSlug ? 'var(--adm-accent-soft)' : 'transparent',
                  color: p.slug === selectedSlug ? 'var(--adm-accent)' : 'var(--adm-text-muted)',
                }}
              >
                <span>{p.title}</span>
                <span className="font-mono text-[10px]">/{p.slug}</span>
              </button>
            ))}
          </div>

          <div className="adm-card space-y-3 p-4 text-xs lg:col-span-9">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Editing /{activePage.slug}</h2>
              <div className="flex gap-2">
                <AdminButton size="sm" variant="secondary" onClick={() => setPreviewOpen((v) => !v)}>
                  <Eye className="h-3.5 w-3.5" />
                  {previewOpen ? 'Hide Preview' : 'Preview'}
                </AdminButton>
                <AdminButton size="sm" variant="secondary" onClick={() => void savePage(false)} loading={saving}>
                  Save Draft
                </AdminButton>
                <AdminButton size="sm" onClick={() => void savePage(true)} loading={saving}>
                  <Send className="h-3.5 w-3.5" />
                  Publish Page
                </AdminButton>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">Page Title</label>
                <input
                  value={activePage.title}
                  onChange={(e) =>
                    setPages((prev) =>
                      prev.map((p) => (p.slug === activePage.slug ? { ...p, title: e.target.value } : p)),
                    )
                  }
                  className="adm-input w-full px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">SEO Title</label>
                <input
                  value={activePage.seoTitle}
                  onChange={(e) =>
                    setPages((prev) =>
                      prev.map((p) => (p.slug === activePage.slug ? { ...p, seoTitle: e.target.value } : p)),
                    )
                  }
                  className="adm-input w-full px-3 py-1.5"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1 border-y py-1.5" style={{ borderColor: 'var(--adm-border)' }}>
              <button type="button" onClick={() => insertMarkup('<h2>', '</h2>')} className="rounded p-1.5 hover:opacity-75 cursor-pointer" title="Heading">
                <Heading2 className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => insertMarkup('<strong>', '</strong>')} className="rounded p-1.5 hover:opacity-75 cursor-pointer" title="Bold">
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => insertMarkup('<em>', '</em>')} className="rounded p-1.5 hover:opacity-75 cursor-pointer" title="Italic">
                <Italic className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => insertMarkup('<ul><li>', '</li></ul>')} className="rounded p-1.5 hover:opacity-75 cursor-pointer" title="List">
                <List className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => insertMarkup('<a href="/">', '</a>')} className="rounded p-1.5 hover:opacity-75 cursor-pointer" title="Link">
                <Link2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className={`grid gap-4 ${previewOpen ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
              <textarea
                rows={12}
                value={activePage.draftHtml}
                onChange={(e) =>
                  setPages((prev) =>
                    prev.map((p) => (p.slug === activePage.slug ? { ...p, draftHtml: e.target.value } : p)),
                  )
                }
                className="adm-input w-full p-3 font-mono text-xs"
              />
              {previewOpen && (
                <div
                  className="prose prose-invert max-w-none rounded-lg border p-4 text-xs"
                  style={{ borderColor: 'var(--adm-border)', backgroundColor: 'var(--adm-surface-muted)' }}
                  dangerouslySetInnerHTML={{ __html: activePage.draftHtml }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

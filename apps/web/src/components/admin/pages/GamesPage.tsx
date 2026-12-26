import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Archive,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  Gamepad2,
  History,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Category, Game, GameStatus, GameVersion } from '@arcadex/types';
import { RECOMMENDED_IFRAME_ALLOW, RECOMMENDED_IFRAME_SANDBOX, isValidGameUrl } from '@arcadex/game-sdk';
import { slugify } from '@arcadex/utilities';
import { adminFetch } from '@/lib/admin/apiClient';
import { useAdminAuth } from '@/lib/admin/AdminAuthContext';
import {
  AdminButton,
  ConfirmDialog,
  EmptyPanel,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  useToast,
} from '../AdminUi';

const STATUS_TONE: Record<GameStatus, 'neutral' | 'success' | 'warn' | 'danger' | 'accent'> = {
  draft: 'neutral',
  uploading: 'accent',
  processing: 'accent',
  testing: 'warn',
  published: 'success',
  unpublished: 'warn',
  archived: 'neutral',
  failed: 'danger',
};

type FormTab = 'basic' | 'media' | 'build' | 'settings' | 'seo';

function createBlankGame(defaultCategoryId: string): Partial<Game> {
  return {
    title: '',
    slug: '',
    shortDescription: '',
    description: '',
    instructions: '',
    controls: '',
    categoryId: defaultCategoryId,
    tags: [],
    developerName: '',
    thumbnail: '',
    coverImageUrl: '',
    screenshots: [],
    previewVideoUrl: '',
    gameUrl: '',
    gameVersion: '1.0.0',
    entryFile: 'index.html',
    assetDirectory: '',
    orientation: 'landscape',
    supportedDevices: ['desktop', 'mobile', 'tablet'],
    minScreenWidth: 320,
    minScreenHeight: 240,
    status: 'draft',
    isFeatured: false,
    isTrending: false,
    isNew: true,
    ratingsEnabled: true,
    leaderboardEnabled: true,
    adsEnabled: true,
    allowFullscreen: true,
    guestPlayEnabled: true,
    seoTitle: '',
    metaDescription: '',
    canonicalUrl: '',
    ogImageUrl: '',
  };
}

export default function GamesPage() {
  const { hasPermission } = useAdminAuth();
  const { pushToast } = useToast();

  const canWrite = hasPermission('games:write');
  const canPublish = hasPermission('games:publish');

  const [games, setGames] = useState<Game[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Editor modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<Game>>(() => createBlankGame(''));
  const [tagsInput, setTagsInput] = useState('');
  const [screenshotsInput, setScreenshotsInput] = useState('');
  const [activeTab, setActiveTab] = useState<FormTab>('basic');
  const [saving, setSaving] = useState(false);
  const [versions, setVersions] = useState<GameVersion[]>([]);

  // ZIP Upload
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [uploadVersion, setUploadVersion] = useState('1.0.0');
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploadingZip, setUploadingZip] = useState(false);

  // Preview & Confirm dialogs
  const [previewGame, setPreviewGame] = useState<Game | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    game: Game;
    mode: 'delete' | 'archive';
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const loadGames = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '25',
        status: statusFilter,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(categoryFilter ? { categoryId: categoryFilter } : {}),
      });
      const [gRes, cRes] = await Promise.all([
        adminFetch<{ games: Game[]; total: number }>(`/api/admin/games?${qs.toString()}`),
        adminFetch<{ categories: Category[] }>('/api/admin/categories'),
      ]);
      setGames(gRes.games);
      setTotal(gRes.total);
      setCategories(cRes.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load games.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search, categoryFilter]);

  useEffect(() => {
    void loadGames();
  }, [loadGames]);

  const openCreate = () => {
    const defCat = categories[0]?.id ?? '';
    setEditingId(null);
    setForm(createBlankGame(defCat));
    setTagsInput('');
    setScreenshotsInput('');
    setVersions([]);
    setZipFile(null);
    setUploadVersion('1.0.0');
    setActiveTab('basic');
    setEditorOpen(true);
  };

  const openEdit = async (game: Game) => {
    setEditingId(game.id);
    setForm({ ...game });
    setTagsInput((game.tags ?? []).join(', '));
    setScreenshotsInput((game.screenshots ?? []).join('\n'));
    setUploadVersion(game.gameVersion || '1.0.0');
    setZipFile(null);
    setActiveTab('basic');
    setEditorOpen(true);

    try {
      const detail = await adminFetch<{ game: Game; versions: GameVersion[] }>(
        `/api/admin/games/${game.id}`,
      );
      setVersions(
        (detail.versions ?? []).map((v: any) => ({
          id: v.id,
          gameId: v.game_id ?? v.gameId,
          version: v.version,
          r2Prefix: v.r2_prefix ?? v.r2Prefix,
          entryFile: v.entry_file ?? v.entryFile,
          fileCount: v.file_count ?? v.fileCount,
          totalBytes: v.total_bytes ?? v.totalBytes,
          checksumSha256: v.checksum_sha256 ?? v.checksumSha256,
          validationStatus: v.validation_status ?? v.validationStatus,
          validationNotes: v.validation_notes ?? v.validationNotes,
          isActive: v.is_active ?? v.isActive,
          createdBy: v.created_by ?? v.createdBy,
          createdAt: v.created_at ?? v.createdAt,
        })),
      );
    } catch {
      setVersions([]);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        screenshots: screenshotsInput
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      if (editingId) {
        await adminFetch(`/api/admin/games/${editingId}`, { method: 'PATCH', body: payload });
        pushToast('success', 'Game updated.');
      } else {
        const res = await adminFetch<{ game: Game }>('/api/admin/games', {
          method: 'POST',
          body: payload,
        });
        setEditingId(res.game.id);
        setForm(res.game);
        pushToast('success', 'Game created. You can now upload an HTML5 ZIP build.');
      }
      await loadGames();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to save game.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadZip = async () => {
    if (!editingId || !zipFile) return;
    setUploadingZip(true);
    try {
      const fd = new FormData();
      fd.append('package', zipFile);
      fd.append('version', uploadVersion);
      fd.append('entryFile', form.entryFile || 'index.html');
      fd.append('notes', uploadNotes);

      const res = await adminFetch<{ game: Game; buildUrl: string }>(
        `/api/admin/games/${editingId}/upload`,
        { method: 'POST', body: fd, isFormData: true },
      );
      setForm(res.game);
      setZipFile(null);
      setUploadNotes('');
      pushToast('success', `Build v${res.game.gameVersion} uploaded and validated.`);
      await openEdit(res.game);
      await loadGames();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'ZIP upload failed.');
    } finally {
      setUploadingZip(false);
    }
  };

  const handleUploadAsset = async (field: 'thumbnail' | 'coverImageUrl', file: File) => {
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('assetType', field === 'thumbnail' ? 'thumbnail' : 'cover');
      if (editingId) fd.append('gameId', editingId);

      const res = await adminFetch<{ publicUrl: string }>('/api/admin/assets/upload', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setForm((prev) => ({ ...prev, [field]: res.publicUrl }));
      pushToast('success', 'Image uploaded to R2.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Asset upload failed.');
    }
  };

  const handleRollback = async (versionId: string) => {
    if (!editingId) return;
    try {
      const res = await adminFetch<{ game: Game }>(`/api/admin/games/${editingId}/rollback`, {
        method: 'POST',
        body: { versionId },
      });
      setForm(res.game);
      pushToast('success', `Rolled back active build to v${res.game.gameVersion}.`);
      await openEdit(res.game);
      await loadGames();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Rollback failed.');
    }
  };

  const handleStatusChange = async (game: Game, status: GameStatus) => {
    try {
      await adminFetch(`/api/admin/games/${game.id}/publish`, {
        method: 'POST',
        body: { status },
      });
      pushToast('success', `Game "${game.title}" set to ${status}.`);
      await loadGames();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleToggleFeatured = async (game: Game) => {
    try {
      await adminFetch(`/api/admin/games/${game.id}`, {
        method: 'PATCH',
        body: { isFeatured: !game.isFeatured },
      });
      pushToast('success', game.isFeatured ? 'Removed from featured.' : 'Marked as featured.');
      await loadGames();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDuplicate = async (game: Game) => {
    try {
      await adminFetch(`/api/admin/games/${game.id}/duplicate`, { method: 'POST' });
      pushToast('success', `Duplicated "${game.title}".`);
      await loadGames();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Duplicate failed.');
    }
  };

  const handleConfirmDestructive = async () => {
    if (!confirmTarget) return;
    setConfirmLoading(true);
    try {
      if (confirmTarget.mode === 'archive') {
        await adminFetch(`/api/admin/games/${confirmTarget.game.id}/publish`, {
          method: 'POST',
          body: { status: 'archived' },
        });
        pushToast('success', `Archived "${confirmTarget.game.title}".`);
      } else {
        await adminFetch(`/api/admin/games/${confirmTarget.game.id}`, { method: 'DELETE' });
        pushToast('success', `Deleted "${confirmTarget.game.title}".`);
      }
      setConfirmTarget(null);
      await loadGames();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setConfirmLoading(false);
    }
  };

  const catMap = new Map(categories.map((c) => [c.id, c]));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Games"
        description="Manage HTML5 game metadata, sandboxed ZIP builds, version rollbacks, and publishing states."
        actions={
          canWrite && (
            <AdminButton onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Game
            </AdminButton>
          )
        }
      />

      {/* Search & Filters */}
      <div className="adm-card flex flex-wrap items-center gap-3 p-3.5">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: 'var(--adm-text-subtle)' }}
          />
          <input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by title or slug..."
            className="adm-input w-full py-1.5 pl-8 pr-3 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="adm-input px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="testing">Testing</option>
          <option value="unpublished">Unpublished</option>
          <option value="archived">Archived</option>
          <option value="failed">Failed</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setPage(1);
            setCategoryFilter(e.target.value);
          }}
          className="adm-input px-2.5 py-1.5 text-xs"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadGames()} />}
      {loading && <LoadingPanel label="Loading games catalogue..." />}

      {!loading && games.length === 0 && (
        <EmptyPanel
          title="No games match your filters"
          description="Create a new game record and upload an HTML5 ZIP package to get started."
          action={
            canWrite && (
              <AdminButton onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add First Game
              </AdminButton>
            )
          }
        />
      )}

      {!loading && games.length > 0 && (
        <div className="adm-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className="border-b text-[11px] uppercase"
                style={{
                  borderColor: 'var(--adm-border)',
                  backgroundColor: 'var(--adm-surface-muted)',
                  color: 'var(--adm-text-muted)',
                }}
              >
                <tr>
                  <th className="px-4 py-3 font-semibold">Game</th>
                  <th className="px-3 py-3 font-semibold">Category</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Visibility</th>
                  <th className="px-3 py-3 font-semibold">Plays</th>
                  <th className="px-3 py-3 font-semibold">Updated</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
                {games.map((g) => {
                  const cat = catMap.get(g.categoryId);
                  return (
                    <tr key={g.id} className="hover:opacity-95">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border"
                            style={{
                              borderColor: 'var(--adm-border)',
                              backgroundColor: 'var(--adm-surface-muted)',
                            }}
                          >
                            {g.thumbnail ? (
                              <img src={g.thumbnail} alt={g.title} className="h-full w-full object-cover" />
                            ) : (
                              <Gamepad2 className="h-4 w-4 opacity-50" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{g.title}</p>
                            <p className="truncate font-mono text-[11px]" style={{ color: 'var(--adm-text-subtle)' }}>
                              /{g.slug} · v{g.gameVersion}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">{cat?.name ?? '—'}</td>
                      <td className="px-3 py-3">
                        <StatusBadge label={g.status} tone={STATUS_TONE[g.status] ?? 'neutral'} />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          <StatusBadge
                            label={g.status === 'published' ? 'Public' : 'Hidden'}
                            tone={g.status === 'published' ? 'success' : 'neutral'}
                          />
                          {g.isFeatured && <StatusBadge label="Featured" tone="accent" />}
                        </div>
                      </td>
                      <td className="adm-tabular px-3 py-3 font-semibold">{g.playCount.toLocaleString()}</td>
                      <td className="px-3 py-3" style={{ color: 'var(--adm-text-muted)' }}>
                        {new Date(g.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewGame(g)}
                            title="Preview in sandbox"
                            className="rounded p-1.5 hover:opacity-75 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {canWrite && (
                            <>
                              <button
                                type="button"
                                onClick={() => void openEdit(g)}
                                title="Edit game"
                                className="rounded p-1.5 hover:opacity-75 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleFeatured(g)}
                                title={g.isFeatured ? 'Unfeature' : 'Feature'}
                                className="rounded p-1.5 hover:opacity-75 cursor-pointer"
                                style={{ color: g.isFeatured ? 'var(--adm-warn)' : 'inherit' }}
                              >
                                <Star className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDuplicate(g)}
                                title="Duplicate metadata"
                                className="rounded p-1.5 hover:opacity-75 cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          {canPublish && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleStatusChange(
                                    g,
                                    g.status === 'published' ? 'unpublished' : 'published',
                                  )
                                }
                                className="rounded px-2 py-1 text-[11px] font-semibold cursor-pointer"
                                style={{
                                  backgroundColor:
                                    g.status === 'published' ? 'var(--adm-warn-soft)' : 'var(--adm-success-soft)',
                                  color: g.status === 'published' ? 'var(--adm-warn)' : 'var(--adm-success)',
                                }}
                              >
                                {g.status === 'published' ? 'Unpublish' : 'Publish'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmTarget({ game: g, mode: 'archive' })}
                                title="Archive"
                                className="rounded p-1.5 hover:opacity-75 cursor-pointer"
                              >
                                <Archive className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmTarget({ game: g, mode: 'delete' })}
                                title="Delete"
                                className="rounded p-1.5 hover:opacity-75 cursor-pointer"
                                style={{ color: 'var(--adm-danger)' }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div
            className="flex items-center justify-between border-t px-4 py-2.5 text-xs"
            style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}
          >
            <span>Total: {total} games</span>
            <div className="flex gap-2">
              <AdminButton
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </AdminButton>
              <AdminButton
                size="sm"
                variant="secondary"
                disabled={page * 25 >= total}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </AdminButton>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6">
          <div className="adm-card flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden">
            <div
              className="flex items-center justify-between border-b px-5 py-3.5"
              style={{ borderColor: 'var(--adm-border)' }}
            >
              <div>
                <h2 className="text-sm font-bold">{editingId ? `Edit: ${form.title}` : 'Add New Game'}</h2>
                <p className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
                  Changes sync directly to PostgreSQL & R2.
                </p>
              </div>
              <button type="button" onClick={() => setEditorOpen(false)} className="p-1 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-1 border-b px-5 py-2 text-xs" style={{ borderColor: 'var(--adm-border)' }}>
              {(
                [
                  { id: 'basic', label: 'Basic Info' },
                  { id: 'media', label: 'Media' },
                  { id: 'build', label: 'HTML5 Build & Versions' },
                  { id: 'settings', label: 'Settings' },
                  { id: 'seo', label: 'SEO' },
                ] as Array<{ id: FormTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="rounded-md px-3 py-1.5 font-semibold cursor-pointer"
                  style={{
                    backgroundColor: activeTab === tab.id ? 'var(--adm-accent-soft)' : 'transparent',
                    color: activeTab === tab.id ? 'var(--adm-accent)' : 'var(--adm-text-muted)',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSave} className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {activeTab === 'basic' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold">Game Title *</label>
                    <input
                      required
                      value={form.title ?? ''}
                      onChange={(e) => {
                        const title = e.target.value;
                        setForm((p) => ({
                          ...p,
                          title,
                          slug: editingId ? p.slug : slugify(title),
                        }));
                      }}
                      className="adm-input w-full px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Unique Slug *</label>
                    <input
                      required
                      value={form.slug ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                      className="adm-input w-full px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Category *</label>
                    <select
                      required
                      value={form.categoryId ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
                      className="adm-input w-full px-3 py-2"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Developer / Creator</label>
                    <input
                      value={form.developerName ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, developerName: e.target.value }))}
                      className="adm-input w-full px-3 py-2"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold">Short Description (max 220)</label>
                    <input
                      maxLength={220}
                      value={form.shortDescription ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, shortDescription: e.target.value }))}
                      className="adm-input w-full px-3 py-2"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold">Full Description</label>
                    <textarea
                      rows={3}
                      value={form.description ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                      className="adm-input w-full px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Game Instructions</label>
                    <textarea
                      rows={2}
                      value={form.instructions ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, instructions: e.target.value }))}
                      className="adm-input w-full px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Controls</label>
                    <textarea
                      rows={2}
                      value={form.controls ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, controls: e.target.value }))}
                      className="adm-input w-full px-3 py-2"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold">Tags (comma-separated)</label>
                    <input
                      value={tagsInput}
                      onChange={(e) => setTagsInput(e.target.value)}
                      placeholder="puzzle, sorting, arcade"
                      className="adm-input w-full px-3 py-2"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'media' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block font-semibold">Main Thumbnail URL</label>
                      <div className="flex gap-2">
                        <input
                          value={form.thumbnail ?? ''}
                          onChange={(e) => setForm((p) => ({ ...p, thumbnail: e.target.value }))}
                          placeholder="https://..."
                          className="adm-input flex-1 px-3 py-2"
                        />
                        <label className="adm-input inline-flex items-center gap-1 px-2.5 py-2 font-semibold cursor-pointer">
                          <Upload className="h-3.5 w-3.5" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleUploadAsset('thumbnail', f);
                            }}
                          />
                        </label>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Cover Image URL</label>
                      <div className="flex gap-2">
                        <input
                          value={form.coverImageUrl ?? ''}
                          onChange={(e) => setForm((p) => ({ ...p, coverImageUrl: e.target.value }))}
                          placeholder="https://..."
                          className="adm-input flex-1 px-3 py-2"
                        />
                        <label className="adm-input inline-flex items-center gap-1 px-2.5 py-2 font-semibold cursor-pointer">
                          <Upload className="h-3.5 w-3.5" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleUploadAsset('coverImageUrl', f);
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Screenshots (one URL per line)</label>
                    <textarea
                      rows={3}
                      value={screenshotsInput}
                      onChange={(e) => setScreenshotsInput(e.target.value)}
                      className="adm-input w-full px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Preview Video URL (optional)</label>
                    <input
                      value={form.previewVideoUrl ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, previewVideoUrl: e.target.value }))}
                      className="adm-input w-full px-3 py-2"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'build' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block font-semibold">Entry File</label>
                      <input
                        value={form.entryFile ?? 'index.html'}
                        onChange={(e) => setForm((p) => ({ ...p, entryFile: e.target.value }))}
                        className="adm-input w-full px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Active Version</label>
                      <input
                        value={form.gameVersion ?? '1.0.0'}
                        onChange={(e) => setForm((p) => ({ ...p, gameVersion: e.target.value }))}
                        className="adm-input w-full px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Orientation</label>
                      <select
                        value={form.orientation ?? 'landscape'}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            orientation: e.target.value as Game['orientation'],
                          }))
                        }
                        className="adm-input w-full px-3 py-2"
                      >
                        <option value="landscape">Landscape (16:9)</option>
                        <option value="portrait">Portrait (9:12)</option>
                        <option value="responsive">Responsive</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block font-semibold">Active Game Build URL</label>
                      <input
                        value={form.gameUrl ?? ''}
                        onChange={(e) => setForm((p) => ({ ...p, gameUrl: e.target.value }))}
                        placeholder="Populated automatically on ZIP upload or paste https://..."
                        className="adm-input w-full px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Min Screen (W x H)</label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          value={form.minScreenWidth ?? 320}
                          onChange={(e) => setForm((p) => ({ ...p, minScreenWidth: Number(e.target.value) }))}
                          className="adm-input w-full px-2 py-2"
                        />
                        <input
                          type="number"
                          value={form.minScreenHeight ?? 240}
                          onChange={(e) => setForm((p) => ({ ...p, minScreenHeight: Number(e.target.value) }))}
                          className="adm-input w-full px-2 py-2"
                        />
                      </div>
                    </div>
                  </div>

                  {/* ZIP Upload Box */}
                  <div
                    className="rounded-lg border p-4"
                    style={{ borderColor: 'var(--adm-border)', backgroundColor: 'var(--adm-surface-muted)' }}
                  >
                    <h3 className="text-xs font-bold">Upload HTML5 ZIP Package</h3>
                    <p className="mt-0.5 text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
                      Validates ZIP signature, blocks unsafe paths/executables, verifies{' '}
                      <code>{form.entryFile || 'index.html'}</code>, and deploys to R2 without overwriting the
                      live build on failure.
                    </p>
                    {!editingId ? (
                      <p className="mt-2 text-xs font-semibold" style={{ color: 'var(--adm-warn)' }}>
                        Save basic game metadata first to enable ZIP package upload.
                      </p>
                    ) : (
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
                        <input
                          type="file"
                          accept=".zip,application/zip"
                          onChange={(e) => setZipFile(e.target.files?.[0] ?? null)}
                          className="adm-input px-2 py-1.5 sm:col-span-2"
                        />
                        <input
                          value={uploadVersion}
                          onChange={(e) => setUploadVersion(e.target.value)}
                          placeholder="Version (e.g. 1.0.1)"
                          className="adm-input px-2.5 py-1.5 font-mono"
                        />
                        <AdminButton
                          type="button"
                          onClick={() => void handleUploadZip()}
                          loading={uploadingZip}
                          disabled={!zipFile}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Upload & Validate
                        </AdminButton>
                        <input
                          value={uploadNotes}
                          onChange={(e) => setUploadNotes(e.target.value)}
                          placeholder="Release notes (optional)"
                          className="adm-input px-2.5 py-1.5 sm:col-span-4"
                        />
                      </div>
                    )}
                  </div>

                  {/* Version History & Rollback */}
                  {versions.length > 0 && (
                    <div>
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold">
                        <History className="h-3.5 w-3.5" /> Version History
                      </h3>
                      <div className="space-y-2">
                        {versions.map((v) => (
                          <div
                            key={v.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5"
                            style={{ borderColor: 'var(--adm-border)' }}
                          >
                            <div>
                              <span className="font-mono font-bold">v{v.version}</span>{' '}
                              <StatusBadge
                                label={v.isActive ? 'active' : v.validationStatus}
                                tone={v.isActive ? 'success' : v.validationStatus === 'passed' ? 'neutral' : 'danger'}
                              />
                              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
                                {v.fileCount} files · {(v.totalBytes / 1024).toFixed(1)} KB ·{' '}
                                {v.validationNotes || v.r2Prefix}
                              </p>
                            </div>
                            {!v.isActive && v.validationStatus === 'passed' && (
                              <AdminButton
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() => void handleRollback(v.id)}
                              >
                                <RotateCcw className="h-3 w-3" />
                                Rollback
                              </AdminButton>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'settings' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold">Publishing Status</label>
                    <select
                      value={form.status ?? 'draft'}
                      onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as GameStatus }))}
                      className="adm-input w-full px-3 py-2"
                    >
                      <option value="draft">Draft</option>
                      <option value="testing">Testing</option>
                      {canPublish && <option value="published">Published</option>}
                      {canPublish && <option value="unpublished">Unpublished</option>}
                      {canPublish && <option value="archived">Archived</option>}
                    </select>
                  </div>
                  <div className="space-y-2 pt-2 sm:col-span-2">
                    {[
                      { key: 'isFeatured', label: 'Featured on Homepage' },
                      { key: 'isTrending', label: 'Trending Badge' },
                      { key: 'isNew', label: 'New Game Badge' },
                      { key: 'ratingsEnabled', label: 'Enable Player Ratings' },
                      { key: 'leaderboardEnabled', label: 'Enable Leaderboard' },
                      { key: 'adsEnabled', label: 'Enable Ads for this Game' },
                      { key: 'allowFullscreen', label: 'Allow Fullscreen' },
                      { key: 'guestPlayEnabled', label: 'Enable Guest Play' },
                    ].map((opt) => (
                      <label key={opt.key} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean((form as Record<string, unknown>)[opt.key])}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, [opt.key]: e.target.checked }))
                          }
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'seo' && (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block font-semibold">SEO Title</label>
                    <input
                      value={form.seoTitle ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, seoTitle: e.target.value }))}
                      className="adm-input w-full px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Meta Description</label>
                    <textarea
                      rows={2}
                      value={form.metaDescription ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, metaDescription: e.target.value }))}
                      className="adm-input w-full px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Canonical URL</label>
                    <input
                      value={form.canonicalUrl ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, canonicalUrl: e.target.value }))}
                      className="adm-input w-full px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">Open Graph Image URL</label>
                    <input
                      value={form.ogImageUrl ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, ogImageUrl: e.target.value }))}
                      className="adm-input w-full px-3 py-2"
                    />
                  </div>
                </div>
              )}

              <div
                className="flex justify-end gap-2 border-t pt-4"
                style={{ borderColor: 'var(--adm-border)' }}
              >
                <AdminButton type="button" variant="secondary" onClick={() => setEditorOpen(false)}>
                  Close
                </AdminButton>
                <AdminButton type="submit" loading={saving}>
                  Save Game
                </AdminButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sandboxed Iframe Preview Modal */}
      {previewGame && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="adm-card flex w-full max-w-4xl flex-col overflow-hidden">
            <div
              className="flex items-center justify-between border-b px-4 py-3"
              style={{ borderColor: 'var(--adm-border)' }}
            >
              <div>
                <p className="text-sm font-bold">Sandboxed Preview: {previewGame.title}</p>
                <p className="font-mono text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
                  sandbox=&quot;{RECOMMENDED_IFRAME_SANDBOX}&quot;
                </p>
              </div>
              <div className="flex items-center gap-2">
                {previewGame.gameUrl && isValidGameUrl(previewGame.gameUrl) && (
                  <a
                    href={previewGame.gameUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold underline"
                  >
                    Open URL <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <button type="button" onClick={() => setPreviewGame(null)} className="p-1 cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="aspect-video w-full bg-black">
              {isValidGameUrl(previewGame.gameUrl) ? (
                <iframe
                  src={previewGame.gameUrl}
                  title={previewGame.title}
                  sandbox={RECOMMENDED_IFRAME_SANDBOX}
                  allow={RECOMMENDED_IFRAME_ALLOW}
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-zinc-400">
                  No valid HTML5 build URL configured for this game yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget?.mode === 'archive' ? 'Archive Game?' : 'Delete Game?'}
        description={
          confirmTarget?.mode === 'archive'
            ? `"${confirmTarget.game.title}" will be hidden from the public portal.`
            : `"${confirmTarget?.game.title}" will be soft-deleted and removed from public listings.`
        }
        confirmLabel={confirmTarget?.mode === 'archive' ? 'Archive' : 'Delete'}
        onConfirm={() => void handleConfirmDestructive()}
        onCancel={() => setConfirmTarget(null)}
        loading={confirmLoading}
      />
    </div>
  );
}

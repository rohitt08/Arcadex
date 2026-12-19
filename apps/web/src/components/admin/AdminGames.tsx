import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  ImagePlus,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { isValidGameUrl } from '@arcadex/game-sdk';
import type {
  Game,
  GameOrientation,
  GameStatus,
  PlatformCatalogState,
  SupportedDevice,
} from '@arcadex/types';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { catalogService, slugify } from '@arcadex/utilities';

interface AdminGamesProps {
  state: PlatformCatalogState;
  actorName: string;
}

interface FormState {
  id?: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  thumbnail: string;
  categoryId: string;
  gameUrl: string;
  gameVersion: string;
  orientation: GameOrientation;
  supportedDevices: SupportedDevice[];
  instructions: string;
  controls: string;
  tags: string;
  status: GameStatus;
  isFeatured: boolean;
  isTrending: boolean;
}

function makeEmptyForm(defaultCategoryId: string): FormState {
  return {
    title: '',
    slug: '',
    shortDescription: '',
    description: '',
    thumbnail: '',
    categoryId: defaultCategoryId,
    gameUrl: '',
    gameVersion: '1.0.0',
    orientation: 'landscape',
    supportedDevices: ['desktop', 'mobile', 'tablet'],
    instructions: '',
    controls: '',
    tags: '',
    status: 'draft',
    isFeatured: false,
    isTrending: false,
  };
}

export default function AdminGames({ state, actorName }: AdminGamesProps) {
  const categories = [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<FormState>(() => makeEmptyForm(categories[0]?.id ?? 'cat-puzzle'));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const openCreate = () => {
    setForm(makeEmptyForm(categories[0]?.id ?? 'cat-puzzle'));
    setError(null);
    setEditorOpen(true);
  };

  const openEdit = (game: Game) => {
    setForm({
      id: game.id,
      title: game.title,
      slug: game.slug,
      shortDescription: game.shortDescription,
      description: game.description,
      thumbnail: game.thumbnail,
      categoryId: game.categoryId,
      gameUrl: game.gameUrl,
      gameVersion: game.gameVersion,
      orientation: game.orientation,
      supportedDevices: [...game.supportedDevices],
      instructions: game.instructions,
      controls: game.controls,
      tags: game.tags.join(', '),
      status: game.status,
      isFeatured: game.isFeatured,
      isTrending: game.isTrending,
    });
    setError(null);
    setEditorOpen(true);
  };

  const toggleDevice = (device: SupportedDevice) => {
    setForm((prev) => {
      const exists = prev.supportedDevices.includes(device);
      const next = exists
        ? prev.supportedDevices.filter((d) => d !== device)
        : [...prev.supportedDevices, device];
      return { ...prev, supportedDevices: next.length > 0 ? next : prev.supportedDevices };
    });
  };

  const handleThumbnailFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      setError('Thumbnail exceeds 1.5 MB. For production builds, upload images to Cloudflare R2.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, thumbnail: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.title.trim()) {
      setError('Game title is required.');
      return;
    }

    if (form.gameUrl.trim() && !isValidGameUrl(form.gameUrl)) {
      setError('Game build URL must be a valid https://, http://, or relative /path URL.');
      return;
    }

    try {
      const saved = catalogService.upsertGame(
        {
          id: form.id,
          title: form.title.trim(),
          slug: slugify(form.slug || form.title),
          shortDescription: form.shortDescription.trim(),
          description: form.description.trim(),
          thumbnail: form.thumbnail.trim(),
          categoryId: form.categoryId,
          gameUrl: form.gameUrl.trim(),
          gameVersion: form.gameVersion.trim() || '1.0.0',
          orientation: form.orientation,
          supportedDevices: form.supportedDevices,
          instructions: form.instructions.trim(),
          controls: form.controls.trim(),
          tags: form.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          status: form.status,
          isFeatured: form.isFeatured,
          isTrending: form.isTrending,
          publishedAt: form.status === 'published' ? new Date().toISOString() : null,
        },
        actorName,
      );
      setEditorOpen(false);
      setNotice(`Saved "${saved.title}" (${saved.status}).`);
      window.setTimeout(() => setNotice(null), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save game.');
    }
  };

  const handleDelete = (game: Game) => {
    if (!window.confirm(`Delete "${game.title}" permanently?`)) return;
    catalogService.deleteGame(game.id, actorName);
    setNotice(`Deleted "${game.title}".`);
    window.setTimeout(() => setNotice(null), 3000);
  };

  const catMap = new Map(categories.map((c) => [c.id, c]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#20213A]">Game Management</h2>
          <p className="text-sm text-[#585B7A]">
            Add, edit, feature, publish, or archive games. Changes sync immediately across all pages.
          </p>
        </div>
        <button type="button" onClick={openCreate} className={BUTTON_VARIANTS.primary}>
          <Plus className="h-4 w-4" />
          Add Game
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#B0EBDA] bg-[#E5F9F2] px-4 py-3 text-sm font-semibold text-[#0E7452]">
          <CheckCircle2 className="h-4 w-4" />
          {notice}
        </div>
      )}

      {/* Games Table / Empty */}
      {state.games.length === 0 ? (
        <div className="ax-card border-2 border-dashed border-[#D9D3F5] p-10 text-center">
          <p className="font-display text-xl font-bold text-[#20213A]">No games in catalogue yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#585B7A]">
            Click &ldquo;Add Game&rdquo; to register your first HTML5 game build, upload its
            thumbnail, configure devices, and publish when ready.
          </p>
          <button type="button" onClick={openCreate} className={`${BUTTON_VARIANTS.secondary} mt-5`}>
            <Plus className="h-4 w-4" />
            Create First Game Entry
          </button>
        </div>
      ) : (
        <div className="ax-card overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5E1F7] bg-[#F8F7FF] text-xs font-bold uppercase tracking-wider text-[#8386A3]">
                <th className="px-4 py-3">Game</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Featured</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDFB]">
              {state.games.map((game) => {
                const cat = catMap.get(game.categoryId);
                return (
                  <tr key={game.id} className="hover:bg-[#FAF9FF]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EFEAFF]">
                          {game.thumbnail ? (
                            <img src={game.thumbnail} alt="" className="h-full w-full object-cover" />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#20213A]">{game.title}</p>
                          <p className="truncate text-xs text-[#8386A3]">/games/{game.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="rounded-full px-2.5 py-1 text-xs font-bold"
                        style={{
                          backgroundColor: cat?.accentBg ?? '#EFEAFF',
                          color: cat?.color ?? '#7856FF',
                        }}
                      >
                        {cat?.name ?? 'Unassigned'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => catalogService.toggleGamePublish(game.id, actorName)}
                        className={`rounded-full px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          game.status === 'published'
                            ? 'bg-[#E5F9F2] text-[#0E7452]'
                            : game.status === 'draft'
                              ? 'bg-[#FFF8DF] text-[#8E6B00]'
                              : 'bg-[#F2F0FC] text-[#585B7A]'
                        }`}
                        title="Click to toggle publish state"
                      >
                        {game.status}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => catalogService.toggleGameFeatured(game.id, actorName)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          game.isFeatured
                            ? 'bg-[#FFF8DF] text-[#9C7609]'
                            : 'bg-[#F2F0FC] text-[#8386A3] hover:text-[#20213A]'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${game.isFeatured ? 'fill-current' : ''}`} />
                        {game.isFeatured ? 'Featured' : 'Standard'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {game.status === 'published' && (
                          <a
                            href={`/games/${game.slug}`}
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5E1F7] text-[#585B7A] hover:bg-[#EFEAFF] hover:text-[#7856FF]"
                            title="View live game page"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(game)}
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5E1F7] text-[#585B7A] hover:bg-[#EFEAFF] hover:text-[#7856FF] cursor-pointer"
                          aria-label={`Edit ${game.title}`}
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(game)}
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#F7B8C5] text-[#EF4D6B] hover:bg-[#FEECEF] cursor-pointer"
                          aria-label={`Delete ${game.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Form */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#20213A]/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={form.id ? 'Edit Game' : 'Add New Game'}
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[#E5E1F7] bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between border-b border-[#F0EDFB] pb-4">
              <h3 className="font-display text-xl font-bold text-[#20213A]">
                {form.id ? 'Edit Game' : 'Add New Game'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F8F7FF] text-[#585B7A] hover:bg-[#EFEAFF] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-2xl border border-[#F7B8C5] bg-[#FEECEF] px-4 py-3 text-xs font-bold text-[#A1233D]">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">Game Title *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => {
                      const title = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        title,
                        slug: prev.id ? prev.slug : slugify(title),
                      }));
                    }}
                    placeholder="My Awesome Game"
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">URL Slug *</label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) => setForm((prev) => ({ ...prev, slug: slugify(e.target.value) }))}
                    placeholder="my-awesome-game"
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">Category</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm((prev) => ({ ...prev, categoryId: e.target.value }))}
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as GameStatus }))}
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:outline-none"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">Orientation</label>
                  <select
                    value={form.orientation}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, orientation: e.target.value as GameOrientation }))
                    }
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:outline-none"
                  >
                    <option value="landscape">Landscape (16:9)</option>
                    <option value="portrait">Portrait (Mobile)</option>
                    <option value="responsive">Responsive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#20213A]">
                  Short Description
                </label>
                <input
                  type="text"
                  maxLength={220}
                  value={form.shortDescription}
                  onChange={(e) => setForm((prev) => ({ ...prev, shortDescription: e.target.value }))}
                  placeholder="One-line pitch shown on game cards."
                  className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#20213A]">
                  Full Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Detailed description displayed on the game page."
                  className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">
                    Game Build URL (optional for drafts)
                  </label>
                  <input
                    type="text"
                    value={form.gameUrl}
                    onChange={(e) => setForm((prev) => ({ ...prev, gameUrl: e.target.value }))}
                    placeholder="https://cdn.example.com/game/index.html"
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">Version</label>
                  <input
                    type="text"
                    value={form.gameVersion}
                    onChange={(e) => setForm((prev) => ({ ...prev, gameVersion: e.target.value }))}
                    placeholder="1.0.0"
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#20213A]">
                  Thumbnail (URL or local upload preview)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={form.thumbnail}
                    onChange={(e) => setForm((prev) => ({ ...prev, thumbnail: e.target.value }))}
                    placeholder="https://cdn.example.com/thumbs/game.webp"
                    className="flex-1 rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:bg-white focus:outline-none"
                  />
                  <label className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#E5E1F7] bg-white px-4 py-2 text-xs font-bold text-[#20213A] hover:bg-[#EFEAFF] cursor-pointer">
                    <ImagePlus className="h-4 w-4 text-[#7856FF]" />
                    Upload Image
                    <input type="file" accept="image/*" className="sr-only" onChange={handleThumbnailFile} />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">Instructions</label>
                  <textarea
                    rows={2}
                    value={form.instructions}
                    onChange={(e) => setForm((prev) => ({ ...prev, instructions: e.target.value }))}
                    placeholder="Objective and gameplay tips..."
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#20213A]">Controls</label>
                  <textarea
                    rows={2}
                    value={form.controls}
                    onChange={(e) => setForm((prev) => ({ ...prev, controls: e.target.value }))}
                    placeholder="Arrow keys to move, Space to jump..."
                    className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#20213A]">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.tags}
                  onChange={(e) => setForm((prev) => ({ ...prev, tags: e.target.value }))}
                  placeholder="logic, fast-paced, singleplayer"
                  className="w-full rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-sm focus:border-[#7856FF] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#F8F7FF] p-4 border border-[#E5E1F7]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-bold text-[#20213A]">Supported Devices:</span>
                  {(['desktop', 'tablet', 'mobile'] as SupportedDevice[]).map((dev) => (
                    <label key={dev} className="inline-flex items-center gap-1.5 text-xs font-semibold capitalize cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.supportedDevices.includes(dev)}
                        onChange={() => toggleDevice(dev)}
                        className="rounded accent-[#7856FF]"
                      />
                      {dev}
                    </label>
                  ))}
                </div>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(e) => setForm((prev) => ({ ...prev, isFeatured: e.target.checked }))}
                      className="rounded accent-[#7856FF]"
                    />
                    Featured
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isTrending}
                      onChange={(e) => setForm((prev) => ({ ...prev, isTrending: e.target.checked }))}
                      className="rounded accent-[#FF914D]"
                    />
                    Trending
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className={BUTTON_VARIANTS.ghost}
                >
                  Cancel
                </button>
                <button type="submit" className={BUTTON_VARIANTS.primary}>
                  {form.id ? 'Save Changes' : 'Create Game'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

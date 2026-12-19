import { useEffect, useState } from 'react';
import {
  Check,
  Gamepad2,
  Heart,
  Info,
  Keyboard,
  Monitor,
  Share2,
  Smartphone,
  Tablet,
} from 'lucide-react';
import type { Game } from '@arcadex/types';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { useCatalog } from '@/lib/useCatalog';
import CategoryIcon from './CategoryIcon';
import EmptyState from './EmptyState';
import ErrorBoundary from './ErrorBoundary';
import GameGrid from './GameGrid';
import GamePlayer from './GamePlayer';

interface GameDetailClientProps {
  initialSlug?: string;
}

const TEMPLATE_PREVIEW: Game = {
  id: 'template-preview',
  title: 'Game Page Template Preview',
  slug: 'template',
  description:
    'This reusable layout demonstrates how every published Arcadex HTML5 game page will look — complete with the sandboxed iframe player, fullscreen toolbar, instructions, controls guide, favourite toggle, share button, and related games grid.',
  shortDescription: 'Preview of the reusable individual game detail template.',
  thumbnail: '',
  categoryId: 'cat-arcade',
  gameUrl: '',
  gameVersion: '1.0.0',
  orientation: 'landscape',
  supportedDevices: ['desktop', 'tablet', 'mobile'],
  instructions:
    'When you publish a game in the Admin Dashboard, its real rules, objectives, and scoring instructions appear here automatically.',
  controls:
    'Arrow Keys / WASD to move · Space to act · Tap / Swipe supported when mobile mode is enabled.',
  status: 'draft',
  isFeatured: false,
  isTrending: false,
  playCount: 0,
  favoriteCount: 0,
  tags: ['template', 'html5-ready'],
  publishedAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export default function GameDetailClient({ initialSlug }: GameDetailClientProps) {
  const { state, ready, service } = useCatalog();
  const [slug, setSlug] = useState(initialSlug ?? '');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialSlug || typeof window === 'undefined') return;
    const parts = window.location.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
    const detected = parts[1] ?? 'template';
    setSlug(detected);
  }, [initialSlug]);

  const isTemplate = slug === 'template' || !slug;
  const game = isTemplate
    ? TEMPLATE_PREVIEW
    : state.games.find((g) => g.slug === slug && g.status === 'published');

  if (!ready && !isTemplate) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-[420px] animate-pulse rounded-3xl bg-[#EFEAFF]" />
      </div>
    );
  }

  if (!game) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          variant="search"
          title="Game not found"
          description="This game URL does not match a published title yet. It may still be in draft mode or removed."
          actionLabel="Browse All Games"
          actionHref="/games"
          secondaryLabel="Manage in Admin"
          secondaryHref="/admin"
        />
      </div>
    );
  }

  const category = state.categories.find((c) => c.id === game.categoryId);
  const isFav = !isTemplate && state.favorites.includes(game.id);
  const related = isTemplate ? [] : service.getRelatedGames(game, 4);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: game.title, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // User cancelled share dialog
    }
  };

  return (
    <ErrorBoundary fallbackTitle="Game page could not render">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {isTemplate && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3E2A2] bg-[#FFF8DF] px-4 py-3 text-sm text-[#6B5003]">
            <span>
              <strong>Template Preview:</strong> No actual game is loaded here. Add your first
              game in Admin to populate real <code>/games/[slug]</code> pages.
            </span>
            <a href="/admin" className="font-bold text-[#5B3BE8] hover:underline">
              Open Admin Studio
            </a>
          </div>
        )}

        <GamePlayer
          title={game.title}
          gameUrl={game.gameUrl}
          thumbnail={game.thumbnail}
          orientation={game.orientation}
          isTemplatePreview={isTemplate}
          onStartPlay={() => {
            if (!isTemplate) service.recordPlay(game.id);
          }}
        />

        {/* Header bar & actions */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <div className="ax-card p-6 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div
                    className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#E5E1F7]"
                    style={{ backgroundColor: category?.accentBg ?? '#EFEAFF' }}
                  >
                    {game.thumbnail ? (
                      <img src={game.thumbnail} alt={game.title} className="h-full w-full object-cover" />
                    ) : (
                      <CategoryIcon
                        name={category?.icon ?? 'Gamepad2'}
                        className="h-8 w-8"
                        style={{ color: category?.color ?? '#7856FF' }}
                      />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {category && (
                        <a
                          href={`/category/${category.slug}`}
                          className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                          style={{ backgroundColor: category.accentBg, color: category.color }}
                        >
                          {category.name}
                        </a>
                      )}
                      <span className="rounded-full bg-[#F2F0FC] px-2.5 py-0.5 text-xs font-bold text-[#585B7A]">
                        v{game.gameVersion}
                      </span>
                    </div>
                    <h1 className="font-display mt-1.5 text-2xl font-bold text-[#20213A] sm:text-3xl">
                      {game.title}
                    </h1>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isTemplate}
                    onClick={() => service.toggleFavorite(game.id)}
                    className={`${
                      isFav
                        ? 'border-[#F7B8C5] bg-[#FEECEF] text-[#EF4D6B]'
                        : 'border-[#E5E1F7] bg-white text-[#20213A] hover:bg-[#EFEAFF]'
                    } inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                    {isFav ? 'Saved' : 'Favourite'}
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className={BUTTON_VARIANTS.ghost}
                  >
                    {copied ? <Check className="h-4 w-4 text-[#18B47E]" /> : <Share2 className="h-4 w-4" />}
                    {copied ? 'Copied!' : 'Share'}
                  </button>
                </div>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-[#585B7A] sm:text-base">
                {game.description}
              </p>

              {game.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {game.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg bg-[#F8F7FF] border border-[#E5E1F7] px-2.5 py-1 text-xs font-semibold text-[#585B7A]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="ax-card p-6">
                <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#20213A]">
                  <Info className="h-5 w-5 text-[#7856FF]" />
                  How to Play
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#585B7A]">
                  {game.instructions || 'Instructions will appear once added by the game publisher.'}
                </p>
              </div>
              <div className="ax-card p-6">
                <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#20213A]">
                  <Keyboard className="h-5 w-5 text-[#FF914D]" />
                  Controls
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#585B7A]">
                  {game.controls || 'Keyboard and touch control info will appear once published.'}
                </p>
              </div>
            </div>
          </div>

          <aside className="space-y-5 lg:col-span-4">
            <div className="ax-card p-6">
              <h2 className="font-display text-lg font-bold text-[#20213A]">Game Details</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-[#F0EDFB] pb-2.5">
                  <dt className="text-[#8386A3]">Plays</dt>
                  <dd className="font-bold text-[#20213A]">{game.playCount.toLocaleString()}</dd>
                </div>
                <div className="flex items-center justify-between border-b border-[#F0EDFB] pb-2.5">
                  <dt className="text-[#8386A3]">Orientation</dt>
                  <dd className="font-bold capitalize text-[#20213A]">{game.orientation}</dd>
                </div>
                <div className="flex items-center justify-between border-b border-[#F0EDFB] pb-2.5">
                  <dt className="text-[#8386A3]">Status</dt>
                  <dd className="font-bold capitalize text-[#20213A]">{game.status}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#8386A3]">Devices</dt>
                  <dd className="flex items-center gap-2 text-[#5B3BE8]">
                    {game.supportedDevices.includes('desktop') && (
                      <span title="Desktop"><Monitor className="h-4 w-4" /></span>
                    )}
                    {game.supportedDevices.includes('tablet') && (
                      <span title="Tablet"><Tablet className="h-4 w-4" /></span>
                    )}
                    {game.supportedDevices.includes('mobile') && (
                      <span title="Mobile"><Smartphone className="h-4 w-4" /></span>
                    )}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-3xl border border-dashed border-[#D9D3F5] bg-white/80 p-6 text-center">
              <Gamepad2 className="mx-auto h-7 w-7 text-[#9B83FF]" />
              <p className="mt-2 text-xs font-bold uppercase tracking-wider text-[#8386A3]">
                Ad Slot Reserved (Inactive)
              </p>
              <p className="mt-1 text-xs text-[#8386A3]">
                Advertising is disabled during MVP setup. Configure later in Admin Settings.
              </p>
            </div>
          </aside>
        </div>

        {/* Related Games */}
        <section className="mt-14">
          <h2 className="font-display mb-5 text-2xl font-bold text-[#20213A]">Related Games</h2>
          {related.length > 0 ? (
            <GameGrid
              games={related}
              categories={state.categories}
              favorites={state.favorites}
              onToggleFavorite={(id) => service.toggleFavorite(id)}
            />
          ) : (
            <EmptyState
              compact
              variant="sparkles"
              title="More games arriving soon"
              description="As you publish additional titles, related recommendations in the same category automatically appear here."
              actionLabel="Browse Categories"
              actionHref="/categories"
            />
          )}
        </section>
      </div>
    </ErrorBoundary>
  );
}

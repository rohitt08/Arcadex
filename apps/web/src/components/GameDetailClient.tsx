import { useEffect, useState } from 'react';
import {
  Check,
  Heart,
  Info,
  Keyboard,
  Monitor,
  Share2,
  Smartphone,
  Tablet,
} from 'lucide-react';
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

export default function GameDetailClient({ initialSlug }: GameDetailClientProps) {
  const { state, extras, ready, service, apiBase } = useCatalog();
  const [slug, setSlug] = useState(initialSlug ?? '');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialSlug || typeof window === 'undefined') return;
    const parts = window.location.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
    setSlug(parts[1] ?? '');
  }, [initialSlug]);

  const game = slug
    ? state.games.find((g) => g.slug === slug && g.status === 'published')
    : undefined;

  useEffect(() => {
    if (!game || typeof document === 'undefined') return;
    document.title = game.seoTitle || `${game.title} - Arcadex`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && (game.metaDescription || game.shortDescription)) {
      metaDesc.setAttribute('content', game.metaDescription || game.shortDescription);
    }
  }, [game]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <div className="h-[420px] animate-pulse rounded-2xl bg-[#16182C]" />
      </div>
    );
  }

  if (!game) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <EmptyState
          variant="search"
          title="Game not found"
          description="We could not find that game. It may have been moved or is not available to play yet."
          actionLabel="Browse All Games"
          actionHref="/games"
          secondaryLabel="Explore Categories"
          secondaryHref="/categories"
        />
      </div>
    );
  }

  const category = state.categories.find((c) => c.id === game.categoryId);
  const isFav = state.favorites.includes(game.id);
  const related = service.getRelatedGames(game, 5);
  const gameAdOverride = extras.ads.byGame.find((a) => a.gameId === game.id);
  const effectiveAdConfig = gameAdOverride ?? extras.ads.global;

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
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        <GamePlayer
          gameId={game.id}
          title={game.title}
          gameUrl={game.gameUrl}
          thumbnail={game.thumbnail}
          orientation={game.orientation}
          allowFullscreen={game.allowFullscreen ?? true}
          adsEnabled={game.adsEnabled ?? true}
          adConfig={effectiveAdConfig}
          apiBase={apiBase}
          onStartPlay={() => service.recordPlay(game.id)}
        />

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <div className="ax-card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div
                    className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#2A2E4F]"
                    style={{ backgroundColor: category?.accentBg ?? 'rgba(120, 86, 255, 0.18)' }}
                  >
                    {game.thumbnail ? (
                      <img src={game.thumbnail} alt={game.title} className="h-full w-full object-cover" />
                    ) : (
                      <CategoryIcon
                        name={category?.icon ?? 'Gamepad2'}
                        className="h-8 w-8"
                        style={{ color: category?.color ?? '#A18AFF' }}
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
                      <span className="rounded-full border border-[#2A2E4F] bg-[#1E213A] px-2.5 py-0.5 text-xs font-bold text-[#A8ACC8]">
                        v{game.gameVersion}
                      </span>
                    </div>
                    <h1 className="font-display mt-1.5 text-2xl font-bold text-[#F4F5FF] sm:text-3xl">
                      {game.title}
                    </h1>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => service.toggleFavorite(game.id)}
                    className={`${
                      isFav
                        ? 'border-[#FF5E7E]/50 bg-[#FF5E7E]/20 text-[#FF7A95]'
                        : 'border-[#2F3459] bg-[#1E213A] text-[#F4F5FF] hover:bg-[#282C4D]'
                    } inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition-colors cursor-pointer`}
                  >
                    <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                    {isFav ? 'Saved' : 'Favourite'}
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className={`${BUTTON_VARIANTS.ghost} rounded-full py-2`}
                  >
                    {copied ? <Check className="h-4 w-4 text-[#2EE0A3]" /> : <Share2 className="h-4 w-4" />}
                    {copied ? 'Copied!' : 'Share'}
                  </button>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#A8ACC8] sm:text-base">
                {game.description}
              </p>

              {game.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {game.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg border border-[#2A2E4F] bg-[#1E213A] px-2.5 py-1 text-xs font-semibold text-[#A8ACC8]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="ax-card p-5">
                <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#F4F5FF]">
                  <Info className="h-5 w-5 text-[#A18AFF]" />
                  How to Play
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#A8ACC8]">
                  {game.instructions || 'Instructions will appear once added for this game.'}
                </p>
              </div>
              <div className="ax-card p-5">
                <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#F4F5FF]">
                  <Keyboard className="h-5 w-5 text-[#FF9E61]" />
                  Controls
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#A8ACC8]">
                  {game.controls || 'Keyboard and touch control info will appear once published.'}
                </p>
              </div>
            </div>
          </div>

          <aside className="space-y-4 lg:col-span-4">
            <div className="ax-card p-5">
              <h2 className="font-display text-base font-bold text-[#F4F5FF]">Game Details</h2>
              <dl className="mt-3 space-y-2.5 text-sm">
                <div className="flex items-center justify-between border-b border-[#262A48] pb-2">
                  <dt className="text-[#7E82A6]">Plays</dt>
                  <dd className="font-bold text-[#F4F5FF]">{game.playCount.toLocaleString()}</dd>
                </div>
                <div className="flex items-center justify-between border-b border-[#262A48] pb-2">
                  <dt className="text-[#7E82A6]">Orientation</dt>
                  <dd className="font-bold capitalize text-[#F4F5FF]">{game.orientation}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#7E82A6]">Devices</dt>
                  <dd className="flex items-center gap-2 text-[#A18AFF]">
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
          </aside>
        </div>

        <section className="mt-10">
          <h2 className="font-display mb-4 text-xl font-bold text-[#F4F5FF]">Related Games</h2>
          {related.length > 0 ? (
            <GameGrid
              columns="5"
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
              description="As you add additional titles, related recommendations in the same category automatically appear here."
              actionLabel="Browse Categories"
              actionHref="/categories"
            />
          )}
        </section>
      </div>
    </ErrorBoundary>
  );
}

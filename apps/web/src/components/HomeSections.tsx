import {
  ChevronRight,
  Clock,
  Flame,
  Gamepad2,
  LayoutGrid,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { useCatalog } from '@/lib/useCatalog';
import CategoryCard from './CategoryCard';
import CategoryIcon from './CategoryIcon';
import BrandLogo from './BrandLogo';
import ErrorBoundary from './ErrorBoundary';
import GameCard, { GamePlaceholderCard } from './GameCard';
import GameGrid from './GameGrid';

function ShelfHeader({
  title,
  icon,
  iconBg,
  iconColor,
  actionLabel = 'View more',
  actionHref,
}: {
  title: string;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="mb-3.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-xl"
          style={{ backgroundColor: iconBg, color: iconColor }}
        >
          {icon}
        </span>
        <h2 className="font-display text-lg font-bold tracking-tight text-[#F4F5FF] sm:text-xl">
          {title}
        </h2>
      </div>
      {actionHref && (
        <a
          href={actionHref}
          className="inline-flex items-center gap-0.5 rounded-full px-3 py-1 text-xs font-bold text-[#A991FF] transition-colors hover:bg-[#7856FF]/20 hover:text-white"
        >
          {actionLabel}
          <ChevronRight className="h-3.5 w-3.5" />
        </a>
      )}
    </div>
  );
}

export default function HomeSections() {
  const { state, extras, service } = useCatalog();
  const categories = [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const published = state.games.filter((g) => g.status === 'published');
  const featured = published.filter((g) => g.isFeatured).slice(0, 5);
  const trending = published.filter((g) => g.isTrending).slice(0, 5);
  const newest = [...published]
    .sort(
      (a, b) =>
        new Date(b.publishedAt ?? b.createdAt).getTime() -
        new Date(a.publishedAt ?? a.createdAt).getTime(),
    )
    .slice(0, 5);
  const recentlyPlayed = service.getRecentlyPlayed().slice(0, 4);

  const heroSection = extras.sections.find((s) => s.sectionType === 'hero');
  const heroTitle = heroSection?.title || 'Welcome to Arcadex';
  const heroSubtitle =
    heroSection?.subtitle ||
    'Tap in, play free, no downloads. New favorites waiting around every corner.';
  const activeChallenge = extras.challenges[0];

  const countByCategory = new Map<string, number>();
  for (const g of published) {
    countByCategory.set(g.categoryId, (countByCategory.get(g.categoryId) ?? 0) + 1);
  }
  const catMap = new Map(categories.map((c) => [c.id, c]));

  return (
      <ErrorBoundary fallbackTitle="Homepage failed to render">
        <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-5 sm:px-6 sm:py-6">
          {/* Compact Welcome Strip */}
          {(!heroSection || heroSection.isEnabled) && (
            <section className="ax-card ax-hero-glow flex flex-col justify-between gap-4 overflow-hidden px-5 py-4 sm:flex-row sm:items-center sm:px-6 sm:py-5">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="hidden shrink-0 sm:block">
                  <BrandLogo compact />
                </div>
                <div className="min-w-0">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[#F4F5FF] sm:text-3xl">
                    {heroTitle}
                  </h1>
                  <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#B8BCD6] sm:text-sm">
                    {heroSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <a href="/games" className={`${BUTTON_VARIANTS.primary} rounded-full py-2 text-xs sm:text-sm`}>
                  <Gamepad2 className="h-4 w-4" />
                  All Games
                </a>
              </div>
            </section>
          )}

          {/* Active Daily Challenge Spotlight (when published in Admin Panel) */}
          {activeChallenge && activeChallenge.games?.slug && (
            <section className="ax-card flex flex-wrap items-center justify-between gap-4 border-[#FFD65A]/30 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFD65A]/15 text-[#FFD65A]">
                  <Trophy className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFD65A]">
                    Daily Challenge · {activeChallenge.rewardLabel}
                  </p>
                  <h2 className="font-display text-base font-bold text-[#F4F5FF]">
                    {activeChallenge.title} — {activeChallenge.games.title}
                  </h2>
                </div>
              </div>
              <a
                href={`/games/${activeChallenge.games.slug}`}
                className={`${BUTTON_VARIANTS.accent} rounded-full py-2 text-xs`}
              >
                Play Challenge
              </a>
            </section>
          )}

          {/* Horizontal Category Pill Bar */}
          <section aria-label="Quick category filter" className="-mx-4 px-4 sm:mx-0 sm:px-0">
            <div className="flex snap-x snap-mandatory items-center gap-2 overflow-x-auto overscroll-x-contain pb-1 ax-no-scrollbar">
              <a
                href="/games"
                className="inline-flex shrink-0 snap-start items-center gap-1.5 rounded-full bg-[#7856FF] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#896BFF]"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                All Games
              </a>
              {categories.map((cat) => (
                <a
                  key={cat.id}
                  href={`/category/${cat.slug}`}
                  className="inline-flex shrink-0 snap-start items-center gap-1.5 rounded-full border border-[#2A2E4F] bg-[#16182C] px-3.5 py-1.5 text-xs font-bold text-[#E1E3F5] transition-colors hover:border-[#4B5187] hover:bg-[#1E213A]"
                >
                  <CategoryIcon
                    name={cat.icon}
                    className="h-3.5 w-3.5"
                    style={{ color: cat.color }}
                  />
                  {cat.name}
                </a>
              ))}
            </div>
          </section>

          {/* Featured Spotlight Mosaic */}
          <section aria-labelledby="featured-heading">
            <ShelfHeader
              title="Featured Games"
              icon={<Star className="h-4 w-4 fill-current" />}
              iconBg="rgba(255, 214, 90, 0.16)"
              iconColor="#FFD65A"
              actionHref="/games"
            />
            {featured.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-4">
                <div className="sm:col-span-2 lg:row-span-2">
                  <GameCard
                    game={featured[0]}
                    category={catMap.get(featured[0].categoryId)}
                    isFavorite={state.favorites.includes(featured[0].id)}
                    onToggleFavorite={(id) => service.toggleFavorite(id)}
                  />
                </div>
                {featured.slice(1, 5).map((game) => (
                  <GameCard
                    key={game.id}
                    game={game}
                    category={catMap.get(game.categoryId)}
                    isFavorite={state.favorites.includes(game.id)}
                    onToggleFavorite={(id) => service.toggleFavorite(id)}
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
                <div className="col-span-2 lg:row-span-2">
                  <GamePlaceholderCard slotLabel="Featured Spotlight" large accent="violet" />
                </div>
                <GamePlaceholderCard slotLabel="Featured 2" accent="cyan" />
                <GamePlaceholderCard slotLabel="Featured 3" accent="orange" />
                <GamePlaceholderCard slotLabel="Featured 4" accent="gold" />
                <GamePlaceholderCard slotLabel="Featured 5" accent="mint" />
              </div>
            )}
          </section>

          {/* New Games */}
          <section aria-labelledby="new-heading">
            <ShelfHeader
              title="New Games"
              icon={<Sparkles className="h-4 w-4" />}
              iconBg="rgba(34, 209, 150, 0.16)"
              iconColor="#2EE0A3"
              actionHref="/new-games"
            />
            {newest.length > 0 ? (
              <GameGrid
                columns="5"
                games={newest}
                categories={categories}
                favorites={state.favorites}
                onToggleFavorite={(id) => service.toggleFavorite(id)}
              />
            ) : (
              <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4 xl:grid-cols-5">
                <GamePlaceholderCard slotLabel="New 1" accent="mint" />
                <GamePlaceholderCard slotLabel="New 2" accent="cyan" />
                <GamePlaceholderCard slotLabel="New 3" accent="violet" />
                <GamePlaceholderCard slotLabel="New 4" accent="gold" />
                <div className="hidden xl:block">
                  <GamePlaceholderCard slotLabel="New 5" accent="orange" />
                </div>
              </div>
            )}
          </section>

          {/* Trending Now */}
          <section aria-labelledby="trending-heading">
            <ShelfHeader
              title="Trending Now"
              icon={<Flame className="h-4 w-4" />}
              iconBg="rgba(255, 145, 77, 0.18)"
              iconColor="#FF9E61"
              actionHref="/popular-games"
            />
            {trending.length > 0 ? (
              <GameGrid
                columns="5"
                games={trending}
                categories={categories}
                favorites={state.favorites}
                onToggleFavorite={(id) => service.toggleFavorite(id)}
              />
            ) : (
              <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4 xl:grid-cols-5">
                <GamePlaceholderCard slotLabel="Trending 1" accent="orange" />
                <GamePlaceholderCard slotLabel="Trending 2" accent="gold" />
                <GamePlaceholderCard slotLabel="Trending 3" accent="violet" />
                <GamePlaceholderCard slotLabel="Trending 4" accent="cyan" />
                <div className="hidden xl:block">
                  <GamePlaceholderCard slotLabel="Trending 5" accent="mint" />
                </div>
              </div>
            )}
          </section>

          {/* Browse Categories */}
          <section aria-labelledby="categories-heading">
            <ShelfHeader
              title="Browse Categories"
              icon={<LayoutGrid className="h-4 w-4" />}
              iconBg="rgba(120, 86, 255, 0.18)"
              iconColor="#A18AFF"
              actionLabel="All genres"
              actionHref="/categories"
            />
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              {categories.map((cat) => (
                <CategoryCard
                  key={cat.id}
                  category={cat}
                  gameCount={countByCategory.get(cat.id) ?? 0}
                  compact
                />
              ))}
            </div>
          </section>

          {/* Recently Played */}
          <section aria-labelledby="recent-heading">
            <ShelfHeader
              title="Recently Played"
              icon={<Clock className="h-4 w-4" />}
              iconBg="rgba(77, 168, 255, 0.18)"
              iconColor="#5CB4FF"
              actionLabel="Profile"
              actionHref="/profile"
            />
            {recentlyPlayed.length > 0 ? (
              <GameGrid
                columns="5"
                games={recentlyPlayed.map((r) => r.game)}
                categories={categories}
                favorites={state.favorites}
                onToggleFavorite={(id) => service.toggleFavorite(id)}
              />
            ) : (
              <div className="ax-card flex flex-col items-center justify-center p-6 text-center sm:flex-row sm:justify-between sm:text-left">
                <div className="flex flex-col items-center gap-3 sm:flex-row">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#4DA8FF]/15 text-[#5CB4FF]">
                    <Clock className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#F4F5FF]">
                      No recent games yet
                    </h3>
                    <p className="mt-0.5 text-xs text-[#A8ACC8]">
                      Games you launch appear right here automatically — even while browsing as a
                      guest.
                    </p>
                  </div>
                </div>
                <a href="/games" className={`${BUTTON_VARIANTS.ghost} mt-4 shrink-0 rounded-full py-2 text-xs sm:mt-0`}>
                  Browse Catalogue
                </a>
              </div>
            )}
          </section>
        </div>
      </ErrorBoundary>
  );
}

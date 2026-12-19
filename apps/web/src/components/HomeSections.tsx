import { MotionConfig, motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarClock,
  Clock,
  Flame,
  Gamepad2,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { useCatalog } from '@/lib/useCatalog';
import CategoryCard from './CategoryCard';
import EmptyState from './EmptyState';
import ErrorBoundary from './ErrorBoundary';
import { GamePlaceholderCard } from './GameCard';
import GameGrid from './GameGrid';

function SectionHeader({
  eyebrow,
  title,
  icon,
  actionLabel,
  actionHref,
}: {
  eyebrow?: string;
  title: string;
  icon: React.ReactNode;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#7856FF]">
            {icon}
            {eyebrow}
          </p>
        )}
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#20213A] sm:text-3xl">
          {title}
        </h2>
      </div>
      {actionLabel && actionHref && (
        <a
          href={actionHref}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-sm font-bold text-[#7856FF] border border-[#E5E1F7] transition-colors hover:bg-[#EFEAFF]"
        >
          {actionLabel}
          <ArrowRight className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}

function HeroIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
      <div className="relative rounded-[2.25rem] border border-[#E5E1F7] bg-white p-6 shadow-[0_20px_50px_-20px_rgba(120,86,255,0.28)]">
        <div className="ax-grid-pattern relative flex aspect-[4/3] flex-col items-center justify-center rounded-3xl bg-[#F4F1FF] p-6">
          <div className="flex h-24 w-24 items-center justify-center rounded-[1.75rem] bg-[#7856FF] border-b-[6px] border-[#5232D9] shadow-lg">
            <Gamepad2 className="h-12 w-12 text-white" />
          </div>
          <div className="mt-5 flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[#20213A] shadow-sm">
            <span className="h-2 w-2 rounded-full bg-[#18B47E]" />
            HTML5 Sandbox Ready
          </div>
          <div className="mt-4 grid w-full max-w-[240px] grid-cols-3 gap-2">
            <span className="rounded-xl bg-white py-2 text-center text-[11px] font-bold text-[#7856FF] shadow-sm">
              Zero Lag
            </span>
            <span className="rounded-xl bg-[#FFF0E5] py-2 text-center text-[11px] font-bold text-[#D96923]">
              Touch OK
            </span>
            <span className="rounded-xl bg-[#FFF8DF] py-2 text-center text-[11px] font-bold text-[#9C7609]">
              Instant
            </span>
          </div>
        </div>

        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -left-4 -top-4 flex items-center gap-2 rounded-2xl border border-[#F3E2A2] bg-[#FFF8DF] px-3.5 py-2 shadow-md"
        >
          <Trophy className="h-4 w-4 text-[#D99B0C]" />
          <span className="text-xs font-bold text-[#20213A]">Daily Drops</span>
        </motion.div>

        <motion.div
          animate={{ y: [0, 6, 0] }}
          transition={{ duration: 4.1, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-3 -right-3 flex items-center gap-2 rounded-2xl border border-[#F7D1BA] bg-[#FFF0E5] px-3.5 py-2 shadow-md"
        >
          <Flame className="h-4 w-4 text-[#FF914D]" />
          <span className="text-xs font-bold text-[#20213A]">8 Genres</span>
        </motion.div>
      </div>
    </div>
  );
}

export default function HomeSections() {
  const { state, service } = useCatalog();
  const categories = [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const published = state.games.filter((g) => g.status === 'published');
  const featured = published.filter((g) => g.isFeatured).slice(0, 4);
  const trending = published.filter((g) => g.isTrending).slice(0, 4);
  const newest = [...published]
    .sort((a, b) => new Date(b.publishedAt ?? b.createdAt).getTime() - new Date(a.publishedAt ?? a.createdAt).getTime())
    .slice(0, 4);
  const recentlyPlayed = service.getRecentlyPlayed().slice(0, 4);

  const countByCategory = new Map<string, number>();
  for (const g of published) {
    countByCategory.set(g.categoryId, (countByCategory.get(g.categoryId) ?? 0) + 1);
  }

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary fallbackTitle="Homepage failed to render">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-[#E5E1F7] bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:px-8 lg:py-20">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-7"
            >
              <span className="inline-flex items-center gap-2 rounded-full bg-[#EFEAFF] px-4 py-1.5 text-xs font-bold text-[#5B3BE8]">
                <Sparkles className="h-3.5 w-3.5" />
                Browser gaming portal · MVP Foundation
              </span>

              <h1 className="font-display mt-5 text-4xl font-bold leading-[1.08] tracking-tight text-[#20213A] sm:text-5xl lg:text-[3.5rem]">
                Instant fun, right in your{' '}
                <span className="text-[#7856FF]">browser</span>.
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#585B7A] sm:text-lg">
                Arcadex is built to host hundreds of original, sandboxed HTML5 games across desktop,
                tablet, and mobile. Explore the portal foundation or publish your first title from
                the admin dashboard.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a href="/games" className={BUTTON_VARIANTS.primary}>
                  <Gamepad2 className="h-4 w-4" />
                  Browse Catalogue
                </a>
                <a href="/admin" className={BUTTON_VARIANTS.secondary}>
                  <ShieldCheck className="h-4 w-4" />
                  Open Admin Studio
                </a>
                <a href="/games/template" className={BUTTON_VARIANTS.ghost}>
                  Preview Game Page
                </a>
              </div>

              <div className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-[#F0EDFB] pt-6">
                <div>
                  <p className="font-display text-2xl font-bold text-[#20213A]">{published.length}</p>
                  <p className="text-xs font-semibold text-[#8386A3]">Published Games</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-[#20213A]">{categories.length}</p>
                  <p className="text-xs font-semibold text-[#8386A3]">Game Genres</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-[#20213A]">
                    {state.favorites.length}
                  </p>
                  <p className="text-xs font-semibold text-[#8386A3]">Saved Favourites</p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="lg:col-span-5"
            >
              <HeroIllustration />
            </motion.div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl space-y-16 px-4 pt-14 sm:px-6 lg:px-8">
          {/* Featured Games */}
          <section aria-labelledby="featured-heading">
            <SectionHeader
              eyebrow="Handpicked"
              title="Featured Games"
              icon={<Star className="h-3.5 w-3.5" />}
              actionLabel="All games"
              actionHref="/games"
            />
            {featured.length > 0 ? (
              <GameGrid
                games={featured}
                categories={categories}
                favorites={state.favorites}
                onToggleFavorite={(id) => service.toggleFavorite(id)}
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <GamePlaceholderCard slotLabel="Featured Slot 1" />
                <GamePlaceholderCard slotLabel="Featured Slot 2" />
                <GamePlaceholderCard slotLabel="Featured Slot 3" />
                <GamePlaceholderCard slotLabel="Featured Slot 4" />
              </div>
            )}
          </section>

          {/* Popular Categories */}
          <section aria-labelledby="categories-heading">
            <SectionHeader
              eyebrow="Browse by genre"
              title="Popular Categories"
              icon={<Zap className="h-3.5 w-3.5" />}
              actionLabel="All categories"
              actionHref="/categories"
            />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((cat) => (
                <CategoryCard
                  key={cat.id}
                  category={cat}
                  gameCount={countByCategory.get(cat.id) ?? 0}
                />
              ))}
            </div>
          </section>

          {/* Trending Games */}
          <section aria-labelledby="trending-heading">
            <SectionHeader
              eyebrow="Rising fast"
              title="Trending Now"
              icon={<Flame className="h-3.5 w-3.5" />}
              actionLabel="Popular games"
              actionHref="/popular-games"
            />
            {trending.length > 0 ? (
              <GameGrid
                games={trending}
                categories={categories}
                favorites={state.favorites}
                onToggleFavorite={(id) => service.toggleFavorite(id)}
              />
            ) : (
              <EmptyState
                compact
                variant="arcade"
                title="No trending games yet"
                description="Once games are published and marked as trending in the Admin Dashboard, they appear right here automatically."
                actionLabel="Go to Admin Studio"
                actionHref="/admin"
              />
            )}
          </section>

          {/* New Games */}
          <section aria-labelledby="new-heading">
            <SectionHeader
              eyebrow="Fresh launches"
              title="New Games"
              icon={<Sparkles className="h-3.5 w-3.5" />}
              actionLabel="See all new"
              actionHref="/new-games"
            />
            {newest.length > 0 ? (
              <GameGrid
                games={newest}
                categories={categories}
                favorites={state.favorites}
                onToggleFavorite={(id) => service.toggleFavorite(id)}
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <GamePlaceholderCard slotLabel="New Release 1" />
                <GamePlaceholderCard slotLabel="New Release 2" />
                <GamePlaceholderCard slotLabel="New Release 3" />
                <GamePlaceholderCard slotLabel="New Release 4" />
              </div>
            )}
          </section>

          {/* Recently Played + Daily Challenge */}
          <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <SectionHeader
                eyebrow="Jump back in"
                title="Recently Played"
                icon={<Clock className="h-3.5 w-3.5" />}
                actionLabel="Player profile"
                actionHref="/profile"
              />
              {recentlyPlayed.length > 0 ? (
                <GameGrid
                  columns="3"
                  games={recentlyPlayed.map((r) => r.game)}
                  categories={categories}
                  favorites={state.favorites}
                  onToggleFavorite={(id) => service.toggleFavorite(id)}
                />
              ) : (
                <EmptyState
                  compact
                  variant="clock"
                  title="Your recent shelf is empty"
                  description="Games you launch will be remembered automatically here — even while browsing as a guest."
                  actionLabel="Explore Categories"
                  actionHref="/categories"
                />
              )}
            </div>

            <div className="lg:col-span-5">
              <SectionHeader
                eyebrow="Play daily"
                title="Daily Challenge"
                icon={<CalendarClock className="h-3.5 w-3.5" />}
              />
              <div className="ax-card relative overflow-hidden p-6 sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FFF8DF] text-[#D99B0C] border border-[#F3E2A2]">
                    <Trophy className="h-7 w-7" />
                  </div>
                  <span className="rounded-full bg-[#FFF0E5] px-3 py-1 text-xs font-bold text-[#D96923]">
                    Coming soon
                  </span>
                </div>
                <h3 className="font-display mt-5 text-xl font-bold text-[#20213A]">
                  Daily Leaderboard Challenge
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#585B7A]">
                  Every day, one featured HTML5 game will host a 24-hour score challenge with XP
                  rewards and achievement badges tied to Supabase player profiles.
                </p>
                <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-[#F8F7FF] p-4 border border-[#E5E1F7]">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#8386A3]">
                      Reward Pool
                    </p>
                    <p className="font-display mt-0.5 text-lg font-bold text-[#7856FF]">+150 XP</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#8386A3]">
                      Status
                    </p>
                    <p className="font-display mt-0.5 text-lg font-bold text-[#20213A]">
                      Awaiting Game
                    </p>
                  </div>
                </div>
                <a href="/profile" className={`${BUTTON_VARIANTS.accent} mt-5 w-full`}>
                  View Achievements Preview
                </a>
              </div>
            </div>
          </section>
        </div>
      </ErrorBoundary>
    </MotionConfig>
  );
}

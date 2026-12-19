import { useState } from 'react';
import { Clock, Gamepad2, Heart, Lock, LogIn, Trophy, UserRound } from 'lucide-react';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { INITIAL_ACHIEVEMENTS } from '@arcadex/utilities';
import { useCatalog } from '@/lib/useCatalog';
import CategoryIcon from './CategoryIcon';
import EmptyState from './EmptyState';
import ErrorBoundary from './ErrorBoundary';
import GameGrid from './GameGrid';

type Tab = 'favorites' | 'recent' | 'achievements';

export default function ProfileDashboard() {
  const { state, service } = useCatalog();
  const [activeTab, setActiveTab] = useState<Tab>('favorites');

  const favorites = service.getFavorites();
  const recent = service.getRecentlyPlayed();
  const totalPlays = recent.length;

  return (
    <ErrorBoundary fallbackTitle="Profile dashboard failed to render">
      <div className="space-y-8">
        {/* Profile Header */}
        <div className="ax-card flex flex-col items-start justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-[#EFEAFF] text-[#7856FF] border-b-4 border-[#CFC8F0]">
              <UserRound className="h-8 w-8" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-[#20213A]">Guest Player</h1>
                <span className="rounded-full bg-[#FFF8DF] px-2.5 py-0.5 text-xs font-bold text-[#8E6B00]">
                  Local Session
                </span>
              </div>
              <p className="mt-1 text-sm text-[#585B7A]">
                Browse freely without registration. Sign in with Supabase Auth to sync favourites
                and achievements across devices.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a href="/login" className={BUTTON_VARIANTS.primary}>
              <LogIn className="h-4 w-4" />
              Sign In
            </a>
            <a href="/signup" className={BUTTON_VARIANTS.ghost}>
              Create Account
            </a>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="ax-card p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EFEAFF] text-[#7856FF]">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <p className="font-display mt-3 text-2xl font-bold text-[#20213A]">{totalPlays}</p>
            <p className="text-xs font-semibold text-[#8386A3]">Games Launched</p>
          </div>
          <div className="ax-card p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FEECEF] text-[#EF4D6B]">
              <Heart className="h-5 w-5" />
            </div>
            <p className="font-display mt-3 text-2xl font-bold text-[#20213A]">{favorites.length}</p>
            <p className="text-xs font-semibold text-[#8386A3]">Saved Favourites</p>
          </div>
          <div className="ax-card p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF8DF] text-[#D99B0C]">
              <Trophy className="h-5 w-5" />
            </div>
            <p className="font-display mt-3 text-2xl font-bold text-[#20213A]">0 / {INITIAL_ACHIEVEMENTS.length}</p>
            <p className="text-xs font-semibold text-[#8386A3]">Achievements Unlocked</p>
          </div>
          <div className="ax-card p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF0E5] text-[#FF914D]">
              <Clock className="h-5 w-5" />
            </div>
            <p className="font-display mt-3 text-2xl font-bold text-[#20213A]">0m</p>
            <p className="text-xs font-semibold text-[#8386A3]">Total Playtime</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'favorites' as Tab, label: `Favourites (${favorites.length})` },
            { id: 'recent' as Tab, label: `Recently Played (${recent.length})` },
            { id: 'achievements' as Tab, label: `Achievements (${INITIAL_ACHIEVEMENTS.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-2xl px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#7856FF] text-white'
                  : 'border border-[#E5E1F7] bg-white text-[#585B7A] hover:bg-[#EFEAFF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'favorites' &&
          (favorites.length > 0 ? (
            <GameGrid
              games={favorites}
              categories={state.categories}
              favorites={state.favorites}
              onToggleFavorite={(id) => service.toggleFavorite(id)}
            />
          ) : (
            <EmptyState
              variant="heart"
              title="No favourite games saved yet"
              description="Tap the heart button on any published game card to pin it to your personal shelf."
              actionLabel="Browse Games"
              actionHref="/games"
            />
          ))}

        {activeTab === 'recent' &&
          (recent.length > 0 ? (
            <GameGrid
              games={recent.map((r) => r.game)}
              categories={state.categories}
              favorites={state.favorites}
              onToggleFavorite={(id) => service.toggleFavorite(id)}
            />
          ) : (
            <EmptyState
              variant="clock"
              title="No recently played games"
              description="Once you start playing published games, your history shows up here automatically."
              actionLabel="Explore Categories"
              actionHref="/categories"
            />
          ))}

        {activeTab === 'achievements' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {INITIAL_ACHIEVEMENTS.map((ach) => (
              <div key={ach.id} className="ax-card flex items-start gap-4 p-5 opacity-90">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F2F0FC] text-[#8386A3]">
                  <CategoryIcon name={ach.icon} className="h-6 w-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#20213A]">{ach.title}</h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F0FC] px-2 py-0.5 text-[11px] font-bold text-[#8386A3]">
                      <Lock className="h-3 w-3" /> Locked
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#585B7A]">{ach.description}</p>
                  <p className="mt-2 text-xs font-bold text-[#7856FF]">Reward: +{ach.xpReward} XP</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}

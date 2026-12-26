import { useEffect, useState } from 'react';
import { Clock, Gamepad2, Heart, Lock, LogIn, LogOut, Trophy, UserRound } from 'lucide-react';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { INITIAL_ACHIEVEMENTS } from '@arcadex/utilities';
import { useCatalog } from '@/lib/useCatalog';
import { isLocalDevMockMode } from '@/lib/supabase';
import type { MockPlayerSession } from '@/lib/admin/localMockApi';
import CategoryIcon from './CategoryIcon';
import EmptyState from './EmptyState';
import ErrorBoundary from './ErrorBoundary';
import GameGrid from './GameGrid';

type Tab = 'favorites' | 'recent' | 'achievements';

export default function ProfileDashboard() {
  const { state, service } = useCatalog();
  const [activeTab, setActiveTab] = useState<Tab>('favorites');
  const [mockPlayer, setMockPlayer] = useState<MockPlayerSession | null>(null);

  useEffect(() => {
    if (import.meta.env.DEV && isLocalDevMockMode()) {
      void import('@/lib/admin/localMockApi').then(({ getMockPlayerSession }) => {
        setMockPlayer(getMockPlayerSession());
      });
    }
  }, []);

  const favorites = service.getFavorites();
  const recent = service.getRecentlyPlayed();
  const totalPlays = recent.length;

  return (
    <ErrorBoundary fallbackTitle="Profile dashboard failed to render">
      <div className="space-y-6">
        <div className="ax-card flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-7">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#7856FF]/35 bg-[#7856FF]/15 text-[#A991FF]">
              <UserRound className="h-8 w-8" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-[#F4F5FF]">
                  {mockPlayer ? mockPlayer.displayName : 'Guest Player'}
                </h1>
                <span className="rounded-full border border-[#FFD65A]/30 bg-[#FFD65A]/15 px-2.5 py-0.5 text-xs font-bold text-[#FFD65A]">
                  {mockPlayer ? 'Local Dev Account' : 'Local Session'}
                </span>
              </div>
              <p className="mt-1 text-sm text-[#A8ACC8]">
                {mockPlayer
                  ? `Signed in locally as ${mockPlayer.email}.`
                  : 'Play freely right now, or log in to save your favorites and achievements on any device.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {mockPlayer ? (
              <button
                type="button"
                onClick={() => {
                  if (import.meta.env.DEV) {
                    void import('@/lib/admin/localMockApi').then(({ signOutMockPlayer }) => {
                      signOutMockPlayer();
                    });
                  }
                  setMockPlayer(null);
                }}
                className={`${BUTTON_VARIANTS.ghost} rounded-full cursor-pointer`}
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            ) : (
              <>
                <a href="/login" className={`${BUTTON_VARIANTS.primary} rounded-full`}>
                  <LogIn className="h-4 w-4" />
                  Log In
                </a>
                <a href="/signup" className={`${BUTTON_VARIANTS.ghost} rounded-full`}>
                  Create Account
                </a>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="ax-card p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7856FF]/18 text-[#A991FF]">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <p className="font-display mt-3 text-2xl font-bold text-[#F4F5FF]">{totalPlays}</p>
            <p className="text-xs font-semibold text-[#8A8EB0]">Games Launched</p>
          </div>
          <div className="ax-card p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF5E7E]/18 text-[#FF7A95]">
              <Heart className="h-5 w-5" />
            </div>
            <p className="font-display mt-3 text-2xl font-bold text-[#F4F5FF]">{favorites.length}</p>
            <p className="text-xs font-semibold text-[#8A8EB0]">Saved Favourites</p>
          </div>
          <div className="ax-card p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFD65A]/16 text-[#FFD65A]">
              <Trophy className="h-5 w-5" />
            </div>
            <p className="font-display mt-3 text-2xl font-bold text-[#F4F5FF]">0 / {INITIAL_ACHIEVEMENTS.length}</p>
            <p className="text-xs font-semibold text-[#8A8EB0]">Achievements Unlocked</p>
          </div>
          <div className="ax-card p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF914D]/18 text-[#FF9E61]">
              <Clock className="h-5 w-5" />
            </div>
            <p className="font-display mt-3 text-2xl font-bold text-[#F4F5FF]">0m</p>
            <p className="text-xs font-semibold text-[#8A8EB0]">Total Playtime</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'favorites' as Tab, label: `Favourites (${favorites.length})`, icon: Heart },
            { id: 'recent' as Tab, label: `Recently Played (${recent.length})`, icon: Clock },
            { id: 'achievements' as Tab, label: `Achievements (${INITIAL_ACHIEVEMENTS.length})`, icon: Trophy },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer sm:text-sm ${
                activeTab === tab.id
                  ? 'bg-[#7856FF] text-white'
                  : 'border border-[#2A2E4F] bg-[#16182C] text-[#A8ACC8] hover:border-[#4B5187] hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </button>
            );
          })}
        </div>

        {activeTab === 'favorites' &&
          (favorites.length > 0 ? (
            <GameGrid
              columns="5"
              games={favorites}
              categories={state.categories}
              favorites={state.favorites}
              onToggleFavorite={(id) => service.toggleFavorite(id)}
            />
          ) : (
            <EmptyState
              variant="heart"
              title="No favourite games saved yet"
              description="Tap the heart icon on any game to save it to your personal shelf."
              actionLabel="Browse Games"
              actionHref="/games"
            />
          ))}

        {activeTab === 'recent' &&
          (recent.length > 0 ? (
            <GameGrid
              columns="5"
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
              <div key={ach.id} className="ax-card flex items-start gap-4 p-5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#1E213A] text-[#787CA0]">
                  <CategoryIcon name={ach.icon} className="h-6 w-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#F4F5FF]">{ach.title}</h3>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#2F3459] bg-[#1E213A] px-2 py-0.5 text-[11px] font-bold text-[#8A8EB0]">
                      <Lock className="h-3 w-3" /> Locked
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#A8ACC8]">{ach.description}</p>
                  <p className="mt-2 text-xs font-bold text-[#A991FF]">Reward: +{ach.xpReward} XP</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}

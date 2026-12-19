import { Activity, FileEdit, Gamepad2, Globe, Users } from 'lucide-react';
import type { PlatformCatalogState } from '@arcadex/types';
import { formatRelativeDate } from '@arcadex/utilities';

interface AdminOverviewProps {
  state: PlatformCatalogState;
  onNavigate: (tab: 'overview' | 'games' | 'categories' | 'analytics' | 'ads') => void;
}

export default function AdminOverview({ state, onNavigate }: AdminOverviewProps) {
  const totalGames = state.games.length;
  const publishedGames = state.games.filter((g) => g.status === 'published').length;
  const draftGames = state.games.filter((g) => g.status === 'draft').length;

  const stats = [
    { label: 'Total Games', value: totalGames, icon: Gamepad2, bg: '#EFEAFF', color: '#7856FF' },
    { label: 'Published Games', value: publishedGames, icon: Globe, bg: '#E5F9F2', color: '#18B47E' },
    { label: 'Draft Games', value: draftGames, icon: FileEdit, bg: '#FFF8DF', color: '#D99B0C' },
    {
      label: 'Registered Players',
      value: state.registeredPlayersCount,
      icon: Users,
      bg: '#FFF0E5',
      color: '#FF914D',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#20213A]">Dashboard Overview</h2>
          <p className="text-sm text-[#585B7A]">
            Monitor your Arcadex catalogue, player reach, and recent publishing actions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('games')}
          className="inline-flex items-center gap-2 rounded-2xl border-b-4 border-[#5333DA] bg-[#7856FF] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#6542F5] cursor-pointer"
        >
          Manage Games
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="ax-card p-5">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-2xl"
                style={{ backgroundColor: item.bg, color: item.color }}
              >
                <Icon className="h-5 w-5" />
              </div>
              <p className="font-display mt-3 text-3xl font-bold text-[#20213A]">{item.value}</p>
              <p className="text-xs font-semibold text-[#8386A3]">{item.label}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="ax-card p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-display flex items-center gap-2 text-lg font-bold text-[#20213A]">
              <Activity className="h-5 w-5 text-[#7856FF]" />
              Recent Activity
            </h3>
            <span className="text-xs font-semibold text-[#8386A3]">
              {state.activities.length} events
            </span>
          </div>

          {state.activities.length > 0 ? (
            <ul className="mt-4 divide-y divide-[#F0EDFB]">
              {state.activities.slice(0, 8).map((act) => (
                <li key={act.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#20213A]">{act.entityLabel}</p>
                    <p className="text-xs text-[#585B7A]">
                      {act.action} · by {act.actor}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#8386A3]">
                    {formatRelativeDate(act.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed border-[#D9D3F5] bg-[#F8F7FF] p-8 text-center">
              <p className="font-display text-base font-bold text-[#20213A]">No activity yet</p>
              <p className="mt-1 text-xs text-[#585B7A]">
                Create your first game, category, or ad config change to populate the audit log.
              </p>
            </div>
          )}
        </div>

        <div className="ax-card p-6 lg:col-span-5">
          <h3 className="font-display text-lg font-bold text-[#20213A]">Publishing Checklist</h3>
          <ol className="mt-4 space-y-3 text-sm text-[#585B7A]">
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFEAFF] text-xs font-bold text-[#7856FF]">
                1
              </span>
              <span>Build and host your HTML5 bundle on Cloudflare R2 or any HTTPS origin.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFEAFF] text-xs font-bold text-[#7856FF]">
                2
              </span>
              <span>Add title, slug, description, instructions, category, and thumbnail in Games.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFEAFF] text-xs font-bold text-[#7856FF]">
                3
              </span>
              <span>Switch status to Published. It automatically appears across the entire portal.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF8DF] text-xs font-bold text-[#9C7609]">
                4
              </span>
              <span>Connect Supabase Auth + PostgreSQL env vars before going live to production.</span>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}

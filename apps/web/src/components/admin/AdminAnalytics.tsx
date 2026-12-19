import { BarChart3, Globe2, MousePointerClick, PlayCircle, Users } from 'lucide-react';
import type { PlatformCatalogState } from '@arcadex/types';

interface AdminAnalyticsProps {
  state: PlatformCatalogState;
}

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SAMPLE_HEIGHTS = [12, 18, 10, 22, 16, 26, 20];

function PlaceholderBarChart({
  title,
  subtitle,
  icon,
  accent,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <div className="ax-card p-6">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-[#20213A]">{title}</h3>
          <p className="text-xs text-[#8386A3]">{subtitle}</p>
        </div>
        <div
          className="flex h-9 w-9 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${accent}1A`, color: accent }}
        >
          {icon}
        </div>
      </div>

      <div className="mt-6 flex h-32 items-end justify-between gap-2 rounded-2xl bg-[#F8F7FF] p-4 border border-dashed border-[#D9D3F5]">
        {WEEK_DAYS.map((day, idx) => (
          <div key={day} className="flex flex-1 flex-col items-center gap-1.5">
            <div
              className="w-full rounded-t-lg opacity-45"
              style={{
                height: `${SAMPLE_HEIGHTS[idx] * 2.5}px`,
                backgroundColor: accent,
              }}
            />
            <span className="text-[10px] font-bold text-[#8386A3]">{day}</span>
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-[11px] font-semibold text-[#8386A3]">
        Placeholder chart — connects to Supabase `game_sessions` &amp; Cloudflare Analytics later.
      </p>
    </div>
  );
}

export default function AdminAnalytics({ state }: AdminAnalyticsProps) {
  const totalLocalPlays = state.games.reduce((sum, g) => sum + g.playCount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#20213A]">Analytics (Preview)</h2>
          <p className="text-sm text-[#585B7A]">
            Placeholder dashboard ready for live telemetry once games launch.
          </p>
        </div>
        <span className="rounded-full bg-[#FFF8DF] px-3 py-1 text-xs font-bold text-[#8E6B00]">
          Live Pipeline Pending
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <PlaceholderBarChart
          title="Visitors"
          subtitle="0 live visitors tracked"
          icon={<Users className="h-4 w-4" />}
          accent="#7856FF"
        />
        <PlaceholderBarChart
          title="Game Views"
          subtitle="0 detail page views"
          icon={<MousePointerClick className="h-4 w-4" />}
          accent="#FF914D"
        />
        <PlaceholderBarChart
          title="Game Starts"
          subtitle={`${totalLocalPlays} local test plays`}
          icon={<PlayCircle className="h-4 w-4" />}
          accent="#18B47E"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="ax-card p-6">
          <h3 className="font-display flex items-center gap-2 text-lg font-bold text-[#20213A]">
            <BarChart3 className="h-5 w-5 text-[#7856FF]" />
            Popular Games
          </h3>
          {state.games.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-[#D9D3F5] bg-[#F8F7FF] p-8 text-center text-xs text-[#585B7A]">
              No game sessions recorded yet. Published games ranked by play count will display here.
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {[...state.games]
                .sort((a, b) => b.playCount - a.playCount)
                .slice(0, 5)
                .map((game) => (
                  <li key={game.id} className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[#20213A]">{game.title}</span>
                    <span className="font-bold text-[#7856FF]">{game.playCount} plays</span>
                  </li>
                ))}
            </ul>
          )}
        </div>

        <div className="ax-card p-6">
          <h3 className="font-display flex items-center gap-2 text-lg font-bold text-[#20213A]">
            <Globe2 className="h-5 w-5 text-[#2F9BFF]" />
            Country Distribution
          </h3>
          <div className="mt-4 space-y-3 rounded-2xl border border-dashed border-[#D9D3F5] bg-[#F8F7FF] p-5">
            {['United States', 'India', 'United Kingdom', 'Germany', 'Brazil'].map((country) => (
              <div key={country} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold text-[#585B7A]">
                  <span>{country}</span>
                  <span>0%</span>
                </div>
                <div className="h-2 rounded-full bg-[#E5E1F7]" />
              </div>
            ))}
            <p className="pt-1 text-[11px] font-semibold text-[#8386A3]">
              Cloudflare request geo headers (`cf-ipcountry`) can feed this breakdown via `apps/api`.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

import {
  Clock,
  Flame,
  Gamepad2,
  Heart,
  Home,
  LayoutGrid,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { DEFAULT_CATEGORIES } from '@arcadex/utilities';
import CategoryIcon from './CategoryIcon';
import SearchBar from './SearchBar';

interface SidebarProps {
  currentPath: string;
}

const PRIMARY_LINKS = [
  { label: 'Home', href: '/', icon: Home, color: '#A18AFF', bg: 'rgba(120, 86, 255, 0.18)' },
  { label: 'Recently Played', href: '/profile', icon: Clock, color: '#FF9E61', bg: 'rgba(255, 145, 77, 0.18)' },
  { label: 'Favourites', href: '/profile#favorites', icon: Heart, color: '#FF6B88', bg: 'rgba(255, 94, 126, 0.18)' },
  { label: 'New Games', href: '/new-games', icon: Sparkles, color: '#2EE0A3', bg: 'rgba(34, 209, 150, 0.16)' },
  { label: 'Popular', href: '/popular-games', icon: Flame, color: '#FF9E61', bg: 'rgba(255, 145, 77, 0.18)' },
  { label: 'All Games', href: '/games', icon: Gamepad2, color: '#5CB4FF', bg: 'rgba(77, 168, 255, 0.18)' },
  { label: 'Categories', href: '/categories', icon: LayoutGrid, color: '#FFD65A', bg: 'rgba(255, 214, 90, 0.16)' },
];

function isPathActive(currentPath: string, href: string): boolean {
  const clean = currentPath.replace(/\/+$/, '') || '/';
  const target = href.replace(/\/+$/, '') || '/';
  return clean === target;
}

export default function Sidebar({ currentPath }: SidebarProps) {
  const renderLinks = (isCollapsedView: boolean) => (
    <div className="flex h-full flex-col justify-between gap-4 overflow-y-auto px-2.5 py-3 ax-no-scrollbar">
      <div className="space-y-4">
        {!isCollapsedView && (
          <div className="px-1 md:hidden">
            <SearchBar placeholder="Search games..." />
          </div>
        )}

        <nav aria-label="Discover" className="space-y-1">
          {PRIMARY_LINKS.map((item) => {
            const Icon = item.icon;
            const active = isPathActive(currentPath, item.href);
            return (
              <a
                key={item.href}
                href={item.href}
                data-mobile-sidebar-close="true"
                title={isCollapsedView ? item.label : undefined}
                className={`group flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-semibold transition-colors ${
                  isCollapsedView ? 'justify-center' : ''
                } ${
                  active
                    ? 'bg-[#7856FF]/20 text-white font-bold ring-1 ring-[#7856FF]/40'
                    : 'text-[#B8BCD6] hover:bg-[#1E213A] hover:text-white'
                }`}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105"
                  style={{ backgroundColor: item.bg, color: item.color }}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {!isCollapsedView && <span className="truncate">{item.label}</span>}
              </a>
            );
          })}
        </nav>

        <div className="mx-2 border-t border-[#262A48]" />

        <nav aria-label="Game categories" className="space-y-1">
          {!isCollapsedView && (
            <p className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#787CA0]">
              Categories
            </p>
          )}
          {DEFAULT_CATEGORIES.map((cat) => {
            const href = `/category/${cat.slug}`;
            const active = isPathActive(currentPath, href);
            return (
              <a
                key={cat.id}
                href={href}
                data-mobile-sidebar-close="true"
                title={isCollapsedView ? cat.name : undefined}
                className={`group flex items-center gap-3 rounded-xl px-2.5 py-1.5 text-sm font-semibold transition-colors ${
                  isCollapsedView ? 'justify-center' : ''
                } ${
                  active
                    ? 'bg-[#7856FF]/20 text-white font-bold ring-1 ring-[#7856FF]/40'
                    : 'text-[#B8BCD6] hover:bg-[#1E213A] hover:text-white'
                }`}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105"
                  style={{ backgroundColor: cat.accentBg, color: cat.color }}
                >
                  <CategoryIcon name={cat.icon} className="h-4 w-4" />
                </span>
                {!isCollapsedView && <span className="truncate">{cat.name}</span>}
              </a>
            );
          })}
        </nav>
      </div>

      {!isCollapsedView && (
        <div className="border-t border-[#262A48] px-1 pt-3">
          <a
            href="/profile"
            data-mobile-sidebar-close="true"
            className="flex items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#5333DA] bg-[#7856FF] px-3 py-2 text-xs font-bold text-white shadow-[0_6px_14px_-6px_rgba(120,86,255,0.65)] transition-all hover:bg-[#8668FF] active:translate-y-0.5 active:border-b"
          >
            <UserRound className="h-4 w-4" aria-hidden="true" />
            Profile
          </a>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        id="ax-desktop-sidebar"
        className="hidden shrink-0 bg-[#131526] lg:block sticky top-16 h-[calc(100dvh-4rem)]"
      >
        <div className="h-full w-[220px]">{renderLinks(false)}</div>
      </aside>

      <div id="ax-mobile-sidebar-overlay" className="fixed inset-0 z-50 lg:hidden">
        <div
          data-mobile-sidebar-close="true"
          className="fixed inset-0 bg-black/65"
          aria-hidden="true"
        />
        <aside className="relative z-10 flex h-[100dvh] w-72 max-w-[85vw] flex-col border-r border-[#2A2E4F] bg-[#131526] pb-[env(safe-area-inset-bottom)] shadow-2xl">
          <div className="flex h-16 items-center justify-between border-b border-[#262A48] px-4">
            <span className="font-display text-lg font-bold text-[#F4F5FF]">Browse Arcadex</span>
            <button
              type="button"
              data-mobile-sidebar-close="true"
              aria-label="Close sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1E213A] text-[#F4F5FF] cursor-pointer"
            >
              <X className="h-5 w-5 pointer-events-none" />
            </button>
          </div>
          {renderLinks(false)}
        </aside>
      </div>
    </>
  );
}

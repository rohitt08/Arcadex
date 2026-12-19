import { LogIn, Menu, UserRound } from 'lucide-react';
import BrandLogo from './BrandLogo';
import SearchBar from './SearchBar';

interface NavbarProps {
  currentPath: string;
}

export default function Navbar({ currentPath: _currentPath }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 h-16 border-b border-[#262A48] bg-[#131526]/98 pt-[env(safe-area-inset-top)]">
      <div className="relative flex h-full items-center justify-between gap-2 px-3 sm:gap-3 sm:px-5">
        {/* Left: Sidebar Toggle + Logo */}
        <div className="relative z-10 flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            data-sidebar-toggle="true"
            aria-label="Toggle navigation sidebar"
            aria-controls="ax-desktop-sidebar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#D6D9EE] transition-colors hover:bg-[#232746] hover:text-white active:scale-95 cursor-pointer"
          >
            <Menu className="h-5 w-5 pointer-events-none" />
          </button>
          <a
            href="/"
            className="shrink-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E86FF]"
          >
            <BrandLogo />
          </a>
        </div>

        {/* Search Bar: flex-centered on tablet (no overlap), dead-center on desktop */}
        <div className="hidden flex-1 max-w-xs md:block lg:absolute lg:left-1/2 lg:w-full lg:max-w-md lg:-translate-x-1/2 xl:max-w-lg">
          <SearchBar placeholder="Search games..." />
        </div>

        {/* Right: Log in + Profile */}
        <div className="relative z-10 flex shrink-0 items-center gap-2.5">
          <a
            href="/login"
            className="hidden h-9 items-center gap-1.5 rounded-full border border-[#343A63] bg-[#1C1F38] px-4 text-xs font-bold text-[#E6E8FA] transition-all hover:border-[#7856FF]/60 hover:bg-[#25294A] hover:text-white sm:inline-flex"
          >
            <LogIn className="h-3.5 w-3.5 text-[#A991FF]" />
            Log in
          </a>
          <a
            href="/profile"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border-b-[3px] border-[#5333DA] bg-[#7856FF] px-4 text-xs font-bold text-white shadow-[0_6px_16px_-6px_rgba(120,86,255,0.7)] transition-all hover:bg-[#8769FF] active:translate-y-0.5 active:border-b"
          >
            <UserRound className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Profile</span>
          </a>
        </div>
      </div>
    </header>
  );
}

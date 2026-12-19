import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, ShieldCheck, UserRound, X } from 'lucide-react';
import BrandLogo from './BrandLogo';
import SearchBar from './SearchBar';

interface NavbarProps {
  currentPath: string;
}

const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'All Games', href: '/games' },
  { label: 'Categories', href: '/categories' },
  { label: 'New', href: '/new-games' },
  { label: 'Popular', href: '/popular-games' },
];

function isActive(currentPath: string, href: string): boolean {
  if (href === '/') return currentPath === '/';
  return currentPath === href || currentPath.startsWith(`${href}/`);
}

export default function Navbar({ currentPath }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E1F7]/90 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <a href="/" className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7856FF] rounded-2xl">
          <BrandLogo />
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const active = isActive(currentPath, link.href);
            return (
              <a
                key={link.href}
                href={link.href}
                className={`rounded-xl px-3.5 py-2 text-sm font-bold transition-colors ${
                  active
                    ? 'bg-[#EFEAFF] text-[#5B3BE8]'
                    : 'text-[#585B7A] hover:bg-[#F4F1FF] hover:text-[#20213A]'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        <div className="hidden w-64 xl:w-72 md:block">
          <SearchBar />
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <a
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-xs font-bold text-[#585B7A] transition-colors hover:border-[#CFC8F0] hover:bg-[#EFEAFF] hover:text-[#5B3BE8]"
            title="Admin Dashboard"
          >
            <ShieldCheck className="h-4 w-4" />
            <span className="hidden xl:inline">Admin</span>
          </a>
          <a
            href="/profile"
            className="inline-flex items-center gap-1.5 rounded-2xl border-b-[3px] border-[#5333DA] bg-[#7856FF] px-4 py-2 text-sm font-bold text-white transition-all hover:bg-[#6542F5] active:translate-y-0.5 active:border-b"
          >
            <UserRound className="h-4 w-4" />
            Profile
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5E1F7] bg-white text-[#20213A] lg:hidden cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-[#E5E1F7] bg-white lg:hidden"
          >
            <div className="space-y-3 px-4 py-4">
              <SearchBar />
              <nav aria-label="Mobile" className="grid grid-cols-2 gap-2">
                {NAV_LINKS.map((link) => {
                  const active = isActive(currentPath, link.href);
                  return (
                    <a
                      key={link.href}
                      href={link.href}
                      className={`rounded-xl px-3.5 py-2.5 text-sm font-bold ${
                        active
                          ? 'bg-[#EFEAFF] text-[#5B3BE8]'
                          : 'bg-[#F8F7FF] text-[#20213A] hover:bg-[#EFEAFF]'
                      }`}
                    >
                      {link.label}
                    </a>
                  );
                })}
              </nav>
              <div className="flex gap-2 pt-1">
                <a
                  href="/profile"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#7856FF] px-4 py-2.5 text-sm font-bold text-white"
                >
                  <UserRound className="h-4 w-4" />
                  Profile
                </a>
                <a
                  href="/login"
                  className="inline-flex flex-1 items-center justify-center rounded-2xl border border-[#E5E1F7] bg-white px-4 py-2.5 text-sm font-bold text-[#20213A]"
                >
                  Sign In
                </a>
                <a
                  href="/admin"
                  className="inline-flex items-center justify-center rounded-2xl border border-[#E5E1F7] bg-[#F8F7FF] px-3.5 py-2.5 text-sm font-bold text-[#585B7A]"
                  aria-label="Admin Dashboard"
                >
                  <ShieldCheck className="h-4 w-4" />
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

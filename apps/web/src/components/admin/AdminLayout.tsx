import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  CalendarClock,
  ChevronRight,
  FileText,
  FolderTree,
  Gamepad2,
  Globe,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { AdminPermissionCode } from '@arcadex/types';
import { useAdminAuth } from '@/lib/admin/AdminAuthContext';
import BrandLogo from '@/components/BrandLogo';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: AdminPermissionCode;
}

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', path: '/admin', icon: LayoutDashboard, permission: 'dashboard:read' },
  { id: 'games', label: 'Games', path: '/admin/games', icon: Gamepad2, permission: 'games:read' },
  { id: 'categories', label: 'Categories', path: '/admin/categories', icon: FolderTree, permission: 'games:read' },
  { id: 'users', label: 'Users', path: '/admin/users', icon: Users, permission: 'users:read' },
  { id: 'ads', label: 'Advertisements', path: '/admin/ads', icon: Megaphone, permission: 'ads:read' },
  { id: 'analytics', label: 'Analytics', path: '/admin/analytics', icon: BarChart3, permission: 'analytics:read' },
  { id: 'leaderboards', label: 'Leaderboards', path: '/admin/leaderboards', icon: Trophy, permission: 'games:read' },
  { id: 'challenges', label: 'Daily Challenges', path: '/admin/challenges', icon: CalendarClock, permission: 'games:read' },
  { id: 'cms', label: 'Content Management', path: '/admin/cms', icon: FileText, permission: 'cms:manage' },
  { id: 'seo', label: 'SEO Management', path: '/admin/seo', icon: Globe, permission: 'seo:manage' },
  { id: 'settings', label: 'Settings', path: '/admin/settings', icon: Settings, permission: 'settings:manage' },
  { id: 'admins', label: 'Admin Management', path: '/admin/admins', icon: ShieldCheck, permission: 'admins:manage' },
  { id: 'logs', label: 'Activity Logs', path: '/admin/logs', icon: Activity, permission: 'audit:read' },
];

export default function AdminLayout({
  currentPath,
  onNavigate,
  theme,
  onToggleTheme,
  alerts = [],
  children,
}: {
  currentPath: string;
  onNavigate: (path: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  alerts?: Array<{ id: string; title: string; time: string }>;
  children: ReactNode;
}) {
  const { admin, hasPermission, signOut } = useAdminAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const visibleNav = useMemo(
    () => ADMIN_NAV_ITEMS.filter((item) => !item.permission || hasPermission(item.permission)),
    [hasPermission],
  );

  const activeItem =
    visibleNav.find((item) =>
      item.path === '/admin'
        ? currentPath === '/admin' || currentPath === '/admin/'
        : currentPath.startsWith(item.path),
    ) ?? visibleNav[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        window.setTimeout(() => searchInputRef.current?.focus(), 20);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return visibleNav;
    return visibleNav.filter((item) => item.label.toLowerCase().includes(q));
  }, [searchQuery, visibleNav]);

  const renderSidebarBody = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div className="overflow-y-auto px-2.5 py-3">
        <nav className="space-y-0.5" aria-label="Admin navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.path === '/admin'
                ? currentPath === '/admin' || currentPath === '/admin/'
                : currentPath.startsWith(item.path);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.path);
                  setMobileOpen(false);
                }}
                title={isCollapsed ? item.label : undefined}
                style={{
                  backgroundColor: isActive ? 'var(--adm-accent-soft)' : 'transparent',
                  color: isActive ? 'var(--adm-accent)' : 'var(--adm-text-muted)',
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors hover:opacity-90 cursor-pointer ${
                  isCollapsed ? 'justify-center' : ''
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      <div
        className="border-t p-2.5"
        style={{ borderColor: 'var(--adm-border)' }}
      >
        {!isCollapsed && admin && (
          <div className="mb-2 rounded-lg px-2.5 py-2" style={{ backgroundColor: 'var(--adm-surface-muted)' }}>
            <p className="truncate text-xs font-semibold">{admin.displayName}</p>
            <p className="truncate text-[11px]" style={{ color: 'var(--adm-text-subtle)' }}>
              {admin.roleName}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={() => void signOut(false)}
          title="Sign out"
          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors hover:opacity-80 cursor-pointer ${
            isCollapsed ? 'justify-center' : ''
          }`}
          style={{ color: 'var(--adm-danger)' }}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r transition-all duration-200 lg:flex ${
          collapsed ? 'w-16' : 'w-60'
        }`}
        style={{
          backgroundColor: 'var(--adm-surface)',
          borderColor: 'var(--adm-border)',
        }}
      >
        <div
          className="flex h-14 items-center justify-between border-b px-3"
          style={{ borderColor: 'var(--adm-border)' }}
        >
          {!collapsed && (
            <a href="/" className="flex items-center gap-2" title="View public Arcadex site">
              <BrandLogo compact />
              <span className="text-sm font-bold tracking-tight">Arcadex</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-md p-1.5 transition-colors hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--adm-text-muted)' }}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>
        <div className="flex-1 overflow-hidden">{renderSidebarBody(collapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside
            className="relative z-10 flex h-full w-64 flex-col border-r"
            style={{ backgroundColor: 'var(--adm-surface)', borderColor: 'var(--adm-border)' }}
          >
            <div
              className="flex h-14 items-center justify-between border-b px-3"
              style={{ borderColor: 'var(--adm-border)' }}
            >
              <div className="flex items-center gap-2">
                <BrandLogo compact />
                <span className="text-sm font-bold">Arcadex Admin</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1.5 cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">{renderSidebarBody(false)}</div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header
          className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b px-4 sm:px-6"
          style={{
            backgroundColor: 'var(--adm-surface)',
            borderColor: 'var(--adm-border)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <nav className="flex items-center gap-1.5 text-xs" aria-label="Breadcrumb">
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="font-medium hover:underline cursor-pointer"
                style={{ color: 'var(--adm-text-muted)' }}
              >
                Admin
              </button>
              {activeItem && activeItem.id !== 'dashboard' && (
                <>
                  <ChevronRight className="h-3.5 w-3.5" style={{ color: 'var(--adm-text-subtle)' }} />
                  <span className="truncate font-semibold">{activeItem.label}</span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Search */}
            <button
              type="button"
              onClick={() => {
                setSearchOpen(true);
                window.setTimeout(() => searchInputRef.current?.focus(), 20);
              }}
              className="hidden items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs sm:inline-flex cursor-pointer"
              style={{
                borderColor: 'var(--adm-border)',
                backgroundColor: 'var(--adm-bg)',
                color: 'var(--adm-text-muted)',
              }}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Jump to...</span>
              <kbd className="rounded px-1 text-[10px]" style={{ backgroundColor: 'var(--adm-surface-muted)' }}>
                Ctrl+K
              </kbd>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle light or dark theme"
              className="rounded-lg border p-2 transition-colors hover:opacity-80 cursor-pointer"
              style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative rounded-lg border p-2 transition-colors hover:opacity-80 cursor-pointer"
                style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}
              >
                <Bell className="h-4 w-4" />
                {alerts.length > 0 && (
                  <span
                    className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--adm-accent)' }}
                  />
                )}
              </button>
              {notifOpen && (
                <div className="adm-card absolute right-0 mt-2 w-72 p-3 shadow-xl">
                  <p className="text-xs font-bold">Platform Alerts</p>
                  <div className="mt-2 space-y-2">
                    {alerts.length === 0 ? (
                      <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>
                        No recent alerts.
                      </p>
                    ) : (
                      alerts.slice(0, 5).map((a) => (
                        <div
                          key={a.id}
                          className="rounded-md p-2 text-xs"
                          style={{ backgroundColor: 'var(--adm-surface-muted)' }}
                        >
                          <p className="font-medium">{a.title}</p>
                          <p className="mt-0.5 text-[10px]" style={{ color: 'var(--adm-text-subtle)' }}>
                            {a.time}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--adm-border)' }}
              >
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: 'var(--adm-accent)' }}
                >
                  {admin?.displayName?.slice(0, 1).toUpperCase() ?? 'A'}
                </span>
                <span className="hidden sm:inline">{admin?.displayName ?? 'Admin'}</span>
              </button>
              {profileOpen && (
                <div className="adm-card absolute right-0 mt-2 w-56 p-2 shadow-xl">
                  <div className="border-b px-2.5 py-2" style={{ borderColor: 'var(--adm-border)' }}>
                    <p className="truncate text-xs font-bold">{admin?.email}</p>
                    <p className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
                      Role: {admin?.roleName}
                    </p>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <a
                      href="/"
                      className="block rounded-md px-2.5 py-1.5 text-xs hover:opacity-80"
                      style={{ color: 'var(--adm-text-muted)' }}
                    >
                      Open Public Portal
                    </a>
                    <button
                      type="button"
                      onClick={() => void signOut(false)}
                      className="block w-full rounded-md px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer"
                      style={{ color: 'var(--adm-danger)' }}
                    >
                      Sign out
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOut(true)}
                      className="block w-full rounded-md px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer"
                      style={{ color: 'var(--adm-danger)' }}
                    >
                      Sign out & revoke all sessions
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Quick Search Modal */}
        {searchOpen && (
          <div
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-20"
            onClick={() => setSearchOpen(false)}
          >
            <div className="adm-card w-full max-w-md p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-2 border-b pb-2" style={{ borderColor: 'var(--adm-border)' }}>
                <Search className="h-4 w-4" style={{ color: 'var(--adm-text-muted)' }} />
                <input
                  ref={searchInputRef}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Jump to admin section..."
                  className="w-full bg-transparent text-sm focus:outline-none"
                />
              </div>
              <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
                {searchResults.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.path);
                        setSearchOpen(false);
                        setSearchQuery('');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs font-medium hover:opacity-80 cursor-pointer"
                      style={{ backgroundColor: 'var(--adm-surface-muted)' }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Content */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

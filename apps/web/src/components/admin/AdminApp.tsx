import { useCallback, useEffect, useState } from 'react';
import { AdminAuthProvider, useAdminAuth } from '@/lib/admin/AdminAuthContext';
import { LoadingPanel, ToastProvider } from './AdminUi';
import AdminLayout from './AdminLayout';
import AdminLoginPage from './pages/AdminLoginPage';
import DashboardPage from './pages/DashboardPage';
import GamesPage from './pages/GamesPage';
import CategoriesPage from './pages/CategoriesPage';
import UsersPage from './pages/UsersPage';
import AdsPage from './pages/AdsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import LeaderboardsPage from './pages/LeaderboardsPage';
import ChallengesPage from './pages/ChallengesPage';
import CmsPage from './pages/CmsPage';
import SeoPage from './pages/SeoPage';
import SettingsPage from './pages/SettingsPage';
import AdminManagementPage from './pages/AdminManagementPage';
import ActivityLogsPage from './pages/ActivityLogsPage';

const THEME_STORAGE_KEY = 'arcadex.admin.theme';

function AdminRouter({
  theme,
  onToggleTheme,
}: {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}) {
  const { admin, loading } = useAdminAuth();
  const [path, setPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/admin',
  );

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPath(nextPath);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <LoadingPanel label="Verifying administrator session..." />
        </div>
      </div>
    );
  }

  if (!admin) {
    return <AdminLoginPage theme={theme} onToggleTheme={onToggleTheme} />;
  }

  const normalized = path.replace(/\/+$/, '') || '/admin';

  const renderPage = () => {
    if (normalized === '/admin' || normalized === '/admin/login') {
      return <DashboardPage onNavigate={navigate} />;
    }
    if (normalized.startsWith('/admin/games')) return <GamesPage />;
    if (normalized.startsWith('/admin/categories')) return <CategoriesPage />;
    if (normalized.startsWith('/admin/users')) return <UsersPage />;
    if (normalized.startsWith('/admin/ads')) return <AdsPage />;
    if (normalized.startsWith('/admin/analytics')) return <AnalyticsPage />;
    if (normalized.startsWith('/admin/leaderboards')) return <LeaderboardsPage />;
    if (normalized.startsWith('/admin/challenges')) return <ChallengesPage />;
    if (normalized.startsWith('/admin/cms')) return <CmsPage />;
    if (normalized.startsWith('/admin/seo')) return <SeoPage />;
    if (normalized.startsWith('/admin/settings')) return <SettingsPage />;
    if (normalized.startsWith('/admin/admins')) return <AdminManagementPage />;
    if (normalized.startsWith('/admin/logs')) return <ActivityLogsPage />;
    return <DashboardPage onNavigate={navigate} />;
  };

  return (
    <AdminLayout
      currentPath={normalized}
      onNavigate={navigate}
      theme={theme}
      onToggleTheme={onToggleTheme}
    >
      {renderPage()}
    </AdminLayout>
  );
}

export default function AdminApp() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'dark';
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  });

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      }
      return next;
    });
  }, []);

  return (
    <div className="ax-admin-root" data-admin-theme={theme}>
      <ToastProvider>
        <AdminAuthProvider>
          <AdminRouter theme={theme} onToggleTheme={toggleTheme} />
        </AdminAuthProvider>
      </ToastProvider>
    </div>
  );
}

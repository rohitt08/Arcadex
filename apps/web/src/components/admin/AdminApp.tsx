import { useEffect, useState } from 'react';
import {
  BarChart3,
  FolderKanban,
  Gamepad2,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { useCatalog } from '@/lib/useCatalog';
import ErrorBoundary from '../ErrorBoundary';
import AdminAds from './AdminAds';
import AdminAnalytics from './AdminAnalytics';
import AdminCategories from './AdminCategories';
import AdminGames from './AdminGames';
import AdminOverview from './AdminOverview';

type AdminTab = 'overview' | 'games' | 'categories' | 'analytics' | 'ads';

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'games', label: 'Games', icon: Gamepad2 },
  { id: 'categories', label: 'Categories', icon: FolderKanban },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'ads', label: 'Ad Settings', icon: Megaphone },
];

export default function AdminApp() {
  const { state, service } = useCatalog();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [authStatus, setAuthStatus] = useState<'checking' | 'authorized' | 'unauthorized' | 'local-locked'>('checking');
  const [actorName, setActorName] = useState('Local Admin');

  useEffect(() => {
    const checkRole = async () => {
      if (!isSupabaseConfigured) {
        const localUnlocked = sessionStorage.getItem('arcadex.admin.local-session') === '1';
        setAuthStatus(localUnlocked ? 'authorized' : 'local-locked');
        setActorName('Local Admin');
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        setAuthStatus('unauthorized');
        return;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) {
        setAuthStatus('unauthorized');
        return;
      }

      const { data: roleRow } = await supabase
        .from('admin_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();

      if (roleRow && ['owner', 'admin', 'editor'].includes(roleRow.role)) {
        setActorName(user.email ?? 'Admin');
        setAuthStatus('authorized');
      } else {
        setAuthStatus('unauthorized');
      }
    };

    checkRole();
  }, []);

  const unlockLocalPreview = () => {
    sessionStorage.setItem('arcadex.admin.local-session', '1');
    setAuthStatus('authorized');
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured) {
      const supabase = getSupabaseClient();
      await supabase?.auth.signOut();
      setAuthStatus('unauthorized');
    } else {
      sessionStorage.removeItem('arcadex.admin.local-session');
      setAuthStatus('local-locked');
    }
  };

  if (authStatus === 'checking') {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="h-44 animate-pulse rounded-3xl bg-[#EFEAFF]" />
      </div>
    );
  }

  if (authStatus === 'unauthorized') {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <div className="ax-card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEECEF] text-[#EF4D6B]">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-[#20213A]">Admin Access Required</h1>
          <p className="mt-2 text-sm text-[#585B7A]">
            This route is protected by role-based authorization (<code>public.admin_roles</code>).
            Sign in with an authorized administrator account to continue.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a href="/login" className={BUTTON_VARIANTS.primary}>
              Sign In
            </a>
            <a href="/" className={BUTTON_VARIANTS.ghost}>
              Back to Portal
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (authStatus === 'local-locked') {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="ax-card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFEAFF] text-[#7856FF]">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-[#20213A]">
            Arcadex Admin Studio
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#585B7A]">
            Supabase credentials are not set in this environment, so Admin Studio is running in{' '}
            <strong>Local Preview Mode</strong> backed by browser <code>localStorage</code>.
          </p>
          <div className="mt-4 rounded-2xl border border-[#F3E2A2] bg-[#FFF8DF] p-3.5 text-left text-xs text-[#6B5003]">
            <strong>Production Security Note:</strong> When <code>PUBLIC_SUPABASE_URL</code> and{' '}
            <code>PUBLIC_SUPABASE_ANON_KEY</code> are set, this gate automatically enforces real
            Supabase Auth + <code>admin_roles</code> RLS checks.
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={unlockLocalPreview} className={BUTTON_VARIANTS.primary}>
              Enter Local Admin Preview
            </button>
            <a href="/" className={BUTTON_VARIANTS.ghost}>
              Return Home
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary fallbackTitle="Admin dashboard failed to render">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Sidebar */}
          <aside className="lg:col-span-3">
            <div className="ax-card sticky top-24 space-y-5 p-4">
              <div className="flex items-center gap-3 border-b border-[#F0EDFB] pb-4 px-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#7856FF] text-white">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-base font-bold text-[#20213A]">Admin Studio</p>
                  <p className="truncate text-xs font-semibold text-[#8386A3]">{actorName}</p>
                </div>
              </div>

              <nav aria-label="Admin sections" className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#EFEAFF] text-[#5B3BE8]'
                          : 'text-[#585B7A] hover:bg-[#F8F7FF] hover:text-[#20213A]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>

              <div className="space-y-2 border-t border-[#F0EDFB] pt-4">
                {!isSupabaseConfigured && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Reset local catalogue back to completely empty state?')) {
                        service.resetToEmpty();
                      }
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E5E1F7] bg-[#F8F7FF] px-3 py-2 text-xs font-bold text-[#585B7A] hover:bg-[#EFEAFF] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Empty Catalogue
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#F7B8C5] bg-white px-3 py-2 text-xs font-bold text-[#EF4D6B] hover:bg-[#FEECEF] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Lock / Sign Out
                </button>
              </div>
            </div>
          </aside>

          {/* Main Admin Workspace */}
          <div className="lg:col-span-9">
            {!isSupabaseConfigured && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E1F7] bg-white px-4 py-2.5 text-xs text-[#585B7A]">
                <span>
                  <strong className="text-[#7856FF]">Local Storage Mode:</strong> Changes persist in
                  this browser and immediately update the live portal pages.
                </span>
                <a href="/" className="font-bold text-[#7856FF] hover:underline">
                  View Portal →
                </a>
              </div>
            )}

            {activeTab === 'overview' && (
              <AdminOverview state={state} onNavigate={setActiveTab} />
            )}
            {activeTab === 'games' && <AdminGames state={state} actorName={actorName} />}
            {activeTab === 'categories' && (
              <AdminCategories state={state} actorName={actorName} />
            )}
            {activeTab === 'analytics' && <AdminAnalytics state={state} />}
            {activeTab === 'ads' && <AdminAds state={state} actorName={actorName} />}
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );
}

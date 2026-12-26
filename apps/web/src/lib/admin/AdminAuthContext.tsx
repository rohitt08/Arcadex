import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AdminPermissionCode } from '@arcadex/types';
import { getSupabaseClient, isLocalDevMockMode, isSupabaseConfigured } from '@/lib/supabase';
import { adminFetch, AdminApiError } from './apiClient';

export interface ActiveAdmin {
  id: string;
  email: string;
  displayName: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  permissions: AdminPermissionCode[];
}

interface AdminAuthContextValue {
  admin: ActiveAdmin | null;
  loading: boolean;
  error: string | null;
  supabaseReady: boolean;
  hasPermission: (perm: AdminPermissionCode) => boolean;
  refreshSession: () => Promise<void>;
  signIn: (email: string, password: string, rememberSession: boolean) => Promise<void>;
  signOut: (revokeAll?: boolean) => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

const REMEMBER_KEY = 'arcadex.admin.remember';

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<ActiveAdmin | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    if (import.meta.env.DEV && isLocalDevMockMode()) {
      setLoading(true);
      setError(null);
      const { clearMockAdminSession, getMockAdminSession } = await import('./localMockApi');
      try {
        const sess = getMockAdminSession();
        if (
          !sess ||
          (typeof window !== 'undefined' &&
            window.localStorage.getItem(REMEMBER_KEY) === 'false' &&
            !window.sessionStorage.getItem(REMEMBER_KEY))
        ) {
          clearMockAdminSession();
          setAdmin(null);
          return;
        }
        const res = await adminFetch<{ admin: ActiveAdmin }>('/api/admin/auth/session');
        setAdmin(res.admin);
      } catch (err) {
        clearMockAdminSession();
        setAdmin(null);
        if (err instanceof Error) setError(err.message);
      } finally {
        setLoading(false);
      }
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setAdmin(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setAdmin(null);
        setLoading(false);
        return;
      }

      // Enforce non-persistent session expiration when user unchecked "Remember session"
      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem(REMEMBER_KEY) === 'false' &&
        !window.sessionStorage.getItem(REMEMBER_KEY)
      ) {
        await supabase.auth.signOut();
        setAdmin(null);
        setLoading(false);
        return;
      }

      const res = await adminFetch<{ admin: ActiveAdmin }>('/api/admin/auth/session');
      setAdmin(res.admin);
    } catch (err) {
      setAdmin(null);
      if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
        setError(err.message);
        await supabase.auth.signOut().catch(() => undefined);
      } else if (err instanceof Error) {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();

    const onExpired = () => {
      setAdmin(null);
      setError('Your session expired or was revoked. Please sign in again.');
    };
    window.addEventListener('arcadex:admin-session-expired', onExpired);

    const supabase = getSupabaseClient();
    const { data: sub } = supabase
      ? supabase.auth.onAuthStateChange((event) => {
          if (event === 'SIGNED_OUT') {
            setAdmin(null);
          }
        })
      : { data: { subscription: { unsubscribe: () => undefined } } };

    return () => {
      window.removeEventListener('arcadex:admin-session-expired', onExpired);
      sub.subscription.unsubscribe();
    };
  }, [refreshSession]);

  const signIn = useCallback(
    async (email: string, password: string, rememberSession: boolean) => {
      if (import.meta.env.DEV && isLocalDevMockMode()) {
        const { signInMockAdmin } = await import('./localMockApi');
        signInMockAdmin(email, password);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(REMEMBER_KEY, rememberSession ? 'true' : 'false');
          window.sessionStorage.setItem(REMEMBER_KEY, 'active');
        }
        const res = await adminFetch<{ admin: ActiveAdmin }>('/api/admin/auth/session');
        setAdmin(res.admin);
        setError(null);
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        throw new Error('Supabase public environment variables are not configured.');
      }

      // Server-side rate limit check before attempting password auth
      await adminFetch('/api/admin/auth/login-check', {
        method: 'POST',
        body: { email },
        skipAuth: true,
      });

      const { data, error: authErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authErr || !data.session) {
        await adminFetch('/api/admin/auth/login-failed', {
          method: 'POST',
          body: { email, reason: authErr?.message ?? 'invalid_credentials' },
          skipAuth: true,
        }).catch(() => undefined);
        throw new Error(authErr?.message || 'Invalid email or password.');
      }

      if (typeof window !== 'undefined') {
        window.localStorage.setItem(REMEMBER_KEY, rememberSession ? 'true' : 'false');
        window.sessionStorage.setItem(REMEMBER_KEY, 'active');
      }

      // Verify user exists in admin_users & has active role
      try {
        const res = await adminFetch<{ admin: ActiveAdmin }>('/api/admin/auth/session');
        setAdmin(res.admin);
        setError(null);
        await adminFetch('/api/admin/auth/login-success', { method: 'POST' }).catch(() => undefined);
      } catch (err) {
        await supabase.auth.signOut().catch(() => undefined);
        setAdmin(null);
        throw err;
      }
    },
    [],
  );

  const signOut = useCallback(async (revokeAll = false) => {
    if (import.meta.env.DEV && isLocalDevMockMode()) {
      const { clearMockAdminSession } = await import('./localMockApi');
      await adminFetch('/api/admin/auth/logout', {
        method: 'POST',
        body: { revokeAll },
      }).catch(() => undefined);
      clearMockAdminSession();
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(REMEMBER_KEY);
        window.sessionStorage.removeItem(REMEMBER_KEY);
      }
      setAdmin(null);
      return;
    }

    const supabase = getSupabaseClient();
    await adminFetch('/api/admin/auth/logout', {
      method: 'POST',
      body: { revokeAll },
    }).catch(() => undefined);

    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(REMEMBER_KEY);
      window.sessionStorage.removeItem(REMEMBER_KEY);
    }

    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    setAdmin(null);
  }, []);

  const hasPermission = useCallback(
    (perm: AdminPermissionCode) => {
      if (!admin) return false;
      return admin.roleSlug === 'super_admin' || admin.permissions.includes(perm);
    },
    [admin],
  );

  const value = useMemo(
    () => ({
      admin,
      loading,
      error,
      supabaseReady: isSupabaseConfigured || isLocalDevMockMode(),
      hasPermission,
      refreshSession,
      signIn,
      signOut,
    }),
    [admin, loading, error, hasPermission, refreshSession, signIn, signOut],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}

import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Mail, Moon, ShieldAlert, Sun } from 'lucide-react';
import { getSupabaseClient, isLocalDevMockMode, isSupabaseConfigured } from '@/lib/supabase';
import { useAdminAuth } from '@/lib/admin/AdminAuthContext';
import { AdminButton } from '../AdminUi';
import BrandLogo from '@/components/BrandLogo';

export default function AdminLoginPage({
  theme,
  onToggleTheme,
}: {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}) {
  const { signIn, supabaseReady, error: sessionError } = useAdminAuth();
  const isMockMode = isLocalDevMockMode() && !isSupabaseConfigured;
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(sessionError);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (mode === 'forgot') {
        const supabase = getSupabaseClient();
        if (!supabase) throw new Error('Supabase Auth is not configured.');
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/admin`,
        });
        if (resetErr) throw resetErr;
        setNotice('If an administrator account exists for that email, a reset link has been sent.');
      } else {
        await signIn(email.trim(), password, remember);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center p-4">
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label="Toggle theme"
        className="fixed right-4 top-4 rounded-lg border p-2 cursor-pointer"
        style={{
          borderColor: 'var(--adm-border)',
          backgroundColor: 'var(--adm-surface)',
          color: 'var(--adm-text-muted)',
        }}
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="adm-card w-full max-w-md p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo compact />
            <div>
              <p className="text-sm font-bold tracking-tight">Arcadex Admin</p>
              <p className="text-[11px]" style={{ color: 'var(--adm-text-subtle)' }}>
                Restricted Control Plane
              </p>
            </div>
          </div>
          <span
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold"
            style={{ backgroundColor: 'var(--adm-accent-soft)', color: 'var(--adm-accent)' }}
          >
            <Lock className="h-3 w-3" /> Protected
          </span>
        </div>

        <h1 className="mt-6 text-lg font-bold">
          {mode === 'login' ? 'Sign in to Admin Console' : 'Reset Admin Password'}
        </h1>
        <p className="mt-1 text-xs" style={{ color: 'var(--adm-text-muted)' }}>
          {mode === 'login'
            ? 'Authorized administrators only. Public registration is disabled.'
            : 'Enter your administrator email to receive a recovery link.'}
        </p>

        {isMockMode && (
          <div
            className="mt-4 flex items-start gap-2 rounded-lg p-3 text-xs"
            style={{
              backgroundColor: 'var(--adm-accent-soft)',
              color: 'var(--adm-accent)',
            }}
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Local dev mock mode active (no Supabase configured). Sign in with your local test
              administrator account.
            </span>
          </div>
        )}

        {!supabaseReady && (
          <div
            className="mt-4 flex items-start gap-2 rounded-lg p-3 text-xs"
            style={{
              backgroundColor: 'var(--adm-warn-soft)',
              color: 'var(--adm-warn)',
            }}
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Configure <code>PUBLIC_SUPABASE_URL</code> and <code>PUBLIC_SUPABASE_ANON_KEY</code>{' '}
              to enable administrator sign-in.
            </span>
          </div>
        )}

        {error && (
          <div
            className="mt-4 rounded-lg p-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--adm-danger-soft)',
              color: 'var(--adm-danger)',
            }}
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            className="mt-4 rounded-lg p-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--adm-success-soft)',
              color: 'var(--adm-success)',
            }}
          >
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="adm-email" className="mb-1.5 block text-xs font-semibold">
              Administrator Email
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--adm-text-subtle)' }}
              />
              <input
                id="adm-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@yourdomain.com"
                className="adm-input w-full py-2 pl-9 pr-3 text-sm"
              />
            </div>
          </div>

          {mode === 'login' && (
            <>
              <div>
                <label htmlFor="adm-password" className="mb-1.5 block text-xs font-semibold">
                  Password
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: 'var(--adm-text-subtle)' }}
                  />
                  <input
                    id="adm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="adm-input w-full py-2 pl-9 pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                    style={{ color: 'var(--adm-text-subtle)' }}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="rounded"
                  />
                  <span style={{ color: 'var(--adm-text-muted)' }}>Remember session</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError(null);
                    setNotice(null);
                  }}
                  className="font-semibold hover:underline cursor-pointer"
                  style={{ color: 'var(--adm-accent)' }}
                >
                  Forgot password?
                </button>
              </div>
            </>
          )}

          <AdminButton
            type="submit"
            loading={loading}
            disabled={!supabaseReady}
            className="w-full"
          >
            {mode === 'login' ? 'Sign In' : 'Send Reset Link'}
          </AdminButton>

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="block w-full text-center text-xs font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--adm-text-muted)' }}
            >
              Back to Sign In
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

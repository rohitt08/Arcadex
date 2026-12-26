import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Mail, UserRound } from 'lucide-react';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { getSupabaseClient, isLocalDevMockMode } from '@/lib/supabase';
import BrandLogo from './BrandLogo';

interface AuthFormProps {
  mode: 'login' | 'signup' | 'forgot';
}

export default function AuthForm({ mode }: AuthFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const titles = {
    login: { heading: 'Welcome back', sub: 'Sign in to sync your favourites and scores.' },
    signup: { heading: 'Create player account', sub: 'Save progress, favourites, and achievements.' },
    forgot: { heading: 'Reset your password', sub: 'Enter your email to receive a recovery link.' },
  }[mode];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (import.meta.env.DEV && isLocalDevMockMode() && mode === 'login') {
      setLoading(true);
      try {
        const { signInMockPlayer } = await import('@/lib/admin/localMockApi');
        signInMockPlayer(email, password);
        window.location.href = '/profile';
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
      } finally {
        setLoading(false);
      }
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError('Account sign-in is coming soon. You can browse and play freely as a guest.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        window.location.href = '/profile';
      } else if (mode === 'signup') {
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName.trim() || email.split('@')[0] } },
        });
        if (err) throw err;
        setSuccess('Check your email inbox to confirm your new Arcadex account.');
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/login`,
        });
        if (err) throw err;
        setSuccess('If an account exists for that email, a password reset link has been sent.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="ax-card p-7 sm:p-9">
        <div className="flex justify-center">
          <BrandLogo />
        </div>
        <h1 className="font-display mt-6 text-center text-2xl font-bold text-[#F4F5FF]">
          {titles.heading}
        </h1>
        <p className="mt-1.5 text-center text-sm text-[#A8ACC8]">{titles.sub}</p>

        {error && (
          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-[#FF5E7E]/35 bg-[#FF5E7E]/15 p-3.5 text-xs font-medium text-[#FF9AB0]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-[#22D196]/35 bg-[#22D196]/15 p-3.5 text-xs font-medium text-[#5EF0BC]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="mb-1.5 block text-xs font-bold text-[#E1E3F5]">
                Display Name
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787CA0]" />
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="PlayerOne"
                  className="w-full rounded-2xl border border-[#2C3156] bg-[#1E213A] py-2.5 pl-10 pr-4 text-sm text-[#F4F5FF] placeholder:text-[#787CA0] focus:border-[#7856FF] focus:bg-[#232747] focus:outline-none focus:ring-2 focus:ring-[#7856FF]/25"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-xs font-bold text-[#E1E3F5]">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787CA0]" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-2xl border border-[#2C3156] bg-[#1E213A] py-2.5 pl-10 pr-4 text-sm text-[#F4F5FF] placeholder:text-[#787CA0] focus:border-[#7856FF] focus:bg-[#232747] focus:outline-none focus:ring-2 focus:ring-[#7856FF]/25"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-xs font-bold text-[#E1E3F5]">
                Password
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787CA0]" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-2xl border border-[#2C3156] bg-[#1E213A] py-2.5 pl-10 pr-4 text-sm text-[#F4F5FF] placeholder:text-[#787CA0] focus:border-[#7856FF] focus:bg-[#232747] focus:outline-none focus:ring-2 focus:ring-[#7856FF]/25"
                />
              </div>
            </div>
          )}

          <button type="submit" disabled={loading} className={`${BUTTON_VARIANTS.primary} w-full rounded-full py-3`}>
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-2 text-xs font-semibold text-[#A8ACC8]">
          {mode === 'login' && (
            <>
              <a href="/forgot-password" className="text-[#A991FF] hover:underline">
                Forgot your password?
              </a>
              <p>
                New here?{' '}
                <a href="/signup" className="text-[#A991FF] hover:underline">
                  Create an account
                </a>
              </p>
            </>
          )}
          {mode === 'signup' && (
            <p>
              Already have an account?{' '}
              <a href="/login" className="text-[#A991FF] hover:underline">
                Sign in
              </a>
            </p>
          )}
          {mode === 'forgot' && (
            <a href="/login" className="text-[#A991FF] hover:underline">
              Back to Sign In
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

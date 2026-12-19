import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Mail, UserRound } from 'lucide-react';
import { BUTTON_VARIANTS } from '@arcadex/ui';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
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

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError(
        'Supabase Auth is not connected yet. Set PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY in apps/web/.env to enable real authentication.',
      );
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
        <h1 className="font-display mt-6 text-center text-2xl font-bold text-[#20213A]">
          {titles.heading}
        </h1>
        <p className="mt-1.5 text-center text-sm text-[#585B7A]">{titles.sub}</p>

        {!isSupabaseConfigured && (
          <div className="mt-5 rounded-2xl border border-[#F3E2A2] bg-[#FFF8DF] p-3.5 text-xs leading-relaxed text-[#6B5003]">
            <strong>Auth Integration Ready:</strong> No Supabase credentials are configured in this
            environment yet. Guests can still browse freely via{' '}
            <a href="/profile" className="font-bold underline">
              /profile
            </a>
            .
          </div>
        )}

        {error && (
          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-[#F7B8C5] bg-[#FEECEF] p-3.5 text-xs font-medium text-[#A1233D]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-[#B0EBDA] bg-[#E5F9F2] p-3.5 text-xs font-medium text-[#0E7452]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="mb-1.5 block text-xs font-bold text-[#20213A]">
                Display Name
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8386A3]" />
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="PlayerOne"
                  className="w-full rounded-2xl border border-[#E5E1F7] bg-[#F8F7FF] py-2.5 pl-10 pr-4 text-sm text-[#20213A] focus:border-[#7856FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7856FF]/20"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-xs font-bold text-[#20213A]">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8386A3]" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-2xl border border-[#E5E1F7] bg-[#F8F7FF] py-2.5 pl-10 pr-4 text-sm text-[#20213A] focus:border-[#7856FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7856FF]/20"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-xs font-bold text-[#20213A]">
                Password
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8386A3]" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-2xl border border-[#E5E1F7] bg-[#F8F7FF] py-2.5 pl-10 pr-4 text-sm text-[#20213A] focus:border-[#7856FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7856FF]/20"
                />
              </div>
            </div>
          )}

          <button type="submit" disabled={loading} className={`${BUTTON_VARIANTS.primary} w-full py-3`}>
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-2 text-xs font-semibold text-[#585B7A]">
          {mode === 'login' && (
            <>
              <a href="/forgot-password" className="text-[#7856FF] hover:underline">
                Forgot your password?
              </a>
              <p>
                New here?{' '}
                <a href="/signup" className="text-[#7856FF] hover:underline">
                  Create an account
                </a>
              </p>
            </>
          )}
          {mode === 'signup' && (
            <p>
              Already have an account?{' '}
              <a href="/login" className="text-[#7856FF] hover:underline">
                Sign in
              </a>
            </p>
          )}
          {mode === 'forgot' && (
            <a href="/login" className="text-[#7856FF] hover:underline">
              Back to Sign In
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

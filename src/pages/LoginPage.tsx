import { FormEvent, useState } from 'react';
import { KeyRound, LogIn, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppPageId } from '../types';
import { isValidEmail } from '../utils/validators';

interface LoginPageProps {
  onNavigate: (page: AppPageId) => void;
}

export function LoginPage({ onNavigate }: LoginPageProps) {
  const { signInWithGoogle, loginWithEmail, sendResetEmail, authError, clearAuthError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localMsg, setLocalMsg] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleGoogleLogin() {
    clearAuthError();
    setLocalError(null);
    setLocalMsg(null);
    setBusy(true);
    try {
      const profile = await signInWithGoogle();
      if (profile) {
        onNavigate(profile.role === 'admin' ? 'admin-dashboard' : 'user-dashboard');
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    clearAuthError();
    setLocalError(null);
    setLocalMsg(null);

    if (!isValidEmail(email)) {
      setLocalError('Please enter a valid email address.');
      return;
    }

    if (forgotMode) {
      setBusy(true);
      try {
        await sendResetEmail(email);
        setLocalMsg('Password reset link sent! Check your email inbox.');
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Could not send reset email.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      const profile = await loginWithEmail(email, password);
      if (profile) {
        onNavigate(profile.role === 'admin' ? 'admin-dashboard' : 'user-dashboard');
      } else {
        onNavigate('user-dashboard');
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  }

  const displayError = localError || authError;

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B132B] text-emerald-400">
            <LogIn className="h-4 w-4" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              {forgotMode ? 'Reset Password' : 'Sign In to SmartPark AI'}
            </h1>
            <p className="text-xs text-slate-500">
              Access your vehicles, bookings, and live telemetry
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleLogin}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
            G
          </span>
          Continue with Google (Instant Verified Sign-In)
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>OR EMAIL &amp; PASSWORD</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {displayError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {displayError}
          </div>
        )}

        {localMsg && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            {localMsg}
          </div>
        )}

        <form onSubmit={handleEmailSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Email Address</label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="name@university.edu"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {!forgotMode && (
            <div>
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <div className="relative mt-1">
                <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setForgotMode((v) => !v);
                setLocalError(null);
                setLocalMsg(null);
              }}
              className="font-semibold text-emerald-700 hover:underline"
            >
              {forgotMode ? 'Back to Sign In' : 'Forgot password?'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="font-semibold text-slate-600 hover:text-slate-900"
            >
              Create Account
            </button>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#0B132B] py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {busy
              ? 'Please wait...'
              : forgotMode
              ? 'Send Reset Email'
              : 'Sign In with Email'}
          </button>
        </form>
      </div>
    </div>
  );
}

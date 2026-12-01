import { FormEvent, useState } from 'react';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppPageId } from '../types';
import { isValidEmail, isValidPassword } from '../utils/validators';

interface RegisterPageProps {
  onNavigate: (page: AppPageId) => void;
}

export function RegisterPage({ onNavigate }: RegisterPageProps) {
  const { signInWithGoogle, registerWithEmail, authError, clearAuthError } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [registeredMsg, setRegisteredMsg] = useState<string | null>(null);

  async function handleGoogleRegister() {
    clearAuthError();
    setLocalError(null);
    setBusy(true);
    try {
      const profile = await signInWithGoogle();
      if (profile) {
        onNavigate(profile.role === 'admin' ? 'admin-dashboard' : 'user-dashboard');
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Google sign-up failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    clearAuthError();
    setLocalError(null);
    setRegisteredMsg(null);

    if (fullName.trim().length < 2) {
      setLocalError('Full name must be at least 2 characters.');
      return;
    }
    if (!isValidEmail(email)) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (phone.trim().length < 3) {
      setLocalError('Please enter a valid phone number.');
      return;
    }
    if (!isValidPassword(password)) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await registerWithEmail({ fullName, email, phone, password });
      setRegisteredMsg(
        'Account created! A verification email was sent to your inbox. Verify your email or open your dashboard.'
      );
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  }

  const displayError = localError || authError;

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <UserPlus className="h-4 w-4" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Create Driver Account
            </h1>
            <p className="text-xs text-slate-500">
              Register vehicles and reserve parking slots in seconds
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleRegister}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
            G
          </span>
          Sign Up Instantly with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>OR REGISTER WITH EMAIL</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {displayError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {displayError}
          </div>
        )}

        {registeredMsg && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p>{registeredMsg}</p>
                <button
                  type="button"
                  onClick={() => onNavigate('user-dashboard')}
                  className="mt-2 font-bold text-emerald-900 underline"
                >
                  Continue to Dashboard
                </button>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              placeholder="Sara Khan"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="sara@university.edu"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              placeholder="+1 555 204 8910"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Min 6 chars"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Confirm</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder="Re-enter"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-emerald-600 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500">
          Already registered?{' '}
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="font-semibold text-emerald-700 hover:underline"
          >
            Sign In
          </button>
        </p>
      </div>
    </div>
  );
}

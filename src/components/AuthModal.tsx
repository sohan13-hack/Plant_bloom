import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
  RefreshCw,
  Sprout,
  X,
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';

type AuthTab = 'login' | 'signup' | 'reset';

interface AuthModalProps {
  open: boolean;
  initialTab?: AuthTab;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialTab = 'login',
  onClose,
  onSuccess,
}) => {
  const {
    firebaseUser,
    authBusy,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshAuthUser,
  } = useFirebase();

  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setError(null);
      setInfo(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const needsVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (tab === 'login') {
      const res = await signInWithEmail(email, password);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.user) {
        if (!res.user.emailVerified) {
          setInfo('Signed in! Please verify your email address to enable cloud sync.');
        } else {
          onSuccess?.(`Welcome back, ${res.user.displayName || 'friend'}!`);
          onClose();
        }
      }
      return;
    }

    if (tab === 'signup') {
      if (password.length < 8) {
        setError('Please use a password with at least 8 characters.');
        return;
      }
      const res = await signUpWithEmail(name, email, password);
      if (res.error) {
        setError(res.error);
        return;
      }
      setInfo(
        'Account created! We sent a verification link to your email. Click the link, then tap "I\'ve Verified — Refresh".',
      );
      setPassword('');
      onSuccess?.('Account created! Please verify your email.');
      return;
    }

    // reset tab
    const res = await sendPasswordReset(email);
    if (!res.ok) {
      setError(res.error || 'Could not send reset email.');
      return;
    }
    setInfo('Password reset link sent! Check your inbox (and spam folder).');
  };

  const handleGoogle = async () => {
    setError(null);
    setInfo(null);
    const u = await signInWithGoogle();
    if (u) {
      onSuccess?.(`Welcome, ${u.displayName || 'Plant Lover'}!`);
      onClose();
    }
  };

  const handleResend = async () => {
    setError(null);
    setInfo(null);
    const res = await resendVerificationEmail();
    if (res.ok) setInfo('Verification email sent again! Please check your inbox.');
    else setError(res.error || 'Could not resend verification email.');
  };

  const handleCheckVerified = async () => {
    setError(null);
    const updated = await refreshAuthUser();
    if (updated?.emailVerified) {
      onSuccess?.('Email verified! Cloud sync is now active.');
      onClose();
    } else {
      setError('Still showing unverified. Open the link from your email, then try again.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--pb-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-lime-neon/25 border border-lime-neon/50 flex items-center justify-center text-forest-900 dark:text-lime-neon">
              <Sprout className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="pb-font-display text-lg font-extrabold leading-tight">
                {needsVerification
                  ? 'Verify Your Email'
                  : tab === 'login'
                    ? 'Sign in to Planet Bloom'
                    : tab === 'signup'
                      ? 'Create Your Account'
                      : 'Reset Password'}
              </h2>
              <p className="text-[11px] text-[var(--pb-ink-muted)]">
                Sync cart, wishlist, addresses, orders & My Garden
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-2 rounded-xl hover:bg-[var(--pb-surface-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {needsVerification ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-600 dark:text-amber-300">
                <MailCheck className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-sm text-[var(--pb-ink-muted)] leading-relaxed">
                We sent a verification link to{' '}
                <strong className="text-[var(--pb-ink)]">{firebaseUser?.email}</strong>.
                Verify it to unlock cloud sync and place verified orders.
              </p>

              {error && (
                <p role="alert" className="text-xs rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-200 px-3 py-2">
                  {error}
                </p>
              )}
              {info && (
                <p className="text-xs rounded-xl bg-lime-neon/20 border border-lime-neon/40 text-[var(--pb-ink)] px-3 py-2">
                  {info}
                </p>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleCheckVerified}
                  className="w-full py-3 rounded-xl bg-lime-neon text-forest-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 hover:brightness-95 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  I&apos;ve Verified — Refresh
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleResend}
                  className="w-full py-2.5 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] text-xs font-bold hover:border-lime-neon cursor-pointer disabled:opacity-60"
                >
                  Resend Verification Email
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--pb-surface-muted)]">
                {([
                  ['login', 'Sign In'],
                  ['signup', 'Sign Up'],
                  ['reset', 'Reset'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setTab(key);
                      setError(null);
                      setInfo(null);
                    }}
                    className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      tab === key
                        ? 'bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] shadow-sm'
                        : 'text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogle}
                className="w-full py-2.5 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] text-[var(--pb-ink)] font-bold text-sm hover:border-lime-neon transition-colors cursor-pointer disabled:opacity-60"
              >
                {authBusy ? 'Please wait…' : 'Continue with Google'}
              </button>

              <div className="flex items-center gap-3 text-[11px] text-[var(--pb-ink-muted)]">
                <span className="flex-1 h-px bg-[var(--pb-border)]" />
                <span>or with email</span>
                <span className="flex-1 h-px bg-[var(--pb-border)]" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                {tab === 'signup' && (
                  <div>
                    <label htmlFor="auth-name" className="block text-[11px] font-bold mb-1">
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      maxLength={80}
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-lime-neon"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-[11px] font-bold mb-1">
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    maxLength={120}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-lime-neon"
                  />
                </div>

                {tab !== 'reset' && (
                  <div>
                    <label htmlFor="auth-password" className="block text-[11px] font-bold mb-1">
                      Password {tab === 'signup' && <span className="font-normal text-[var(--pb-ink-muted)]">(min. 8 characters)</span>}
                    </label>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={tab === 'signup' ? 8 : 6}
                        autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={tab === 'signup' ? 'Create a strong password' : 'Enter your password'}
                        className="w-full rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-lime-neon"
                      />
                      <button
                        type="button"
                        aria-label={showPass ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer"
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <p role="alert" className="text-xs rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-200 px-3 py-2">
                    {error}
                  </p>
                )}

                {info && (
                  <p className="text-xs rounded-xl bg-lime-neon/20 border border-lime-neon/40 text-[var(--pb-ink)] px-3 py-2 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-forest-700 dark:text-lime-neon" />
                    <span>{info}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3 rounded-xl bg-lime-neon text-forest-950 font-extrabold text-sm hover:brightness-95 transition-all cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  {tab === 'reset' && <KeyRound className="w-4 h-4" aria-hidden="true" />}
                  {authBusy
                    ? 'Working…'
                    : tab === 'login'
                      ? 'Sign In'
                      : tab === 'signup'
                        ? 'Create Account & Send Verification'
                        : 'Send Reset Link'}
                </button>
              </form>

              {tab === 'login' && (
                <p className="text-center text-xs text-[var(--pb-ink-muted)]">
                  Forgot password?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setTab('reset');
                      setError(null);
                      setInfo(null);
                    }}
                    className="font-bold text-[var(--pb-ink)] underline hover:text-forest-700 dark:hover:text-lime-neon cursor-pointer"
                  >
                    Reset it here
                  </button>
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

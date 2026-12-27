import React, { useEffect, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
  RefreshCw,
  Smartphone,
  Sprout,
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { GoogleSignInButton } from './GoogleSignInButton';

export type AuthTab = 'login' | 'signup' | 'phone' | 'reset';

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
    sendPhoneOtp,
    verifyPhoneOtp,
    sendPasswordReset,
    resendVerificationEmail,
    refreshAuthUser,
  } = useFirebase();

  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setError(null);
      setInfo(null);
      setOtpSent(false);
      setOtpCode('');
    }
  }, [open, initialTab]);

  const needsVerification = Boolean(
    firebaseUser && firebaseUser.email && !firebaseUser.emailVerified,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (tab === 'phone') {
      if (!otpSent) {
        const res = await sendPhoneOtp(phoneDigits, 'pb-phone-recaptcha');
        if (!res.ok) {
          setError(res.error || 'Could not send OTP right now.');
          return;
        }
        setOtpSent(true);
        setInfo(`6-digit OTP sent to +91 ${phoneDigits.replace(/\D/g, '').slice(-10)}.`);
        return;
      }
      const res = await verifyPhoneOtp(otpCode);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.user) {
        onSuccess?.('Signed in with mobile OTP!');
        onClose();
      }
      return;
    }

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

  const modalTitle = needsVerification
    ? 'Verify Your Email'
    : tab === 'login'
      ? 'Sign in to Planet Bloom'
      : tab === 'signup'
        ? 'Create Your Account'
        : tab === 'phone'
          ? 'Sign in with Mobile OTP'
          : 'Reset Password';

  return (
    <Dialog
      isOpen={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      purpose="form"
      width="min(460px, calc(100vw - 20px))"
      maxHeight="90dvh"
      padding={0}
      aria-label={modalTitle}
    >
      <DialogHeader
        title={modalTitle}
        subtitle="Sync cart, wishlist, addresses, orders & My Garden"
        startContent={
          <div className="w-9 h-9 rounded-xl bg-[var(--color-background-green)] border border-[var(--color-border-green)] flex items-center justify-center text-[var(--color-text-green)]">
            <Sprout className="w-5 h-5" aria-hidden="true" />
          </div>
        }
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        hasDivider
      />

      <div className="p-5 sm:p-6 space-y-4 overflow-y-auto max-h-[75dvh]">
        {needsVerification ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--color-background-yellow)] border border-[var(--color-border-yellow)] flex items-center justify-center text-[var(--color-text-warning)]">
              <MailCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-sm text-[var(--pb-ink-muted)] leading-relaxed">
              We sent a verification link to{' '}
              <strong className="text-[var(--pb-ink)]">{firebaseUser?.email}</strong>.
              Verify it to unlock cloud sync and place verified orders.
            </p>

            {error && (
              <div role="alert" className="text-left">
                <Banner status="error" title={error} />
              </div>
            )}
            {info && (
              <div role="status" className="text-left">
                <Banner status="success" title={info} />
              </div>
            )}

            <div className="space-y-2.5">
              <Button
                variant="primary"
                size="lg"
                width="100%"
                isLoading={authBusy}
                icon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
                label="I've Verified — Refresh"
                onClick={handleCheckVerified}
              />
              <Button
                variant="secondary"
                size="md"
                width="100%"
                isDisabled={authBusy}
                label="Resend Verification Email"
                onClick={handleResend}
              />
            </div>
          </div>
        ) : (
          <>
            <TabList
              value={tab}
              onChange={(val) => {
                setTab(val as AuthTab);
                setError(null);
                setInfo(null);
                setOtpSent(false);
              }}
              layout="fill"
              hasDivider
            >
              <Tab value="login" label="Sign In" />
              <Tab value="signup" label="Sign Up" />
              <Tab value="phone" label="OTP" />
              <Tab value="reset" label="Reset" />
            </TabList>

            <GoogleSignInButton
              fullWidth
              isLoading={authBusy}
              label={authBusy ? 'Please wait…' : 'Continue with Google'}
              onClick={handleGoogle}
            />

            <Divider label={tab === 'phone' ? 'or verify via +91 SMS' : 'or with email'} />

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {tab === 'phone' ? (
                <>
                  <TextInput
                    label="Indian mobile number (+91)"
                    type="tel"
                    inputMode="numeric"
                    isRequired
                    value={phoneDigits}
                    onChange={(val) => setPhoneDigits(val.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit mobile number"
                  />
                  {otpSent && (
                    <TextInput
                      label="6-digit OTP"
                      type="text"
                      inputMode="numeric"
                      isRequired
                      value={otpCode}
                      onChange={(val) => setOtpCode(val.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter OTP"
                    />
                  )}
                  <div id="pb-phone-recaptcha" />
                </>
              ) : (
                <>
                  {tab === 'signup' && (
                    <TextInput
                      label="Full name"
                      type="text"
                      isRequired
                      autoComplete="name"
                      value={name}
                      onChange={(val) => setName(val)}
                      placeholder="Your name"
                    />
                  )}

                  <TextInput
                    label="Email address"
                    type="email"
                    isRequired
                    autoComplete="email"
                    value={email}
                    onChange={(val) => setEmail(val)}
                    placeholder="you@example.com"
                  />

                  {tab !== 'reset' && (
                    <div className="space-y-1">
                      <label htmlFor="auth-password" className="block text-xs font-medium text-[var(--pb-ink)]">
                        Password{' '}
                        {tab === 'signup' && (
                          <span className="font-normal text-[var(--pb-ink-muted)]">(min. 8 characters)</span>
                        )}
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
                          className="w-full min-h-[40px] rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] px-3.5 pr-11 py-2 text-sm text-[var(--pb-ink)]"
                        />
                        <button
                          type="button"
                          aria-label={showPass ? 'Hide password' : 'Show password'}
                          aria-pressed={showPass}
                          onClick={() => setShowPass((v) => !v)}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--pb-ink-muted)] hover:text-[var(--pb-ink)] cursor-pointer"
                        >
                          {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {error && (
                <div role="alert">
                  <Banner status="error" title={error} />
                </div>
              )}

              {info && (
                <div role="status">
                  <Banner status="success" title={info} />
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                width="100%"
                isLoading={authBusy}
                icon={
                  tab === 'reset' ? (
                    <KeyRound className="w-4 h-4" aria-hidden="true" />
                  ) : tab === 'phone' ? (
                    <Smartphone className="w-4 h-4" aria-hidden="true" />
                  ) : undefined
                }
                label={
                  authBusy
                    ? 'Working…'
                    : tab === 'phone'
                      ? otpSent
                        ? 'Verify OTP & Sign In'
                        : 'Send 6-Digit OTP'
                      : tab === 'login'
                        ? 'Sign In'
                        : tab === 'signup'
                          ? 'Create Account & Send Verification'
                          : 'Send Reset Link'
                }
              />

              {tab === 'phone' && otpSent && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  width="100%"
                  label="Change phone number / Resend OTP"
                  onClick={() => {
                    setOtpSent(false);
                    setOtpCode('');
                    setInfo(null);
                  }}
                />
              )}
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
                  className="font-bold text-[var(--pb-ink)] underline hover:opacity-80 cursor-pointer"
                >
                  Reset it here
                </button>
              </p>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
};

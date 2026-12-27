import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ConfirmationResult,
  EmailAuthProvider,
  GoogleAuthProvider,
  RecaptchaVerifier,
  User,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, testConnection } from '../firebase';

// In-memory cache only for Google Workspace OAuth access token (never persisted to storage)
let cachedGmailAccessToken: string | null = null;
let cachedPhoneConfirmation: ConfirmationResult | null = null;
let cachedRecaptcha: RecaptchaVerifier | null = null;

export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > 500) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

function mapFirebaseAuthError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters (8+ recommended).';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/invalid-phone-number':
      return 'Enter a valid 10-digit Indian mobile number.';
    case 'auth/invalid-verification-code':
      return 'Invalid 6-digit OTP code. Please check and try again.';
    case 'auth/code-expired':
      return 'OTP expired. Request a new code and try again.';
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
      return 'Phone OTP verification is not active on this domain yet. Use Google or Email Sign In.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not enabled yet in Firebase Console (Authentication → Sign-in method).';
    case 'auth/requires-recent-login':
      return 'For security, please re-enter your password (or re-verify with Google) and try again.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '';
    default:
      return fallback;
  }
}

interface FirebaseContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  authBusy: boolean;
  authError: string | null;
  isEmailPasswordUser: boolean;
  isGoogleUser: boolean;
  gmailAccessToken: string | null;
  signInWithGoogle: () => Promise<User | null>;
  connectGmailWithGoogle: () => Promise<{ user: User; accessToken: string } | null>;
  clearGmailToken: () => void;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<{ user: User | null; error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ user: User | null; error?: string }>;
  sendPhoneOtp: (phoneTenDigits: string, recaptchaContainerId: string) => Promise<{ ok: boolean; error?: string }>;
  verifyPhoneOtp: (code: string) => Promise<{ user: User | null; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  resendVerificationEmail: () => Promise<{ ok: boolean; error?: string }>;
  refreshAuthUser: () => Promise<User | null>;
  updateUserDisplayProfile: (displayName: string, photoUrl: string) => Promise<{ ok: boolean; error?: string }>;
  changeUserPassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  reauthenticateCurrentUser: (currentPassword?: string) => Promise<{ ok: boolean; error?: string }>;
  deleteCurrentAccount: () => Promise<{ ok: boolean; error?: string }>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [gmailAccessToken, setGmailAccessToken] = useState<string | null>(() => cachedGmailAccessToken);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user) {
        cachedGmailAccessToken = null;
        setGmailAccessToken(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const providerIds = firebaseUser?.providerData.map((p) => p.providerId) ?? [];
  const isEmailPasswordUser = providerIds.includes('password');
  const isGoogleUser = providerIds.includes('google.com');

  const clearGmailToken = useCallback(() => {
    cachedGmailAccessToken = null;
    setGmailAccessToken(null);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedGmailAccessToken = credential.accessToken;
        setGmailAccessToken(credential.accessToken);
      }
      return result.user;
    } catch (err) {
      const friendly = mapFirebaseAuthError(err, 'Google sign-in failed. Please allow popups and try again.');
      if (friendly) setAuthError(friendly);
      return null;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const connectGmailWithGoogle = useCallback(async (): Promise<{ user: User; accessToken: string } | null> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        setAuthError('Could not retrieve Gmail access permission from Google. Please try again.');
        return null;
      }
      cachedGmailAccessToken = credential.accessToken;
      setGmailAccessToken(credential.accessToken);
      setFirebaseUser(result.user);
      return { user: result.user, accessToken: credential.accessToken };
    } catch (err) {
      const friendly = mapFirebaseAuthError(
        err,
        'Google sign-in was cancelled or blocked. Please allow popups and try again.',
      );
      if (friendly) setAuthError(friendly);
      return null;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const authFetch = useCallback(async (input: string, init: RequestInit = {}): Promise<Response> => {
    await auth.authStateReady();
    const current = auth.currentUser;
    if (!current) {
      throw new Error('Please sign in first to access saved cloud records.');
    }
    const idToken = await current.getIdToken();
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${idToken}`);
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(input, { ...init, headers });
  }, []);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<{ user: User | null; error?: string }> => {
      setAuthBusy(true);
      setAuthError(null);
      try {
        const cleanName = name.trim().slice(0, 80);
        const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (cleanName) {
          await updateProfile(result.user, { displayName: cleanName });
        }
        try {
          await sendEmailVerification(result.user);
        } catch {
          // Account created even if verification email delivery hits a rate limit
        }
        await result.user.reload();
        setFirebaseUser(auth.currentUser);
        return { user: auth.currentUser ?? result.user };
      } catch (err) {
        const error = mapFirebaseAuthError(err, 'Could not create your account right now.');
        setAuthError(error || null);
        return { user: null, error: error || 'Sign-up cancelled.' };
      } finally {
        setAuthBusy(false);
      }
    },
    [],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<{ user: User | null; error?: string }> => {
      setAuthBusy(true);
      setAuthError(null);
      try {
        const result = await signInWithEmailAndPassword(auth, email.trim(), password);
        return { user: result.user };
      } catch (err) {
        const error = mapFirebaseAuthError(err, 'Could not sign in right now.');
        setAuthError(error || null);
        return { user: null, error: error || 'Sign-in cancelled.' };
      } finally {
        setAuthBusy(false);
      }
    },
    [],
  );

  const sendPhoneOtp = useCallback(
    async (phoneTenDigits: string, recaptchaContainerId: string): Promise<{ ok: boolean; error?: string }> => {
      const cleaned = phoneTenDigits.replace(/\D/g, '').slice(-10);
      if (!/^[6-9]\d{9}$/.test(cleaned)) {
        return { ok: false, error: 'Enter a valid 10-digit Indian mobile number starting with 6–9.' };
      }
      setAuthBusy(true);
      setAuthError(null);
      try {
        if (cachedRecaptcha) {
          try {
            cachedRecaptcha.clear();
          } catch {
            // ignore
          }
          cachedRecaptcha = null;
        }
        const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, { size: 'invisible' });
        cachedRecaptcha = verifier;
        cachedPhoneConfirmation = await signInWithPhoneNumber(auth, `+91${cleaned}`, verifier);
        return { ok: true };
      } catch (err) {
        const error = mapFirebaseAuthError(
          err,
          'Could not send OTP right now. Ensure Phone Sign-In is enabled in Firebase Authentication.',
        );
        return { ok: false, error };
      } finally {
        setAuthBusy(false);
      }
    },
    [],
  );

  const verifyPhoneOtp = useCallback(
    async (code: string): Promise<{ user: User | null; error?: string }> => {
      const digits = code.replace(/\D/g, '');
      if (digits.length !== 6) {
        return { user: null, error: 'Enter the 6-digit OTP code.' };
      }
      if (!cachedPhoneConfirmation) {
        return { user: null, error: 'Request an OTP code first.' };
      }
      setAuthBusy(true);
      setAuthError(null);
      try {
        const result = await cachedPhoneConfirmation.confirm(digits);
        cachedPhoneConfirmation = null;
        setFirebaseUser(result.user);
        return { user: result.user };
      } catch (err) {
        const error = mapFirebaseAuthError(err, 'Invalid OTP code. Please try again.');
        return { user: null, error };
      } finally {
        setAuthBusy(false);
      }
    },
    [],
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<{ ok: boolean; error?: string }> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { ok: true };
    } catch (err) {
      const error = mapFirebaseAuthError(err, 'Could not send reset email right now.');
      return { ok: false, error };
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const resendVerificationEmail = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!auth.currentUser) return { ok: false, error: 'You are not signed in.' };
    setAuthBusy(true);
    try {
      await sendEmailVerification(auth.currentUser);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapFirebaseAuthError(err, 'Could not resend verification email right now.') };
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const refreshAuthUser = useCallback(async (): Promise<User | null> => {
    if (!auth.currentUser) return null;
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      setFirebaseUser(auth.currentUser ? Object.assign(Object.create(Object.getPrototypeOf(auth.currentUser)), auth.currentUser) : null);
      return auth.currentUser;
    } catch {
      return auth.currentUser;
    }
  }, []);

  const updateUserDisplayProfile = useCallback(
    async (displayName: string, photoUrl: string): Promise<{ ok: boolean; error?: string }> => {
      if (!auth.currentUser) return { ok: false, error: 'Not signed in.' };
      const cleanName = displayName.trim().slice(0, 80);
      const cleanPhoto = photoUrl.trim();
      if (!cleanName) return { ok: false, error: 'Display name cannot be empty.' };
      if (!isValidHttpsUrl(cleanPhoto)) {
        return { ok: false, error: 'Photo URL must start with https:// (or leave blank).' };
      }
      setAuthBusy(true);
      try {
        await updateProfile(auth.currentUser, {
          displayName: cleanName,
          photoURL: cleanPhoto || null,
        });
        await auth.currentUser.reload();
        setFirebaseUser(auth.currentUser ? Object.assign(Object.create(Object.getPrototypeOf(auth.currentUser)), auth.currentUser) : null);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: mapFirebaseAuthError(err, 'Could not update profile.') };
      } finally {
        setAuthBusy(false);
      }
    },
    [],
  );

  const changeUserPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<{ ok: boolean; error?: string }> => {
      const user = auth.currentUser;
      if (!user || !user.email) return { ok: false, error: 'Not signed in with an email account.' };
      if (newPassword.length < 8) return { ok: false, error: 'New password must be at least 8 characters.' };
      setAuthBusy(true);
      try {
        const cred = EmailAuthProvider.credential(user.email, currentPassword);
        await reauthenticateWithCredential(user, cred);
        await updatePassword(user, newPassword);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: mapFirebaseAuthError(err, 'Could not update password. Check your current password.') };
      } finally {
        setAuthBusy(false);
      }
    },
    [],
  );

  const reauthenticateCurrentUser = useCallback(
    async (currentPassword?: string): Promise<{ ok: boolean; error?: string }> => {
      const user = auth.currentUser;
      if (!user) return { ok: false, error: 'Not signed in.' };
      setAuthBusy(true);
      try {
        const hasPassword = user.providerData.some((p) => p.providerId === 'password');
        if (hasPassword && user.email) {
          if (!currentPassword) return { ok: false, error: 'Please enter your current password to confirm.' };
          const cred = EmailAuthProvider.credential(user.email, currentPassword);
          await reauthenticateWithCredential(user, cred);
        } else {
          await reauthenticateWithPopup(user, googleProvider);
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: mapFirebaseAuthError(err, 'Re-authentication failed. Please try again.') };
      } finally {
        setAuthBusy(false);
      }
    },
    [],
  );

  const deleteCurrentAccount = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const user = auth.currentUser;
    if (!user) return { ok: false, error: 'Not signed in.' };
    setAuthBusy(true);
    try {
      await deleteUser(user);
      cachedGmailAccessToken = null;
      setGmailAccessToken(null);
      setFirebaseUser(null);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapFirebaseAuthError(err, 'Could not delete account right now.') };
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async (): Promise<void> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
      cachedGmailAccessToken = null;
      setGmailAccessToken(null);
    } catch {
      setAuthError('Could not sign out right now.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <FirebaseContext.Provider
      value={{
        authReady,
        firebaseUser,
        authBusy,
        authError,
        isEmailPasswordUser,
        isGoogleUser,
        gmailAccessToken,
        signInWithGoogle,
        connectGmailWithGoogle,
        clearGmailToken,
        authFetch,
        signUpWithEmail,
        signInWithEmail,
        sendPhoneOtp,
        verifyPhoneOtp,
        sendPasswordReset,
        resendVerificationEmail,
        refreshAuthUser,
        updateUserDisplayProfile,
        changeUserPassword,
        reauthenticateCurrentUser,
        deleteCurrentAccount,
        signOutUser,
        clearAuthError,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}

import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, BOOTSTRAP_ADMIN_EMAIL, db } from '../firebase/firebase';
import {
  changeUserPassword,
  formatAuthError,
  loginUserWithEmail,
  loginWithGooglePopup,
  logoutCurrentUser,
  registerUserWithEmail,
  reloadCurrentUser,
  sendPasswordReset,
  sendVerificationEmailToCurrent,
} from '../services/authService';
import { ensureUserProfile } from '../services/userService';
import { AppUser } from '../types';
import { parseFirestoreErrorMessage } from '../utils/formatters';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  appUser: AppUser | null;
  authReady: boolean;
  emailVerified: boolean;
  isAdmin: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<AppUser | null>;
  loginWithEmail: (email: string, password: string) => Promise<AppUser | null>;
  registerWithEmail: (params: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<{ verificationSent: boolean }>;
  sendResetEmail: (email: string) => Promise<void>;
  updateUserPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = undefined;
      }

      setFirebaseUser(user);

      if (!user) {
        setAppUser(null);
        setAuthReady(true);
        return;
      }

      if (user.emailVerified) {
        try {
          const profile = await ensureUserProfile(user);
          setAppUser(profile);
          unsubscribeProfile = onSnapshot(
            doc(db, 'users', user.uid),
            (snap) => {
              if (snap.exists()) {
                setAppUser({ id: snap.id, ...(snap.data() as Omit<AppUser, 'id'>) });
              }
            },
            () => {
              // Keep existing profile snapshot if listener transiently errors
            }
          );
        } catch (err) {
          console.error('Failed to ensure user profile:', err);
          setAuthError(parseFirestoreErrorMessage(err));
          setAppUser({
            id: user.uid,
            uid: user.uid,
            fullName: user.displayName || user.email?.split('@')[0] || 'Driver',
            email: user.email || '',
            phone: 'Not provided',
            role:
              user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
                ? 'admin'
                : 'user',
            status: 'active',
          });
        }
      } else {
        setAppUser({
          id: user.uid,
          uid: user.uid,
          fullName: user.displayName || user.email?.split('@')[0] || 'Driver',
          email: user.email || '',
          phone: 'Pending Verification',
          role: 'user',
          status: 'active',
        });
      }

      setAuthReady(true);
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const user = await loginWithGooglePopup();
      const profile = await ensureUserProfile(user);
      setAppUser(profile);
      return profile;
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      const user = await loginUserWithEmail(email, password);
      if (user.emailVerified) {
        const profile = await ensureUserProfile(user);
        setAppUser(profile);
        return profile;
      }
      return null;
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const registerWithEmail = useCallback(
    async (params: { fullName: string; email: string; phone: string; password: string }) => {
      setAuthError(null);
      try {
        const user = await registerUserWithEmail({
          fullName: params.fullName,
          email: params.email,
          password: params.password,
        });
        try {
          sessionStorage.setItem(`smartpark_pending_phone_${user.uid}`, params.phone.trim());
        } catch {
          // ignore storage errors
        }
        setAppUser({
          id: user.uid,
          uid: user.uid,
          fullName: params.fullName.trim(),
          email: params.email.trim(),
          phone: params.phone.trim(),
          role: 'user',
          status: 'active',
        });
        return { verificationSent: true };
      } catch (err) {
        const msg = formatAuthError(err);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    []
  );

  const sendResetEmail = useCallback(async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordReset(email);
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const updateUserPassword = useCallback(async (currentPassword: string, newPassword: string) => {
    setAuthError(null);
    await changeUserPassword(currentPassword, newPassword);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    setAuthError(null);
    try {
      await sendVerificationEmailToCurrent();
    } catch (err) {
      const msg = formatAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const refreshVerification = useCallback(async () => {
    const updatedUser = await reloadCurrentUser();
    if (!updatedUser) return false;
    setFirebaseUser(updatedUser);
    if (updatedUser.emailVerified) {
      const profile = await ensureUserProfile(updatedUser);
      setAppUser(profile);
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    await logoutCurrentUser();
    setAppUser(null);
  }, []);

  const emailVerified = Boolean(firebaseUser?.emailVerified);
  const isAdmin =
    emailVerified &&
    (appUser?.role === 'admin' ||
      firebaseUser?.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase());

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        appUser,
        authReady,
        emailVerified,
        isAdmin,
        authError,
        clearAuthError,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        sendResetEmail,
        updateUserPassword,
        resendVerificationEmail,
        refreshVerification,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}

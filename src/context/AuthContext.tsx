import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { INSTITUTE_CONFIG } from '../config/instituteConfig';
import { auth, db, googleProvider } from '../lib/firebase';
import { formatFriendlyError, handleFirestoreError, OperationType } from '../lib/firestoreError';
import type { UserAccount } from '../types/portal';
import { loginInputToEmail } from '../utils/idAndExcel';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserAccount | null;
  authError: string | null;
  inactivityWarning: boolean;
  loginWithGoogleAdmin: () => Promise<void>;
  loginWithCredentials: (idOrEmail: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  completeFirstLoginPasswordChange: (newPassword: string) => Promise<void>;
  dismissInactivityWarning: () => void;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const INACTIVITY_LIMIT_MS = 30 * 60 * 1000; // 30 minutes auto-logout
const WARNING_BEFORE_MS = 60 * 1000; // Show warning 60 seconds prior

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserAccount | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [inactivityWarning, setInactivityWarning] = useState(false);

  const lastActivityRef = useRef<number>(Date.now());
  const pendingLoadRef = useRef<Map<string, Promise<UserAccount | null>>>(new Map());

  const loadOrBootstrapProfile = useCallback(async (user: User): Promise<UserAccount | null> => {
    const existingPromise = pendingLoadRef.current.get(user.uid);
    if (existingPromise) {
      return existingPromise;
    }

    const promise = (async (): Promise<UserAccount | null> => {
      const userRef = doc(db, 'users', user.uid);
      let snap;
      try {
        snap = await getDoc(userRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      }

      if (snap.exists()) {
        const data = snap.data() as UserAccount;
        if (data.blocked) {
          setAuthError(
            'Your account has been temporarily blocked by the Admin. Please contact support.'
          );
          await signOut(auth);
          return null;
        }
        return data;
      }

      // Bootstrap initial admin profile if signed in with configured admin Google account
      if (
        user.email?.toLowerCase() === INSTITUTE_CONFIG.adminEmail.toLowerCase() &&
        user.emailVerified
      ) {
        const adminAccount: UserAccount = {
          uid: user.uid,
          role: 'admin',
          loginId: user.email,
          email: user.email,
          name: (user.displayName || 'Institute Admin').slice(0, 100),
          blocked: false,
          mustChangePassword: false,
        };
        try {
          await setDoc(userRef, {
            ...adminAccount,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return adminAccount;
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
        }
      }

      setAuthError(
        'No active student, teacher, or admin profile found for this account. Accounts are created by the Admin only.'
      );
      await signOut(auth);
      return null;
    })();

    pendingLoadRef.current.set(user.uid, promise);
    try {
      return await promise;
    } finally {
      pendingLoadRef.current.delete(user.uid);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await loadOrBootstrapProfile(user);
        setUserProfile(profile);
        lastActivityRef.current = Date.now();
      } catch (err) {
        setAuthError(formatFriendlyError(err, 'Unable to load account profile.'));
        setUserProfile(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [loadOrBootstrapProfile]);

  const logout = useCallback(async () => {
    setInactivityWarning(false);
    await signOut(auth);
    setUserProfile(null);
  }, []);

  // Auto-logout after inactivity for authenticated users
  useEffect(() => {
    if (!firebaseUser || !userProfile) {
      setInactivityWarning(false);
      return;
    }

    const markActive = () => {
      lastActivityRef.current = Date.now();
      setInactivityWarning(false);
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, markActive, { passive: true }));

    const interval = window.setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= INACTIVITY_LIMIT_MS) {
        setAuthError('You were automatically signed out due to 30 minutes of inactivity.');
        void logout();
      } else if (idleMs >= INACTIVITY_LIMIT_MS - WARNING_BEFORE_MS) {
        setInactivityWarning(true);
      }
    }, 10000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, markActive));
      window.clearInterval(interval);
    };
  }, [firebaseUser, userProfile, logout]);

  const loginWithGoogleAdmin = useCallback(async () => {
    setAuthError(null);
    const res = await signInWithPopup(auth, googleProvider);
    const profile = await loadOrBootstrapProfile(res.user);
    setUserProfile(profile);
  }, [loadOrBootstrapProfile]);

  const loginWithCredentials = useCallback(
    async (idOrEmail: string, password: string) => {
      setAuthError(null);
      const email = loginInputToEmail(idOrEmail);
      const res = await signInWithEmailAndPassword(auth, email, password);
      const profile = await loadOrBootstrapProfile(res.user);
      setUserProfile(profile);
    },
    [loadOrBootstrapProfile]
  );

  const completeFirstLoginPasswordChange = useCallback(
    async (newPassword: string) => {
      if (!auth.currentUser || !userProfile) return;
      await updatePassword(auth.currentUser, newPassword);
      try {
        await updateDoc(doc(db, 'users', userProfile.uid), {
          mustChangePassword: false,
          updatedAt: serverTimestamp(),
        });
        setUserProfile({ ...userProfile, mustChangePassword: false });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
      }
    },
    [userProfile]
  );

  const dismissInactivityWarning = useCallback(() => {
    lastActivityRef.current = Date.now();
    setInactivityWarning(false);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        authError,
        inactivityWarning,
        loginWithGoogleAdmin,
        loginWithCredentials,
        logout,
        completeFirstLoginPasswordChange,
        dismissInactivityWarning,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

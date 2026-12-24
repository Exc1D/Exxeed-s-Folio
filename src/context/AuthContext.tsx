import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore/lite';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  authError: string | null;
  signingIn: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);

      if (!nextUser) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      const verifiedEmailMatch =
        nextUser.emailVerified && nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL;

      if (verifiedEmailMatch) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }

      // Secondary check against /admins/{uid}
      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAdmin(adminSnap.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const signIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg =
        error instanceof Error && error.message.includes('popup-closed')
          ? 'Sign-in was canceled before finishing.'
          : 'Could not complete sign-in. Please allow popups and try again.';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await signOutUser();
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, authReady, isAdmin, authError, signingIn, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

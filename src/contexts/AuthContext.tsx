import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase/config.ts';
import {
  upsertUserProfileOnLogin,
  getUserProfile,
  autoLinkParentChildrenByEmail,
} from '../services/firestoreService.ts';
import type { UserProfile, UserRole } from '../types/index.ts';

const BOOTSTRAPPED_ADMIN_EMAIL = 'jnanesh4127@gmail.com';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  isSandboxMode: boolean;
  sandboxRole: UserRole;
  activePortalRole: UserRole;
  setActivePortalRole: (role: UserRole) => void;
  enterSandboxMode: (role: UserRole) => void;
  exitSandboxMode: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<{ needsVerification: boolean }>;
  resetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSandboxMode, setIsSandboxMode] = useState(false);
  const [sandboxRole, setSandboxRole] = useState<UserRole>('worker');
  const [activePortalRole, setActivePortalRoleState] = useState<UserRole>('parent');

  const syncUserProfile = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    if (!user.emailVerified) {
      setProfile({
        uid: user.uid,
        name: user.displayName || user.email?.split('@')[0] || 'User',
        email: user.email || '',
        role: 'parent',
        preferredLanguage: 'en',
      });
      setActivePortalRoleState('parent');
      setLoading(false);
      return;
    }

    try {
      const isAdminEmail = user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
      const loaded = await upsertUserProfileOnLogin({
        uid: user.uid,
        name: user.displayName || user.email?.split('@')[0] || 'User',
        email: user.email || '',
        isBootstrappedAdmin: isAdminEmail,
      });
      setProfile(loaded);
      setActivePortalRoleState(loaded.role);
      setIsSandboxMode(false);
      if (loaded.role === 'parent' && user.email) {
        void autoLinkParentChildrenByEmail(user.uid, user.email);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load user profile.';
      setAuthError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      void syncUserProfile(user);
    });
    return () => unsub();
  }, [syncUserProfile]);

  // Real-time Firestore listener for current user's profile (syncs role promotions & edits live)
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    const ref = doc(db, 'users', firebaseUser.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile(data);
          setActivePortalRoleState((prev) =>
            data.role === 'admin' ? prev : data.role,
          );
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
        } catch (wrapped) {
          setAuthError(wrapped instanceof Error ? wrapped.message : String(wrapped));
        }
      },
    );
    return () => unsub();
  }, [firebaseUser]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in window was closed before completing.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
      }
      throw err;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Email/Password sign-in is not yet enabled in Firebase Console -> Authentication -> Sign-in method. Enable Email/Password there or use Google Sign-In.',
        );
      } else {
        setAuthError(err instanceof Error ? err.message : 'Invalid email or password.');
      }
      throw err;
    }
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      await sendEmailVerification(cred.user);
      return { needsVerification: !cred.user.emailVerified };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Email/Password registration is not yet enabled in Firebase Console -> Authentication -> Sign-in method. Please enable Email/Password or use Google Sign-In.',
        );
      } else {
        setAuthError(err instanceof Error ? err.message : 'Registration failed.');
      }
      throw err;
    }
  };

  const resetPassword = async (email: string) => {
    setAuthError(null);
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshProfile = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const updatedUser = auth.currentUser;
    setFirebaseUser(updatedUser);
    if (updatedUser.emailVerified) {
      const isAdminEmail = updatedUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
      const fresh =
        (await getUserProfile(updatedUser.uid)) ??
        (await upsertUserProfileOnLogin({
          uid: updatedUser.uid,
          name: updatedUser.displayName || updatedUser.email?.split('@')[0] || 'User',
          email: updatedUser.email || '',
          isBootstrappedAdmin: isAdminEmail,
        }));
      setProfile(fresh);
      setActivePortalRoleState(fresh.role);
    }
  };

  const enterSandboxMode = (role: UserRole) => {
    setIsSandboxMode(true);
    setSandboxRole(role);
    setActivePortalRoleState(role);
  };

  const exitSandboxMode = () => {
    setIsSandboxMode(false);
  };

  const setActivePortalRole = (role: UserRole) => {
    // Only Admins (or local Demo Sandbox) may preview other portals; parents/workers stay strictly in their verified role
    if (isSandboxMode) {
      setSandboxRole(role);
      setActivePortalRoleState(role);
      return;
    }
    if (profile?.role === 'admin') {
      setActivePortalRoleState(role);
    }
  };

  const logout = async () => {
    setIsSandboxMode(false);
    setProfile(null);
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        authError,
        isSandboxMode,
        sandboxRole,
        activePortalRole,
        setActivePortalRole,
        enterSandboxMode,
        exitSandboxMode,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resetPassword,
        resendVerificationEmail,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

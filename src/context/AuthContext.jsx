import { createContext, useContext, useEffect, useState } from "react";
import {
  auth,
  signUpWithEmail,
  signInWithEmail,
  signInWithGoogle,
  logOut,
  resetPassword,
  sendVerificationEmail,
  onAuthStateChanged,
  refreshAuthUser,
} from "../services/firebase";
import PageLoader from "../components/common/PageLoader";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // Firebase user object or null
  const [loading, setLoading] = useState(true); // true while Firebase checks session
  const [emailVerified, setEmailVerified] = useState(false);
  const [verificationCooldown, setVerificationCooldown] = useState(0);

  /* ── Listen for auth state changes ─────────────────────────
     This fires once on app load (restores session automatically)
     and again whenever user signs in or out.
  ────────────────────────────────────────────────────────────── */
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setEmailVerified(firebaseUser?.emailVerified ?? false);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (verificationCooldown <= 0) return;

    const timer = setTimeout(() => {
      setVerificationCooldown((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => clearTimeout(timer);
  }, [verificationCooldown]);

  if (loading) {
    return <PageLoader />;
  }

  const refreshUser = async () => {
    if (!user) return null;

    await refreshAuthUser(user);
    setEmailVerified(user.emailVerified);

    return user;
  };

  /* ── Auth actions ───────────────────────────────────────────── */
  const signup = async (firstName, lastName, email, password) => {
  const firebaseUser = await signUpWithEmail(
    firstName,
    lastName,
    email,
    password,
  );

  setUser(firebaseUser);
  setEmailVerified(firebaseUser.emailVerified);

  let verificationEmailSent = false;
  let verificationEmailError = null;

  try {
    await sendVerificationEmail(firebaseUser);
    verificationEmailSent = true;
    setVerificationCooldown(60);
  } catch (error) {
    verificationEmailError = error;
  }

  return {
    user: firebaseUser,
    verificationEmailSent,
    verificationEmailError,
  };
};

  const login = async (email, password) => {
    const firebaseUser = await signInWithEmail(email, password);
    setUser(firebaseUser);
    return firebaseUser;
  };

  const loginWithGoogle = async () => {
    const firebaseUser = await signInWithGoogle();
    setUser(firebaseUser);
    return firebaseUser;
  };

  const logout = async () => {
    await logOut();
    setUser(null);
  };

  const forgotPassword = async (email) => {
    await resetPassword(email);
  };

  const sendVerification = async () => {
    if (!user) {
      return { success: false, reason: "not-authenticated" };
    }

    if (emailVerified || user.emailVerified) {
      return { success: false, reason: "already-verified" };
    }

    if (verificationCooldown > 0) {
      return {
        success: false,
        reason: "cooldown",
        cooldown: verificationCooldown,
      };
    }

    try {
      await sendVerificationEmail(user);

      setVerificationCooldown(60);

      return {
        success: true,
        cooldown: 60,
      };
    } catch (error) {
      return {
        success: false,
        reason: "error",
        error,
      };
    }
  };

  /* ── Derived values ─────────────────────────────────────────── */
  const value = {
    user,
    loading,
    isAuthenticated: user !== null,
    isGuest: user === null,
    displayName: user?.displayName || null,
    firstName: user?.displayName?.split(" ")[0] || null,
    email: user?.email || null,
    photoURL: user?.photoURL || null,
    emailVerified,
    verificationCooldown,

    signup,
    login,
    loginWithGoogle,
    logout,
    forgotPassword,
    sendVerification,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

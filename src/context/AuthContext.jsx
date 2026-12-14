import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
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

const VERIFICATION_COOLDOWN_SECONDS = 60;

/* ── Resend cooldown storage ───────────────────────────────────
   The cooldown end time is stored per account (keyed by uid) so it
   survives a refresh and never leaks from one account to another.
   This is only a UX guard — Firebase's own rate limit is the real one.
────────────────────────────────────────────────────────────── */
const cooldownKey = (uid) => `finsights:verification-cooldown:${uid}`;

const readCooldown = (uid) => {
  if (!uid) return 0;

  try {
    const until = Number(localStorage.getItem(cooldownKey(uid)));
    if (!until) return 0;

    return Math.max(Math.ceil((until - Date.now()) / 1000), 0);
  } catch {
    return 0;
  }
};

const writeCooldown = (uid, seconds) => {
  try {
    localStorage.setItem(cooldownKey(uid), String(Date.now() + seconds * 1000));
  } catch {
    // Storage unavailable (private mode, quota) — the in-memory timer still works.
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // Firebase user object or null
  const [loading, setLoading] = useState(true); // true while Firebase checks session
  const [emailVerified, setEmailVerified] = useState(false);
  const [verificationCooldown, setVerificationCooldown] = useState(0);

  // Result of the verification email sent during signup. The dashboard reads
  // it from here (not from navigation state) so it survives the GuestRoute
  // redirect that fires as soon as the account exists.
  const [verificationNotice, setVerificationNotice] = useState(null);

  // Firebase mutates the same user object (e.g. updateProfile, reload), so React
  // can't see those changes. Bumping this forces consumers to re-read it.
  const [, setUserRevision] = useState(0);

  /* ── Listen for auth state changes ─────────────────────────
     This fires once on app load (restores session automatically)
     and again whenever user signs in or out.
  ────────────────────────────────────────────────────────────── */
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setEmailVerified(firebaseUser?.emailVerified ?? false);
      // Cooldown belongs to the account: restore it for this user, clear it on logout.
      setVerificationCooldown(readCooldown(firebaseUser?.uid));
      if (!firebaseUser) setVerificationNotice(null);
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
  
    /* ── Auto-detect verification ──────────────────────────────────
     If the user verified in another tab or on their phone, pick it up
     when they return to this tab, and once on startup (the restored
     session can hold a stale emailVerified value).
  ────────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!user || emailVerified) return;

    let inFlight = false;

    const checkVerification = async () => {
      if (inFlight || document.visibilityState !== "visible") return;
      inFlight = true;

      try {
        await refreshAuthUser(user);

        if (user.emailVerified) {
          setEmailVerified(true);
          setUserRevision((revision) => revision + 1);
        }
      } catch {
        // Offline or transient error: the manual check still works.
      } finally {
        inFlight = false;
      }
    };

    checkVerification();

    document.addEventListener("visibilitychange", checkVerification);
    window.addEventListener("focus", checkVerification);

    return () => {
      document.removeEventListener("visibilitychange", checkVerification);
      window.removeEventListener("focus", checkVerification);
    };
  }, [user, emailVerified]);
  
  const clearVerificationNotice = useCallback(
    () => setVerificationNotice(null),
    [],
  );

  if (loading) {
    return <PageLoader />;
  }

  const refreshUser = async () => {
    if (!user) return null;

    await refreshAuthUser(user);
    setEmailVerified(user.emailVerified);
    setUserRevision((revision) => revision + 1);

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
    // updateProfile ran on this same object after the auth listener fired, so
    // re-render to pick up the display name straight away.
    setUserRevision((revision) => revision + 1);

    let verificationEmailSent = false;
    let verificationEmailError = null;

    try {
      await sendVerificationEmail(firebaseUser);
      verificationEmailSent = true;
      writeCooldown(firebaseUser.uid, VERIFICATION_COOLDOWN_SECONDS);
      setVerificationCooldown(VERIFICATION_COOLDOWN_SECONDS);
    } catch (error) {
      verificationEmailError = error;
    }

    setVerificationNotice({
      sent: verificationEmailSent,
      errorCode: verificationEmailError?.code ?? null,
    });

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

      writeCooldown(user.uid, VERIFICATION_COOLDOWN_SECONDS);
      setVerificationCooldown(VERIFICATION_COOLDOWN_SECONDS);

      return {
        success: true,
        cooldown: VERIFICATION_COOLDOWN_SECONDS,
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
    verificationNotice,
    clearVerificationNotice,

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
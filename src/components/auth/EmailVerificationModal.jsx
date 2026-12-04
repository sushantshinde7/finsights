
import { useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "../../context/AuthContext";
import { EASE } from "../../lib/motion";
import "./EmailVerificationModal.css";

function getVerificationErrorMessage(error) {
  switch (error?.code) {
    case "auth/too-many-requests":
      return "Too many requests. Please wait a while before trying again.";

    case "auth/network-request-failed":
      return "Network error. Check your internet connection and try again.";

    case "auth/requires-recent-login":
      return "Please sign in again before requesting a verification email.";

    default:
      return "We couldn't send the verification email. Please try again.";
  }
}

export default function EmailVerificationModal({ onClose }) {
  const {
    email,
    emailVerified,
    verificationCooldown,
    sendVerification,
    refreshUser,
  } = useAuth();

  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [isVerified, setIsVerified] = useState(emailVerified);
  const [feedback, setFeedback] = useState(null);

  const handleSendVerification = async () => {
    setSending(true);
    setFeedback(null);

    try {
      const result = await sendVerification();

      if (result.success) {
        setFeedback({
          type: "success",
          message: "Verification email sent. Check your inbox for the link.",
        });
      } else if (result.reason === "cooldown") {
        setFeedback({
          type: "info",
          message: `Please wait ${result.cooldown} seconds before requesting another email.`,
        });
      } else if (result.reason === "already-verified") {
        const refreshedUser = await refreshUser();
        setIsVerified(Boolean(refreshedUser?.emailVerified));
      } else if (result.reason === "error") {
        setFeedback({
          type: "error",
          message: getVerificationErrorMessage(result.error),
        });
      } else {
        setFeedback({
          type: "error",
          message: "You must be signed in to request a verification email.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Something went wrong. Please try again.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleCheckVerification = async () => {
    setChecking(true);
    setFeedback(null);

    try {
      const refreshedUser = await refreshUser();

      if (refreshedUser?.emailVerified) {
        setIsVerified(true);
      } else {
        setFeedback({
          type: "info",
          message:
            "Your email is not verified yet. Open the verification link in your inbox, then check again.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        message: "We couldn't check your verification status. Please try again.",
      });
    } finally {
      setChecking(false);
    }
  };

  return (
    <motion.div
      className="email-verification-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-verification-title"
      aria-describedby="email-verification-description"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="email-verification-modal"
        onClick={(event) => event.stopPropagation()}
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.22, ease: EASE }}
      >
        <button
          type="button"
          className="email-verification-close"
          onClick={onClose}
          aria-label="Close dialog"
        >
          ✕
        </button>

        <div
          className={`email-verification-icon ${
            isVerified ? "email-verification-icon--verified" : ""
          }`}
          aria-hidden="true"
        >
          {isVerified ? "✓" : "✉"}
        </div>

        <h3 id="email-verification-title" className="email-verification-title">
          {isVerified ? "Email verified" : "Verify your email"}
        </h3>

        <p
          id="email-verification-description"
          className="email-verification-description"
        >
          {isVerified
            ? "Your email address has been successfully verified."
            : "Verify your email address to help keep your Finsights account secure."}
        </p>

        {!isVerified && (
          <>
            <div className="email-verification-address">
              <span className="email-verification-address-label">
                Verification link will be sent to
              </span>
              <strong>{email}</strong>
            </div>

            <p className="email-verification-hint">
              Check your inbox and follow the verification link. If you don't
              see it, check your spam or junk folder.
            </p>
          </>
        )}

        {feedback && (
          <div
            className={`email-verification-feedback email-verification-feedback--${feedback.type}`}
            role="status"
            aria-live="polite"
          >
            {feedback.message}
          </div>
        )}

        <div className="email-verification-actions">
          {isVerified ? (
            <button
              type="button"
              className="email-verification-btn email-verification-btn--primary"
              onClick={onClose}
            >
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                className="email-verification-btn email-verification-btn--primary"
                onClick={handleSendVerification}
                disabled={sending || checking || verificationCooldown > 0}
              >
                {sending
                  ? "Sending..."
                  : verificationCooldown > 0
                    ? `Resend available in ${verificationCooldown}s`
                    : feedback?.type === "success"
                      ? "Resend verification email"
                      : "Send verification email"}
              </button>

              <button
                type="button"
                className="email-verification-btn email-verification-btn--secondary"
                onClick={handleCheckVerification}
                disabled={sending || checking}
              >
                {checking ? "Checking..." : "I've verified my email"}
              </button>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

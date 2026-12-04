
import { useState } from "react";
import { CheckCircle2, LoaderCircle, X } from "lucide-react";

import { useAuth } from "../../context/AuthContext";

import "./EmailVerificationBanner.css";

const EmailVerificationBanner = ({ onVerify, onDismiss }) => {
  const { refreshUser } = useAuth();

  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState("");

  const handleCheckVerification = async () => {
    if (checking) return;

    setChecking(true);
    setFeedback("");

    try {
      const refreshedUser = await refreshUser();

      if (refreshedUser?.emailVerified) {
        setFeedback("Email verified successfully.");
      } else {
        setFeedback("Not verified yet. Check your inbox.");
      }
    } catch {
      setFeedback("Unable to check verification. Try again.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <section
      className="email-verification-banner"
      aria-label="Email verification reminder"
    >
      <div className="verification-banner-content">
        <span className="verification-status">
          <span className="verification-status-dot" />
          Not verified
        </span>

        <span className="verification-banner-message" aria-live="polite">
          {feedback || "Verify your email to complete your account setup."}
        </span>
      </div>

      <div className="verification-banner-actions">
        <button
          type="button"
          className="verification-check-btn"
          onClick={handleCheckVerification}
          disabled={checking}
        >
          {checking ? (
            <LoaderCircle size={14} className="verification-spinner" />
          ) : (
            <CheckCircle2 size={14} />
          )}
          Check verification
        </button>

        <button
          type="button"
          className="verification-verify-btn"
          onClick={onVerify}
        >
          Verify email
        </button>

        <button
          type="button"
          className="verification-dismiss-btn"
          onClick={onDismiss}
          aria-label="Dismiss email verification reminder"
          title="Dismiss reminder"
        >
          <X size={16} />
        </button>
      </div>
    </section>
  );
};

export default EmailVerificationBanner;

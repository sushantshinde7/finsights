
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronDown,
  ChevronRight,
  LogOut,
  User,
  UserRoundPen,
  ShieldCheck,
  Mail,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { ROUTES } from "../../routes/routes";

import "./AccountMenu.css";

// Shows the Google profile photo when available.
// Falls back to the user's initial if the photo is unavailable.
const Avatar = ({ photoURL, initial, large = false }) => {
  const [failed, setFailed] = useState(false);
  const showPhoto = photoURL && !failed;

  return (
    <span
      className={`account-avatar ${large ? "account-avatar--lg" : ""}`}
      aria-hidden="true"
    >
      {showPhoto ? (
        <img
          src={photoURL}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        initial ?? <User size={large ? 18 : 14} />
      )}
    </span>
  );
};

const AccountMenu = ({ onVerifyEmail, onEditProfile }) => {
  const {
    firstName,
    displayName,
    email,
    photoURL,
    emailVerified,
    logout,
  } = useAuth();

  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);

  const initial = firstName
    ? firstName.charAt(0).toUpperCase()
    : null;

  // Close on outside press and Escape.
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e) => {
      if (!wrapperRef.current?.contains(e.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate(ROUTES.HOME);
  };

  const handleVerifyEmail = () => {
    setOpen(false);
    onVerifyEmail?.();
  };

  const handleEditProfile = () => {
    setOpen(false);
    onEditProfile?.();
  };

  return (
    <div className="account-menu" ref={wrapperRef}>
      {/* Navbar profile trigger */}
      <button
        ref={triggerRef}
        type="button"
        className={`account-trigger ${open ? "open" : ""}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="account-panel"
        aria-label={
          firstName
            ? `Account menu for ${firstName}`
            : "Account menu"
        }
      >
        <Avatar photoURL={photoURL} initial={initial} />

        <span className="account-name">{firstName}</span>

        <ChevronDown
          size={14}
          className="account-chevron"
          aria-hidden="true"
        />
      </button>

      {/* Dropdown panel */}
      {open && (
        <div id="account-panel" className="account-panel">

          {/* Profile information */}
          <div className="account-panel-header">
            <Avatar
              photoURL={photoURL}
              initial={initial}
              large
            />

            <div className="account-panel-info">
              <span
                className="account-panel-name"
                title={displayName ?? ""}
              >
                {displayName || firstName || "Account"}
              </span>

              {email && (
                <span
                  className="account-panel-email"
                  title={email}
                >
                  {email}
                </span>
              )}
            </div>
          </div>

          {/* Email verification */}
          <div className="account-verification">
            <div className="account-verification-heading">
              <span className="account-verification-label">
                Email verification
              </span>

              <span
                className={`account-verification-badge ${
                  emailVerified
                    ? "account-verification-badge--verified"
                    : "account-verification-badge--unverified"
                }`}
              >
                {emailVerified ? "Verified" : "Not verified"}
              </span>
            </div>

            {!emailVerified && (
              <button
                type="button"
                className="account-verify-btn"
                onClick={handleVerifyEmail}
              >
                <Mail size={14} aria-hidden="true" />
                <span>Verify email</span>
              </button>
            )}
          </div>

          {/* Account actions */}
          <div className="account-panel-actions">

            <button
              type="button"
              className="account-action"
              onClick={handleEditProfile}
              disabled={!onEditProfile}
            >
              <UserRoundPen size={15} aria-hidden="true" />
              <span>Edit Profile</span>
              <ChevronRight
                size={15}
                className="account-action-chevron"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              className="account-logout"
              onClick={handleLogout}
            >
              <LogOut size={15} aria-hidden="true" />
              <span>Logout</span>
            </button>

          </div>
        </div>
      )}
    </div>
  );
};

export default AccountMenu;

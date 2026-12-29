import React, { useState } from "react";
import {
  Archive,
  Bell,
  ChevronRight,
  Download,
  HelpCircle,
  Lock,
  Moon,
  Settings as SettingsIcon,
  Star,
  Sun,
  Users,
} from "lucide-react";
import { useThemeStore } from "../store/useThemeStore";
import { useAuthStore } from "../store/useAuthStore";
import { useNavigate } from "react-router-dom";

const SettingRow = ({ icon: Icon, title, description, onClick, children }) => (
  <div
    className={`settings-row ${onClick ? "settings-row--interactive cursor-pointer" : ""}`}
    onClick={onClick}
    role={onClick ? "button" : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={onClick ? (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onClick();
      }
    } : undefined}
  >
    <span className="settings-row-icon"><Icon size={20} /></span>
    <span className="min-w-0 flex-1">
      <span className="block font-semibold text-text">{title}</span>
      <span className="mt-1 block text-sm leading-5 text-muted">{description}</span>
    </span>
    {children || (onClick && <ChevronRight className="shrink-0 text-muted" size={19} />)}
  </div>
);

const Switch = ({ checked, onChange, label }) => (
  <button
    type="button"
    className="settings-switch"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={(event) => {
      event.stopPropagation();
      onChange();
    }}
  >
    <span className="settings-switch-thumb" />
  </button>
);

export default function ChatSettings() {
  const navigate = useNavigate();
  const { authUser } = useAuthStore();
  const [notifications, setNotifications] = useState(true);
  const { theme, toggleTheme } = useThemeStore();

  return (
    <div className="settings-page">
      <header className="settings-header sticky top-0 z-10">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-4 sm:px-6">
          <button
            type="button"
            className="chat-action-button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
          >
            <ChevronRight className="rotate-180" size={22} />
          </button>
          <div className="settings-row-icon h-10 w-10 shrink-0">
            <SettingsIcon size={19} />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-text">Settings</h1>
            <p className="text-xs text-muted">Make Privex work for you</p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 sm:px-6">
        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="my-6 flex w-full items-center gap-4 rounded-2xl border border-border bg-surface p-4 text-left shadow-sm transition-colors hover:bg-hover-surface"
        >
          <img
            className="h-14 w-14 shrink-0 rounded-full border-2 border-border object-cover"
            onError={(event) => { event.currentTarget.src = "/avatar.png"; }}
            src={authUser?.profilePicture || "/avatar.png"}
            alt=""
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-text">{authUser?.fullname || "Your profile"}</span>
            <span className="mt-1 block truncate text-sm text-muted">{authUser?.email || "View and edit your profile"}</span>
          </span>
          <ChevronRight className="shrink-0 text-muted" size={20} />
        </button>

        <section className="settings-section" aria-labelledby="settings-account">
          <h2 id="settings-account" className="settings-section-title">Account</h2>
          <SettingRow
            icon={Lock}
            title="Privacy"
            description="Last seen, profile photo, about"
            onClick={() => console.log("Privacy clicked")}
          />
          <SettingRow
            icon={Lock}
            title="Security"
            description="Two-step verification, change number"
            onClick={() => console.log("Security clicked")}
          />
        </section>

        <section className="settings-section" aria-labelledby="settings-preferences">
          <h2 id="settings-preferences" className="settings-section-title">Preferences</h2>
          <SettingRow
            icon={theme === "dark" ? Moon : Sun}
            title="Dark mode"
            description={`Currently using ${theme} appearance`}
          >
            <Switch
              checked={theme === "dark"}
              onChange={toggleTheme}
              label="Toggle dark mode"
            />
          </SettingRow>
          <SettingRow
            icon={Bell}
            title="Notifications"
            description="Message, group and call tones"
          >
            <Switch
              checked={notifications}
              onChange={() => setNotifications((enabled) => !enabled)}
              label="Toggle notifications"
            />
          </SettingRow>
          <SettingRow
            icon={Download}
            title="Storage and data"
            description="Network usage, auto-download"
            onClick={() => console.log("Storage clicked")}
          />
        </section>

        <section className="settings-section" aria-labelledby="settings-chats">
          <h2 id="settings-chats" className="settings-section-title">Chats</h2>
          <SettingRow
            icon={Archive}
            title="Chat backup"
            description="Back up to Google Drive"
            onClick={() => console.log("Backup clicked")}
          />
          <SettingRow
            icon={Star}
            title="Starred messages"
            description="View your starred messages"
            onClick={() => console.log("Starred clicked")}
          />
        </section>

        <section className="settings-section" aria-labelledby="settings-more">
          <h2 id="settings-more" className="settings-section-title">More</h2>
          <SettingRow
            icon={Users}
            title="Invite friends"
            description="Share Privex with friends"
            onClick={() => console.log("Invite clicked")}
          />
          <SettingRow
            icon={HelpCircle}
            title="Help"
            description="Help center, contact us, privacy policy"
            onClick={() => console.log("Help clicked")}
          />
        </section>

        <footer className="pb-6 pt-2 text-center text-sm text-muted">
          <p>Privex v1.00.0</p>
          <p className="mt-1">Made with care</p>
        </footer>
      </main>
    </div>
  );
}

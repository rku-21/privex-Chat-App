import React, { useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  MessageCircle,
  Moon,
  ShieldCheck,
  Sun,
  UsersRound,
  Loader2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore";
import { useThemeStore } from "../store/useThemeStore";
import VirtualAssistant from "../components/assistant/VirtualAssistant";

export default function Login() {
  const { theme, toggleTheme } = useThemeStore();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showAssistant, setShowAssistant] = useState(true);
  const { login, isLoginingUp } = useAuthStore();

  const validForm = () => {
    if (!formData.email.trim()) {
      return window.toast?.error("Email is required");
    }
    if (!formData.password) return window.toast?.error("Password is required");
    return true;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (validForm() === true) login(formData);
  };

  return (
    <div className="auth-screen">
      <header className="auth-topbar">
        <div className="auth-brand" aria-label="Privex">
          <span className="auth-brand-mark">
            <MessageCircle size={22} />
          </span>
          <span>Privex</span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="auth-theme-toggle"
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? <Sun size={21} /> : <Moon size={21} />}
        </button>
      </header>

      <main className="auth-layout">
        <section className="auth-story">
          <div className="auth-story-kicker">
            <ShieldCheck size={15} />
            Private conversations
          </div>
          <h1 className="auth-story-title auth-login-title" aria-label="Privacy with Privex">
            <span className="auth-login-dropcap" aria-hidden="true">P</span>
            <span className="auth-login-lines" aria-hidden="true">
              <span><span className="auth-login-accent">rivacy</span> with</span>
              <span>rivex</span>
            </span>
          </h1>

          <div className="auth-story-points">
            <div className="auth-story-point">
              <span className="auth-story-point-icon"><LockKeyhole size={18} /></span>
              <span>End-to-end encrypted messaging</span>
            </div>
            {/* <div className="auth-story-point">
              <span className="auth-story-point-icon"><UsersRound size={18} /></span>
              <span>One private space for your people</span>
            </div>
            <div className="auth-story-point">
              <span className="auth-story-point-icon"><KeyRound size={18} /></span>
              <span>Your account, protected by you</span>
            </div> */}
          </div>
        </section>

        <section className="auth-card" aria-labelledby="login-title">
          <div className="auth-card-heading flex justify-center">
            <p className="auth-card-eyebrow !text-2xl">Welcome back</p>
            {/* <h2 id="login-title" className="auth-card-title">Sign in to Privex</h2> */}

          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="auth-field">
              <label htmlFor="email" className="auth-label">Email address</label>
              <div className="auth-input-wrap">
                <Mail className="auth-input-leading-icon" size={18} />
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={(event) => setFormData({ ...formData, email: event.target.value })}
                  className="auth-input auth-input--with-icon"
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="password" className="auth-label">Password</label>
              <div className="auth-input-wrap">
                <KeyRound className="auth-input-leading-icon" size={18} />
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  name="password"
                  value={formData.password}
                  onChange={(event) => setFormData({ ...formData, password: event.target.value })}
                  className="auth-input auth-input--with-icon auth-input--with-action"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="auth-input-action"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={isLoginingUp} className="auth-primary-button">
              {isLoginingUp ? (
                <>
                  <Loader2 className="animate-spin" size={19} />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>



          <div className="auth-card-footer">
            Don&apos;t have an account? <Link to="/signup">Create one</Link>
          </div>
        </section>
      </main>

      {showAssistant && <VirtualAssistant onDismiss={() => setShowAssistant(false)} />}
    </div>
  );
}

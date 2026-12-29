import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MessageCircle,
  Moon,
  ShieldCheck,
  Sun,
  Loader2,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore";
import { useThemeStore } from "../store/useThemeStore";
import { axiosInstance } from "../lib/axios";

export default function Signup() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useThemeStore();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    username: "",
    password: "",
  });
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const { setAuthUser, requestSignup } = useAuthStore();

  const validForm = () => {
    if (!formData.email.trim()) return window.toast?.error("Email is required");
    if (!/^[a-z0-9_.]{3,24}$/i.test(formData.username.trim())) {
      return window.toast?.error("Username must be 3–24 characters using letters, numbers, dots or underscores");
    }
    if (!formData.password) return window.toast?.error("Password is required");
    if (formData.password.length < 6) {
      return window.toast?.error("Password must be at least 6 characters");
    }
    return true;
  };

  const startResendTimer = () => {
    setResendTimer(60);
    const interval = setInterval(() => {
      setResendTimer((remaining) => {
        if (remaining <= 1) {
          clearInterval(interval);
          return 0;
        }
        return remaining - 1;
      });
    }, 1000);
  };

  const handleRequestOTP = async (event) => {
    event.preventDefault();
    if (validForm() !== true) return;
    setIsLoading(true);
    const timeoutId = setTimeout(() => {
      setIsLoading(false);
      window.toast?.error("Request timeout");
    }, 35000);

    try {
      const signupData = {
        ...formData,
        email: formData.email.trim().toLowerCase(),
        username: formData.username.trim().toLowerCase(),
      };
      const response = await requestSignup(signupData);
      clearTimeout(timeoutId);
      window.toast?.success(response.data.message || "OTP sent to your email!");
      setStep(2);
      startResendTimer();
    } catch (error) {
      clearTimeout(timeoutId);
      window.toast?.error(
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to send OTP"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async (event) => {
    event.preventDefault();
    if (!otp.trim() || otp.length !== 6) {
      return window.toast?.error("Please enter a valid 6 digit OTP");
    }
    setIsLoading(true);
    try {
      const response = await axiosInstance.post("/auth/verify-signup", {
        email: formData.email.trim().toLowerCase(),
        otp,
      });
      setAuthUser(response.data);
      window.toast?.success("Account created successfully!");
      navigate("/");
    } catch (error) {
      window.toast?.error(error.response?.data?.message || "Invalid OTP");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (resendTimer > 0) return;
    setIsLoading(true);
    const timeoutId = setTimeout(() => {
      setIsLoading(false);
      window.toast?.error("Request timeout. Please try again.");
    }, 35000);

    try {
      const response = await axiosInstance.post("/auth/resend-otp", {
        email: formData.email.trim().toLowerCase(),
      });
      clearTimeout(timeoutId);
      window.toast?.success(response.data.message || "New OTP sent!");
      startResendTimer();
    } catch (error) {
      clearTimeout(timeoutId);
      window.toast?.error(
        error.response?.data?.message || "Could not resend the verification code"
      );
    } finally {
      setIsLoading(false);
    }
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

      <main className="auth-layout auth-layout--signup">
        <section className="auth-story">
          <div className="auth-story-kicker">
            <ShieldCheck size={15} />
            private conversations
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
              <span className="auth-story-point-icon"><ShieldCheck size={18} /></span>
              <span>End-to-end-encrypted messaging</span>
            </div>
           </div>
        </section>

        <section className="auth-card" aria-labelledby="signup-title">
          {step === 2 && (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="auth-inline-action mb-5 inline-flex items-center gap-2 text-sm"
            >
              <ArrowLeft size={17} />
              Back to details
            </button>
          )}

          <div className="auth-card-heading">
            <p className="auth-card-eyebrow">
              {step === 1 ? "Get started" : "One last step"}
            </p>
            <h2 id="signup-title" className="auth-card-title">
              {step === 1 ? "Create your account" : "Verify your email"}
            </h2>

          </div>

          {step === 1 && (
            <form onSubmit={handleRequestOTP} className="auth-form">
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
                <label htmlFor="username" className="auth-label">Username</label>
                <div className="auth-input-wrap">
                  <AtSign className="auth-input-leading-icon" size={18} />
                  <input
                    type="text"
                    id="username"
                    name="username"
                    value={formData.username}
                    onChange={(event) => setFormData({ ...formData, username: event.target.value })}
                    className="auth-input auth-input--with-icon"
                    placeholder="Choose a username"
                    autoComplete="username"
                    minLength={3}
                    maxLength={24}
                    pattern="[A-Za-z0-9_.]{3,24}"
                    title="Use 3–24 letters, numbers, dots or underscores"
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
                    placeholder="At least 6 characters"
                    autoComplete="new-password"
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

              <button type="submit" disabled={isLoading} className="auth-primary-button">
                {isLoading ? (
                  <>
                    <Loader2 className="animate-spin" size={19} />
                    Sending code...
                  </>
                ) : (
                  <>
                    Continue
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleVerifyOTP} className="auth-form">
              <div className="auth-field">
                <label htmlFor="otp" className="auth-label text-center">Verification code</label>
                <input
                  type="text"
                  id="otp"
                  name="otp"
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="auth-input auth-otp-input"
                  placeholder="000000"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  autoFocus
                />
                <p className="text-center text-xs text-muted">The code is valid for 10 minutes.</p>
              </div>

              <button
                type="submit"
                disabled={isLoading || otp.length !== 6}
                className="auth-primary-button"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="animate-spin" size={19} />
                    Verifying...
                  </>
                ) : (
                  <>
                    Verify and create account
                    <ArrowRight size={18} />
                  </>
                )}
              </button>

              <div className="text-center text-sm text-muted">
                Didn&apos;t receive a code?{" "}
                <button
                  type="button"
                  onClick={handleResendOTP}
                  disabled={resendTimer > 0 || isLoading}
                  className="auth-inline-action"
                >
                  {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend code"}
                </button>
              </div>
            </form>
          )}

          <div className="auth-card-footer">
            Already have an account? <Link to="/login">Sign in</Link>
          </div>
        </section>
      </main>
    </div>
  );
}

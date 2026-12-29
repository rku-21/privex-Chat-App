import React, { useState, useRef, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";
import { useThemeStore } from "../../store/useThemeStore";
import { useChatStore } from "../../store/useChatStore";
import {
  Sun,
  Moon,
  User,
  Lock,
  Settings,
  Phone,
  LogOut,
  BookHeart,
  MessageCircle,
  Menu as MenuIcon,
  UsersRound,
} from "lucide-react";
import toast from "react-hot-toast";

export const Navbar = () => {
  const { selectedUser } = useChatStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, profile } = useAuthStore();
  const { theme,toggleTheme} = useThemeStore();

  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const toggleMenu = () => setIsOpen((prev) => !prev);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        !event.target.closest(".menu-toggle")
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const handleProfile = async () => {
    const User = await profile();
    if (User) navigate("/profile");
    else toast.error("Something went wrong");
  };

  const GotoFriends = () => navigate("/friends");
  const GotoContact = () => navigate("/contact");
  const Goconstruction = () => navigate("/construction");
  const Gosettings = () => navigate("/settings");

  const Goinvite = () => {
    const appLink = "https://privex-1.onrender.com";
    const shareData = {
      title: "Privex - Chat App",
      
      text: "🚀 Hey! Check out Privex, a private chat app I'm using. Join me here 👇",
      url: appLink,
    };

    if (navigator.share) navigator.share(shareData);
    else {
      navigator.clipboard.writeText(appLink);
      alert("🔗 Link copied! Share it with your friends.");
    }
  };

 return (
  <header
    className={`chat-topbar text-text ${
      location.pathname === "/" && selectedUser ? "max-[770px]:hidden" : ""
    }`}
  >
    <div className="chat-brand">
      <span className="chat-brand-mark" aria-hidden="true">
        <MessageCircle size={25} />
      </span>
      <span>Privex</span>
    </div>

    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggleTheme}
        className="chat-action-button"
        title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      >
        {theme === "dark" ? <Sun size={25} /> : <Moon size={25} />}
      </button>
      <button
        type="button"
        className="menu-toggle chat-action-button"
        onClick={toggleMenu}
        aria-label="Open menu"
        aria-expanded={isOpen}
      >
        <MenuIcon size={25} />
      </button>
    </div>

    {isOpen && (
      <div
        ref={dropdownRef}
        className="absolute right-3 top-[58px] z-[999] w-60 overflow-hidden rounded-2xl border border-border bg-surface p-1.5 shadow-2xl"
      >
        <ul className="m-0 list-none p-0">
          <li
            className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base text-text transition-colors hover:bg-hover-surface"
            onClick={handleProfile}
          >
            <User size={25} className="shrink-0 text-muted" /> Profile
          </li>
          <li
            className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base text-text transition-colors hover:bg-hover-surface"
            onClick={Goconstruction}
          >
            <Lock size={25} className="shrink-0 text-muted" /> Privacy
          </li>
          <li
            className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base text-text transition-colors hover:bg-hover-surface"
            onClick={GotoFriends}
          >
            <UsersRound size={25} className="shrink-0 text-muted" /> Friends
          </li>
          <li
            className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base text-text transition-colors hover:bg-hover-surface"
            onClick={Gosettings}
          >
            <Settings size={25} className="shrink-0 text-muted" /> Settings
          </li>
          <li
            className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base text-text transition-colors hover:bg-hover-surface"
            onClick={Goinvite}
          >
            <BookHeart size={25} className="shrink-0 text-muted" /> Invite Friends
          </li>
          <li
            className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base text-text transition-colors hover:bg-hover-surface"
            onClick={Goconstruction}
          >
            <Phone size={25} className="shrink-0 text-muted" /> Contact Us
          </li>
          <li
            className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base text-text transition-colors hover:bg-hover-surface"
            onClick={handleLogout}
          >
            <LogOut size={25} className="shrink-0 text-muted" /> Logout
          </li>
        </ul>
      </div>
    )}
  </header>
);
};
import React from "react";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";
import { useChatStore } from "../../store/useChatStore";
import { ContactRound, Heart, House, Search, UserRound } from "lucide-react";

const BottomNavbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { selectedUser } = useChatStore();
  const { profile } = useAuthStore();
  const hideDuringMobileChat = location.pathname === "/" && Boolean(selectedUser);

  const GoProfile = async () => {
    const User = await profile();
    if (User) {
      navigate("/profile");
    } else {
      toast.error("Something went wrong");
    }
  };

  return (
    <nav
      className={`
        app-bottom-nav fixed bottom-0 left-0 z-[999] h-[68px] w-full
        ${hideDuringMobileChat ? "max-[770px]:hidden" : ""}
        chat-bottom-nav border-t border-border
        bg-bg
      `}
    >
      <ul className="app-bottom-nav-items text-text">
        <li>
          <button type="button" onClick={() => navigate("/")} className={`app-bottom-nav-link ${location.pathname === "/" ? "app-bottom-nav-link--active" : ""}`} aria-label="Home">
            <House size={25} /><span className="text-[11px] font-medium">Home</span>
          </button>
        </li>
        <li>
          <button type="button" onClick={() => navigate("/search")} className={`app-bottom-nav-link ${location.pathname === "/search" ? "app-bottom-nav-link--active" : ""}`} aria-label="Search">
            <Search size={25} /><span className="text-[11px] font-medium">Search</span>
          </button>
        </li>
        <li>
          <button type="button" onClick={() => navigate("/construction")} className={`app-bottom-nav-link ${location.pathname === "/construction" ? "app-bottom-nav-link--active" : ""}`} aria-label="Contacts">
            <ContactRound size={25} /><span className="text-[11px] font-medium">Contacts</span>
          </button>
        </li>
        <li>
          <button type="button" onClick={() => navigate("/request-received")} className={`app-bottom-nav-link ${location.pathname === "/request-received" ? "app-bottom-nav-link--active" : ""}`} aria-label="Requests">
            <Heart size={25} /><span className="text-[11px] font-medium">Requests</span>
          </button>
        </li>
        <li>
          <button type="button" onClick={GoProfile} className={`app-bottom-nav-link ${location.pathname === "/profile" ? "app-bottom-nav-link--active" : ""}`} aria-label="Profile">
            <UserRound size={25} /><span className="text-[11px] font-medium">Profile</span>
          </button>
        </li>
      </ul>
    </nav>
  );
};

export default BottomNavbar;

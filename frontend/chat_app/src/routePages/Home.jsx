import React from "react";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

import { Navbar } from "../components/navbar/Navbar.jsx"
import BottomNavbar from "../components/bottomNav/BottomNavbar.jsx"
import { NoChatSelected } from "../components/NoChatSelected.jsx";
import ChatContainer from "../components/chatContainer/ChatContainer.jsx";
import { useChatStore } from "../store/useChatStore.js";
import { Sidebar } from "../components/sidebar/Sidebar.jsx"


import { useThemeStore } from "../store/useThemeStore";
import { useAuthStore } from "../store/useAuthStore";


export const Home = () => {
  const { selectedUser, setselectedUser, getAllunreadMessages } = useChatStore();
  const { theme } = useThemeStore();
  const location = useLocation();
  
  
  useEffect(() => {
    if (location.state?.directCall && location.state?.callerId) {
      const callerFromState = location.state?.caller;
      setselectedUser(callerFromState || location.state.callerId);
    }
  }, [location.state, setselectedUser]);

  return (
  <div className={`chat-app ${theme === "dark" ? "dark-mode" : ""} ${selectedUser ? "chat-app--conversation" : ""}`}>
    <Navbar />
    <div className={`chat-workspace ${selectedUser ? "chat-workspace--conversation" : ""}`}>
      <Sidebar />
      <main className={`chat-main ${selectedUser ? "" : "chat-main--empty"}`}>
        {!selectedUser ? <NoChatSelected /> : <ChatContainer />}
      </main>
    </div>
    <BottomNavbar />
  </div>
);
};




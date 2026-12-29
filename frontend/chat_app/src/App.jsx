import toast, { Toaster } from "react-hot-toast";
import { Home } from "./routePages/Home.jsx";
import Login from "./routePages/Login.jsx";
import { Profile } from "./routePages/Profile.jsx";
import Chatsettings from "./routePages/Settings.jsx";
import Signup from "./routePages/Signup.jsx";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuthStore } from "./store/useAuthStore.js";
import IncomingCallNotification from "./components/notification/IncomingCallNotification.jsx";
import { useEffect } from "react";
import {Search} from "./routePages/Searchpage/search.jsx";
import { RequestReceived } from "./routePages/RequestPage/requestReceived.jsx";
import { Friends } from "./routePages/friendsPage/Friends.jsx";
import { Contact } from "./routePages/Contact.jsx";
import UnderConstruction from "./components/Construction/Construction.jsx";
import OutgoingCallModal from "./components/notification/OutgoingCallModal.jsx";
import ActiveCallModal from "./components/notification/ActiveCallModal.jsx";
import { useThemeStore } from "./store/useThemeStore.js";
import { useE2ee } from "./store/useE2EEStore";


const App = () => {
  const { authUser, checkAuth, isCheckingAuth } = useAuthStore();
  const {theme} =useThemeStore();
  const { userId: e2eeUserId, clientStatus, clientError, relayStatus, relayReason } = useE2ee();

  useEffect(() => {
    checkAuth();
    keepServerAwake();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark-mode", theme === "dark");
  }, [theme]);

  useEffect(() => {
    const authUserId = String(authUser?._id || "");
    if (!authUserId || e2eeUserId !== authUserId) {
      toast.dismiss("e2ee-status");
      return;
    }

    let message;
    let statusType = "loading";
    let duration = Infinity;

    if (clientStatus === "initializing") {
      message = "Connecting encrypted messaging...";
    } else if (clientStatus === "error") {
      statusType = "error";
      message = clientError || "Encrypted messaging could not start.";
    } else if (clientStatus === "stopped") {
      statusType = "info";
      duration = 2500;
      message = "Encrypted messaging is stopped.";
    } else if (relayStatus === "connected") {
      statusType = "success";
      duration = 3000;
      message = "Encrypted messaging is connected.";
    } else if (relayStatus === "reconnecting") {
      message = relayReason
        ? `Live delivery interrupted. Reconnecting... (${relayReason})`
        : "Live delivery interrupted. Reconnecting...";
    } else if (relayStatus === "connecting") {
      message = "Encrypted messaging is ready; syncing pending messages...";
    } else {
      message = "Encrypted messaging is ready; live delivery is stopped.";
    }

    toast.custom(
      () => (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-1/2 z-[10000] flex w-[min(90vw,28rem)] -translate-x-1/2 -translate-y-1/2 items-center gap-3 rounded-xl border border-white/20 bg-gray-900 px-5 py-4 text-white shadow-2xl"
        >
          <span
            className={`text-xl ${
              statusType === "error"
                ? "text-red-400"
                : statusType === "success"
                  ? "text-green-400"
                  : "text-amber-300"
            } ${statusType === "loading" ? "animate-spin" : ""}`}
            aria-hidden="true"
          >
            {statusType === "success" ? "✓" : statusType === "error" ? "!" : "⟳"}
          </span>
          <span className="text-sm font-medium">{message}</span>
        </div>
      ),
      {
        id: "e2ee-status",
        duration,
        position: "top-center",
      }
    );
  }, [authUser?._id, e2eeUserId, clientStatus, clientError, relayStatus, relayReason]);
  
  const keepServerAwake = () => {
    setInterval(() => {
      fetch('https://privex-1.onrender.com/ping')
        .then(() => console.log('Ping successful at', new Date().toLocaleTimeString()))
        .catch(err => console.error('Ping error:', err));
    }, 5 * 60 * 1000);  
  };

  if (isCheckingAuth && !authUser) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <div className="flex w-52 flex-col gap-4">
          <div className="skeleton h-32 w-full"></div>
          <div className="skeleton h-4 w-28"></div>
          <div className="skeleton h-4 w-full"></div>
          <div className="skeleton h-4 w-full"></div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <ActiveCallModal />
      <IncomingCallNotification />
      <OutgoingCallModal />
       <Toaster 
        position="top-center" 
        reverseOrder={false}
        toastOptions={{
        
          duration: 2000,
          style: {
            background: 'linear-gradient(135deg, #ffb870, #f8f8f8, #88c9a1)',
            color: '#333',
            fontWeight: '500',
            borderRadius: '8px',
            boxShadow: '0 3px 10px rgba(0, 0, 0, 0.1)',
          },
         
          success: {
            style: {
              background: 'linear-gradient(135deg, #ffb870, #f8f8f8, #88c9a1)',
              color: '#333',
              fontWeight: '500',
              border: '1px solid rgba(136, 201, 161, 0.6)',
            },
            iconTheme: {
              primary: '#2e7d32',
              secondary: '#fff',
            },
          },
          error: {
            style: {
              background: 'linear-gradient(135deg, #ffb870, #f8f8f8, #88c9a1)',
              color: '#333',
              fontWeight: '500',
              border: '1px solid rgba(255, 184, 112, 0.6)',
            },
            iconTheme: {
              primary: '#c75a00',
              secondary: '#fff',
            },
          },
          loading: {
            style: {
              background: 'linear-gradient(135deg, #ffb870, #f8f8f8, #88c9a1)',
              color: '#333',
              fontWeight: '500',
            },
          },
        }}
      />
      <Routes>
        <Route path="/" element={authUser ? <Home /> : <Navigate to="/login" />} />
        <Route path="/signup" element={!authUser ? <Signup /> : <Navigate to="/" />} />
        <Route path="/login" element={!authUser ? <Login /> : <Navigate to="/" />} />
        <Route path="/profile" element={authUser ? <Profile /> : <Navigate to="/" />} />
        <Route path="/settings" element={authUser ? <Chatsettings /> : <Navigate to="/login" />} />
        <Route path="/search" element={authUser ?<Search />:<Navigate to="/login"/>} />
        <Route path="/request-received" element={<RequestReceived />} />
        <Route path="/friends" element={<Friends />} />
        <Route path="/contact" element={authUser ? <Contact /> : <Navigate to="/login" />} />
        <Route path="/construction" element={<UnderConstruction />} />
      </Routes>
    </div>
  );
};

export default App;


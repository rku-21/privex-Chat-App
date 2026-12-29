import React, { useEffect, useState } from "react";
import {
  LoaderCircle,
  Mic,
  MicOff,
  PhoneOff,
  Video,
  VideoOff,
} from "lucide-react";
import { useCallStore } from "../../store/useCallStore";
import { useChatStore } from "../../store/useChatStore";
import { useAuthStore } from "../../store/useAuthStore";

const OutgoingCallModal = () => {
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const {
    callType,
    isMuted,
    isInitiating,
    isCallAccepted,
    onCallWithWhom,
    toggleMute,
    toggleVideo,
  } = useCallStore();
  const { selectedUser, friends, Users, searchResults } = useChatStore();

  useEffect(() => {
    if (!isCallAccepted) {
      setCallDuration(0);
      return undefined;
    }
    const timer = setInterval(() => setCallDuration((duration) => duration + 1), 1000);
    return () => clearInterval(timer);
  }, [isCallAccepted]);

  useEffect(() => {
    setIsVideoOff(false);
  }, [callType, isInitiating]);

  if (!isInitiating || !selectedUser) return null;

  const selectedUserId = typeof selectedUser === "string" ? selectedUser : selectedUser?._id;
  const selectedUserObj = typeof selectedUser === "object" ? selectedUser : null;
  const resolvedUser =
    selectedUserObj ||
    friends.find((friend) => friend._id === selectedUserId) ||
    Users.find((user) => user._id === selectedUserId) ||
    searchResults.find((user) => user._id === selectedUserId);
  const callee = {
    fullname: resolvedUser?.fullname || onCallWithWhom?.fullname || "Unknown User",
    profilePicture: resolvedUser?.profilePicture || onCallWithWhom?.profilePicture || "/avatar.png",
  };
  const formatDuration = (seconds) =>
    `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  const handleEndCall = () => {
    const callStore = useCallStore.getState();
    const socket = useAuthStore.getState().socket;
    if (callStore.isCallAccepted) {
      callStore.endCall();
      return;
    }

    if (socket && callStore.currentCallId) {
      socket.emit("cancel-call", { callId: callStore.currentCallId });
    }
    callStore.handleCallEnded();
  };

  const toggleCamera = () => {
    const nextState = !isVideoOff;
    setIsVideoOff(nextState);
    toggleVideo(nextState);
  };

  const controls = (
    <div className="call-controls">
      <button
        type="button"
        onClick={toggleMute}
        className={`call-control-button ${isMuted ? "call-control-button--active" : ""}`}
        aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
        title={isMuted ? "Unmute" : "Mute"}
      >
        {isMuted ? <MicOff size={22} /> : <Mic size={22} />}
      </button>
      <button
        type="button"
        onClick={handleEndCall}
        className="call-end-button"
        aria-label="End call"
        title="End call"
      >
        <PhoneOff size={23} />
      </button>
      {callType === "video" && (
        <button
          type="button"
          onClick={toggleCamera}
          className={`call-control-button ${isVideoOff ? "call-control-button--active" : ""}`}
          aria-label={isVideoOff ? "Turn camera on" : "Turn camera off"}
          title={isVideoOff ? "Turn camera on" : "Turn camera off"}
        >
          {isVideoOff ? <VideoOff size={22} /> : <Video size={22} />}
        </button>
      )}
    </div>
  );

  return (
    <div className={`call-overlay ${callType === "video" ? "call-overlay--video" : ""}`} role="dialog" aria-label={`${callType} call`}>
      {callType === "video" ? (
        <>
          <video
            ref={(element) => {
              const stream = useCallStore.getState().remoteStream;
              if (element && stream && element.srcObject !== stream) {
                element.srcObject = stream;
                element.play().catch((error) => console.error("Remote video play error:", error));
              }
            }}
            autoPlay
            playsInline
            className="call-remote-video"
            aria-label="Remote video"
          />
          <div className="call-video-topbar">
            <div className="call-person">
              <img src={callee.profilePicture} alt="" className="call-person-avatar" />
              <div>
                <p className="call-person-name">{callee.fullname}</p>
                <p className="call-person-status">
                  {isCallAccepted ? formatDuration(callDuration) : "Calling..."}
                </p>
              </div>
            </div>
          </div>
          <div className="call-local-preview">
            <video
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
              aria-label="Your camera preview"
              ref={(element) => {
                const stream = useCallStore.getState().localStream;
                if (element && stream && element.srcObject !== stream) {
                  element.srcObject = stream;
                }
              }}
            />
            {isVideoOff && (
              <div className="call-camera-off">
                <VideoOff size={24} />
                <span>Camera off</span>
              </div>
            )}
          </div>
          {controls}
        </>
      ) : (
        <div className="call-audio-card">
          <div className="call-connected-indicator">
            <span className="call-indicator-pulse" />
            {isCallAccepted ? "Encrypted call in progress" : "Calling"}
          </div>
          <div className="call-avatar-wrap">
            <img src={callee.profilePicture} alt={callee.fullname} className="call-audio-avatar" />
            {!isCallAccepted && <span className="call-ring-orbit" />}
          </div>
          <h2 className="call-audio-name">{callee.fullname}</h2>
          <p className="call-duration">
            {isCallAccepted ? formatDuration(callDuration) : "Waiting for them to answer"}
          </p>
          {controls}
        </div>
      )}
    </div>
  );
};

export default OutgoingCallModal;

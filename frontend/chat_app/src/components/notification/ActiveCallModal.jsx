import React, { useEffect, useState } from "react";
import {
  Mic,
  MicOff,
  PhoneOff,
  Video,
  VideoOff,
} from "lucide-react";
import { useCallStore } from "../../store/useCallStore";

const ActiveCallModal = () => {
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const {
    callType,
    isMuted,
    localStream,
    remoteStream,
    endCall,
    isCallAccepted,
    onCallWithWhom,
    toggleMute,
    toggleVideo,
  } = useCallStore();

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
  }, [callType, isCallAccepted]);

  if (!isCallAccepted) return null;

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const toggleCamera = () => {
    const nextState = !isVideoOff;
    setIsVideoOff(nextState);
    toggleVideo(nextState);
  };

  const remoteVideo = (
    <video
      ref={(element) => {
        if (element && remoteStream && element.srcObject !== remoteStream) {
          element.srcObject = remoteStream;
          element.play().catch((error) => console.error("Remote video play error:", error));
        }
      }}
      autoPlay
      playsInline
      className="call-remote-video"
      aria-label="Remote video"
    />
  );

  const localVideo = (
    <video
      ref={(element) => {
        if (element && localStream && element.srcObject !== localStream) {
          element.srcObject = localStream;
        }
      }}
      autoPlay
      muted
      playsInline
      className="h-full w-full object-cover"
      aria-label="Your camera preview"
    />
  );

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
        onClick={endCall}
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

  if (callType === "video") {
    return (
      <div className="call-overlay call-overlay--video" role="dialog" aria-label="Video call">
        {remoteVideo}
        <div className="call-video-topbar">
          <div className="call-person">
            <img
              src={onCallWithWhom?.profilePicture || "/avatar.png"}
              alt=""
              className="call-person-avatar"
            />
            <div>
              <p className="call-person-name">{onCallWithWhom?.fullname || "Privex call"}</p>
              <p className="call-person-status">{formatDuration(callDuration)}</p>
            </div>
          </div>
        </div>
        <div className="call-local-preview">
          {localVideo}
          {isVideoOff && (
            <div className="call-camera-off">
              <VideoOff size={24} />
              <span>Camera off</span>
            </div>
          )}
        </div>
        {controls}
      </div>
    );
  }

  return (
    <div className="call-overlay" role="dialog" aria-label="Audio call">
      <audio
        ref={(element) => {
          if (element && remoteStream && element.srcObject !== remoteStream) {
            element.srcObject = remoteStream;
            element.play().catch((error) => console.error("Remote audio play error:", error));
          }
        }}
        autoPlay
        playsInline
      />
      <div className="call-audio-card">
        <div className="call-connected-indicator">
          <span />
          Encrypted call in progress
        </div>
        <img
          src={onCallWithWhom?.profilePicture || "/avatar.png"}
          alt={onCallWithWhom?.fullname || "Call participant"}
          className="call-audio-avatar"
        />
        <h2 className="call-audio-name">{onCallWithWhom?.fullname || "Privex call"}</h2>
        <p className="call-duration">{formatDuration(callDuration)}</p>
        {controls}
      </div>
    </div>
  );
};

export default ActiveCallModal;

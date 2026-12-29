import React, { useRef, useEffect, useState } from "react";
import { Send, Phone, Video, Paperclip, X, Check, LoaderCircle, CircleX, Clock, ArrowLeft, LockKeyhole } from "lucide-react";
import { useChatStore } from "../../store/useChatStore";
import { useQueryPagination } from "../../store/useQueryPagination";
import { useAuthStore } from "../../store/useAuthStore";
import { formatMessageTime } from "../../lib/utlis";
import toast from "react-hot-toast";
import MessageSkeleton from "../../Skeleton/MessagesSkelton";
import { useCallStore } from "../../store/useCallStore";
import { axiosInstance } from "../../lib/axios";
import Menu from "../Menu.jsx";

const ChatContainer = () => {
  const { authUser, onlineUsers, socket, UserStatus } = useAuthStore();
  const { initiateCall } = useCallStore();
  const { selectedUser, sendMessages, setselectedUser } = useChatStore();
  const { messages, getMessages, isMessagesLoding } = useQueryPagination();

  const [text, setText] = useState("");
  const [imagePreview, setImagePreview] = useState(null);
  const [isTyping, setIsTyping] = useState(false);

  const [showMenu, setShowMenu] = useState(false);
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 });
  const [menuMessage, setMenuMessage] = useState(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
  const MAX_VIDOE_SIZE = 10 * 1024 * 1024;

  const userId = typeof selectedUser === "string" ? selectedUser : selectedUser?._id;

  const isOnline =
    (typeof selectedUser !== "string" && selectedUser?.fullname === "Privex Bot") ||
    onlineUsers?.includes(userId);

  const selectedUserStatus =
    selectedUser?.fullname === "Privex Bot"
      ? "Online"
      : UserStatus?.[userId] === "typing" && isOnline
        ? "Typing..."
        : isOnline
          ? "Online"
          : "Offline";

  // scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // fetch messages when chat changes
  useEffect(() => {
    if (!userId) return;
    getMessages(userId);
  }, [userId, getMessages]);

  // mark as read when chat opens
  useEffect(() => {
    if (!userId) return;

    const markMessagesAsRead = async () => {
      try {
        await axiosInstance.post(`/messages/${userId}/read`);
      } catch (error) {
        console.error("Error marking messages as read:", error);
      }
    };

    markMessagesAsRead();
  }, [userId]);

  // cleanup typing on unmount / chat change
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (socket && isTyping && authUser && userId) {
        socket.emit("stopTyping", { typerUserId: authUser._id, receiverUserId: userId });
      }
    };
  }, [socket, isTyping, authUser, userId]);

  // close context menu on outside click
  useEffect(() => {
    if (!showMenu) return;

    const handleClickOutside = () => {
      setShowMenu(false);
      setMenuMessage(null);
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [showMenu]);

  const handleAudioCall = () => {
    if (!selectedUser) return toast.error("Please select a user first.");
    if (!isOnline) return toast.error("User is offline.");

    toast.success("Starting audio call");
    initiateCall(userId, "audio");
  };

  const handleVideoCall = () => {
    if (!selectedUser) return toast.error("Please select a user first.");
    if (!isOnline) return toast.error("User is offline.");

    toast.success("Starting video call");
    initiateCall(userId, "video");
  };

  const handleCloseChat = () => {
    setselectedUser(null);
  };
  
  const sizeExceed=(file)=>{
    return file?.size > 10 * 1024 * 1024;
  }

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if(sizeExceed(file)){
      toast.error("file size cannot be more than 10mb");
      return;
    }

//     // Example of what `file` looks like in the browser console:
// File {
//   name: "vacation_photo.png",   // File name on disk
//   size: 1548290,                // Exact size in BYTES (~1.48 MB)
//   type: "image/png",            // MIME type detected by browser
//   lastModified: 1734931200000   // Timestamp when file was last edited
// }


    const isImage = file.type?.startsWith("image/");
    const isVideo = file.type?.startsWith("video/");
    if (!isImage && !isVideo) {
      toast.error("Please select an image or video file");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    
    reader.onloadend = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim() && !imagePreview) return;
    let fileType = null;
    if (imagePreview) {
      fileType = imagePreview.startsWith("data:video/") ? "video" : "image";
    }

    try {
      const payload = { text: text.trim() };
      if (imagePreview && fileType) payload[fileType] = imagePreview;
      await sendMessages(payload);
      if (socket && isTyping && authUser && userId) {
        socket.emit("stopTyping", { typerUserId: authUser._id, receiverUserId: userId });
      }
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      setIsTyping(false);
      setText("");
      setImagePreview(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      console.error("Failed to send message");
      toast.error(error?.message || "Failed to send message!");
    }
  };

  const handleChange = (e) => {
    setText(e.target.value);

    if (!socket || !authUser || !userId) return;

    if (!isTyping) {
      socket.emit("typing", { typerUserId: authUser._id, receiverUserId: userId });
      setIsTyping(true);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("stopTyping", { typerUserId: authUser._id, receiverUserId: userId });
      setIsTyping(false);
    }, 3000);
  };

  const openContextMenu = (e, message) => {
    e.preventDefault();
    setMenuPos({ x: e.clientX, y: e.clientY });
    setMenuMessage(message);
    setShowMenu(true);
  };

  const handleDeleteClick = () => {
    setShowMenu(false);
    if (menuMessage) {
      setShowDeleteDialog(true);
    }
  };

  const confirmDelete = async () => {
    if (!menuMessage) return;
    try {
      await axiosInstance.delete(`/messages/${menuMessage._id}`);
      useQueryPagination.setState((state) => ({
        messages: state.messages.filter((m) => m._id !== menuMessage._id),
      }));
      toast.success("Message deleted");
    } catch (err) {
      console.error("Failed to delete message", err);
      toast.error("Failed to delete message");
    } finally {
      setShowDeleteDialog(false);
      setMenuMessage(null);
    }
  };

  const handleCopyMessage = () => {
    if (!menuMessage?.text) return;
    navigator.clipboard.writeText(menuMessage.text).then(() => {
      toast.success("Message copied");
    });
    setShowMenu(false);
  };

  const handleEditMessage = () => {
    // placeholder for future edit logic
    setShowMenu(false);
  };

  if (isMessagesLoding) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-surface">
        <MessageSkeleton />
      </div>
    );
  }

  if (!selectedUser) {
    return (
      <div className="chat-empty-state">
        <p className="text-lg font-semibold text-muted">
          Select a chat to start messaging
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
      {showMenu && (
        <Menu
          x={menuPos.x}
          y={menuPos.y}
          onEdit={handleEditMessage}
          onCopy={handleCopyMessage}
          onDelete={handleDeleteClick}
        />
      )}

      <header className="chat-conversation-header">
        <div className="flex w-full items-center justify-between">
          <div className="flex min-w-0 items-center gap-3 md:gap-4">
            <button
              type="button"
              onClick={handleCloseChat}
              className="chat-action-button min-[771px]:hidden"
              title="Back to conversations"
              aria-label="Back to conversations"
            >
              <ArrowLeft size={21} />
            </button>
            <div className="relative shrink-0">
              <img
                src={selectedUser?.profilePicture || "/avatar.png"}
                alt={selectedUser?.fullname}
                className="chat-contact-avatar h-11 w-11 rounded-full object-cover"
              />
              {isOnline && (
                <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-[3px] border-surface bg-emerald-500" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[15px] font-semibold tracking-tight text-text md:text-base">
                {selectedUser?.fullname}
              </h2>
              <p className={`mt-0.5 flex items-center gap-1.5 text-xs font-medium ${
                selectedUserStatus === "Offline" ? "text-muted" : "text-emerald-500"
              }`}>
                {selectedUserStatus !== "Offline" && (
                  <span className={`h-1.5 w-1.5 rounded-full bg-current ${selectedUserStatus === "Typing..." ? "animate-pulse" : ""}`} />
                )}
                {selectedUserStatus}
              </p>
            </div>
          </div>

          <div className="ml-2 flex shrink-0 items-center gap-1 md:gap-2">
            <button
              className="chat-action-button"
              onClick={handleAudioCall}
              disabled={!isOnline}
              title="Audio Call"
              aria-label="Start audio call"
            >
              <Phone size={20} />
            </button>

            <button
              className="chat-action-button"
              onClick={handleVideoCall}
              disabled={!isOnline}
              title="Video Call"
              aria-label="Start video call"
            >
              <Video size={20} />
            </button>

            <button
              className="chat-action-button hidden min-[771px]:grid"
              onClick={handleCloseChat}
              title="Close chat"
              aria-label="Close chat"
            >
              <CircleX size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* MESSAGES */}
      <div
        className={`chat-messages ${
          imagePreview ? "chat-messages--preview overflow-hidden" : "overflow-y-auto"
        }`}
      >
        {imagePreview ? (
          <div className="relative w-full h-full flex items-center justify-center">
            {imagePreview.startsWith("data:video/") ? (
              <video controls className="w-full h-full bg-black" src={imagePreview} />
            ) : (
              <img
                src={imagePreview}
                alt="Preview"
                className="w-full h-full object-contain"
              />
            )}

            <button
              onClick={removeImage}
              className="chat-action-button absolute right-4 top-4 bg-surface"
              type="button"
              aria-label="Remove attachment"
            >
              <X className="size-5" />
            </button>
          </div>
        ) : (
          <>
            <div className="my-3 flex justify-center">
              <div role="note" className="chat-encryption-note">
                <LockKeyhole size={13} aria-hidden="true" />
                Text messages are end-to-end encrypted.
              </div>
            </div>
            {messages.map((message) => {
              const isOwnMessage = message.senderId === authUser._id;

              return (
              <div
                key={message._id}
                onContextMenu={(e) => openContextMenu(e, message)}
                className={`flex break-words ${isOwnMessage ? "justify-end" : "justify-start"}`}
              >
              <div
                className={`chat-bubble group ${
                  isOwnMessage
                    ? "chat-bubble--outgoing"
                    : "chat-bubble--incoming"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`chat-bubble-tail ${
                    isOwnMessage ? "chat-bubble-tail--outgoing" : "chat-bubble-tail--incoming"
                  }`}
                />

                  {message.image && (
                    <div className="relative">
                      <img
                        src={message.image}
                        alt="Attachment"
                        className={`rounded-lg mb-2 max-h-64 object-cover transition-all duration-300 ${
                          message.status === "sending" ? "blur-sm opacity-30" : ""
                        }`}
                      />

                      {message.status === "sending" && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-lg">
                          <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        </div>
                      )}

                      {message.status === "failed" && (
                        <div className="absolute inset-0 flex items-center justify-center bg-red-500/40 rounded-lg">
                          <span className="text-white text-xl font-bold">❌</span>
                        </div>
                      )}
                    </div>
                  )}

                  {message.video && (
                    <div className="relative">
                      <video
                        controls
                        src={message.video}
                        className={`rounded-lg mb-2 max-h-64 w-full bg-black transition-all duration-300 ${
                          message.status === "sending" ? "blur-sm opacity-30" : ""
                        }`}
                      />

                      {message.status === "sending" && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-lg">
                          <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        </div>
                      )}

                      {message.status === "failed" && (
                        <div className="absolute inset-0 flex items-center justify-center bg-red-500/40 rounded-lg">
                          <span className="text-white text-xl font-bold">❌</span>
                        </div>
                      )}
                    </div>
                  )}

                  {message.text && <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.text}</p>}

                  <div
                    className={`flex items-center justify-end mt-2 space-x-1 ${
                      isOwnMessage ? "text-white/75" : "text-muted"
                    }`}
                  >
                    {isOwnMessage && message.status === "sending" && (
                      <LoaderCircle className="w-3 h-3 animate-spin opacity-80" />
                    )}
                    {isOwnMessage && message.status === "queued" && (
                      <Clock
                        className="w-3 h-3 opacity-80"
                        aria-label="Waiting to send"
                        title="Waiting for encrypted messaging to be ready"
                      />
                    )}
                    {isOwnMessage && message.status === "sent" && (
                      <Check className="w-3.5 h-3.5 opacity-90" />
                    )}
                    {isOwnMessage && message.status === "seen" && (
                      <div className="flex -space-x-2">
                        <Check className="w-3.5 h-3.5 opacity-90" />
                        <Check className="w-3.5 h-3.5 text-white opacity-90" />
                      </div>
                    )}
                    {isOwnMessage && message.status === "failed" && (
                      <CircleX
                        className="w-3.5 h-3.5 text-red-300"
                        aria-label="Message failed"
                        title={message.deliveryError || "Message could not be sent"}
                      />
                    )}
                    <span className="text-[10px] opacity-80">{formatMessageTime(message.createdAt)}</span>
                  </div>
                </div>
              </div>
              );
            })}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Delete confirmation dialog */}
      {showDeleteDialog && menuMessage && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-black/40 z-[9998]"
          onClick={() => setShowDeleteDialog(false)}
        >
          <div
            className="min-w-[280px] rounded-2xl border border-border bg-surface p-5 text-text shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mb-4 text-sm">Delete this message for you?</p>
            <div className="flex justify-end space-x-2">
              <button
                className="rounded-xl border border-border px-3 py-2 text-sm text-muted transition-colors hover:bg-hover-surface"
                onClick={() => setShowDeleteDialog(false)}
              >
                Cancel
              </button>
              <button
                className="rounded-xl bg-red-500 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-red-600"
                onClick={confirmDelete}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* input block */}
      <div className="chat-composer">
        <form onSubmit={handleSendMessage} className="chat-composer-form">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="chat-action-button"
            title="Attach a photo or video"
            aria-label="Attach a photo or video"
          >
            <Paperclip className="h-[18px] w-[18px]" />
          </button>
          <input
            type="file"
            accept="image/*,video/*"
            className="hidden hover:bg-hover-surface"
            ref={fileInputRef}
            onChange={handleImageChange}
          />

          <div className="relative min-w-0 flex-1">
            <textarea
              value={text}
              onChange={handleChange}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (text.trim() || imagePreview) handleSendMessage(e);
                }
              }}
              placeholder="Type a message..."
              className="chat-composer-input"
              aria-label="Write a message"
              rows="1"
            />

            <button
              type="submit"
              disabled={!text.trim() && !imagePreview}
              className="chat-send-button"
              aria-label="Send message"
            >
              <Send className="h-[17px] w-[17px]" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChatContainer;

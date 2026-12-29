// the best thing is always think in terms of the authUser and make state in keeping in mind that you are making the state for him alone ,, now what can be state ok 
import {create} from "zustand"
import toast from "react-hot-toast"
import { showMessageToast } from "../components/notification/messageNotification.jsx"

import { axiosInstance } from "../lib/axios"
import {useAuthStore} from "./useAuthStore"
import { useQueryPagination } from "./useQueryPagination"
import { sendE2EEText, onDecryptedMessage } from "../crypto/e2ee/keyManager";
import {
  getQueuedOutgoingText,
  removeQueuedOutgoingText,
  saveQueuedOutgoingText,
} from "../crypto/e2ee/outgoingQueue";
import { useE2ee } from "./useE2EEStore";

let outgoingFlushPromise = null;
let outgoingFlushUserId = null;
let outgoingRetryTimer = null;
let outgoingRetryAt = 0;

const createClientMessageId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

const errorMessage = (error) =>
  error?.response?.data?.message || error?.message || "Message delivery failed";

const isRetryableDeliveryError = (error) => {
  const visited = new Set();
  const inspect = (value) => {
    if (!value || typeof value !== "object" || visited.has(value)) return false;
    visited.add(value);

    const status = Number(value.response?.status);
    if (status) return status === 401 || status === 408 || status === 425 || status === 429 || status >= 500;

    if (
      (value.isAxiosError && !value.response) ||
      ["ERR_NETWORK", "ECONNABORTED", "ETIMEDOUT", "ECONNRESET"].includes(value.code)
    ) {
      return true;
    }

    return inspect(value.cause) || inspect(value.context?.originalError);
  };

  return inspect(error);
};

const updateQueuedMessage = (clientMessageId, updates) => {
  useQueryPagination.setState((state) => ({
    messages: state.messages.map((message) =>
      message.clientMessageId === clientMessageId
        ? { ...message, ...updates }
        : message
    ),
  }));
};

const scheduleOutgoingRetry = (delay) => {
  if (typeof window === "undefined") return;
  const retryAt = Date.now() + delay;
  if (outgoingRetryTimer && outgoingRetryAt <= retryAt) return;
  if (outgoingRetryTimer) clearTimeout(outgoingRetryTimer);
  outgoingRetryAt = retryAt;
  outgoingRetryTimer = setTimeout(() => {
    outgoingRetryTimer = null;
    outgoingRetryAt = 0;
    const { userId, clientStatus } = useE2ee.getState();
    if (userId && clientStatus === "ready") {
      void useChatStore.getState().flushQueuedMessages(userId).catch((error) => {
        console.error("Could not retry queued E2EE messages", error);
      });
    }
  }, delay);
};

const reportOutboxError = (error) => {
  console.error("Could not process the E2EE outbox", error);
  toast.error("Could not process pending encrypted messages");
};



const appendUniqueMessage = (messages, newMessage) => {
  if (messages.some((message) => message._id === newMessage._id)) {
    return messages;
  }
  return [...messages, newMessage];
};

const mergeDecryptedMessage = (messages, decryptedMessage) => {
  const timestamp = Number(decryptedMessage.clientTimestamp);
  const existingIndex = messages.findIndex((message) =>
    String(message._id) === String(decryptedMessage._id) ||
    (
      message.encryptionKind === "e2ee" &&
      message.chatId === decryptedMessage.chatId &&
      String(message.senderId) === String(decryptedMessage.senderId) &&
      Number(message.clientTimestamp) === timestamp
    )
  );
  if (existingIndex < 0) return [...messages, decryptedMessage];

  return messages.map((message, index) => index === existingIndex
    ? {
        ...message,
        ...decryptedMessage,
        _id: message._id,
        status: message.status === "seen" ? "seen" : decryptedMessage.status,
      }
    : message
  );
};

onDecryptedMessage((message) => {
  const authUser = useAuthStore.getState().authUser;
  if (!authUser?._id) return;
  const chatId = [String(authUser._id), String(message.senderId)].sort().join("_");
  const decryptedMessage = {
    _id: message.messageId,
    senderId: message.senderId,
    receiverId: authUser._id,
    chatId,
    text: message.plaintext,
    clientTimestamp: Number(message.timestamp),
    encryptionKind: "e2ee",
    status: "delivered",
    createdAt: new Date(message.receivedAt || message.timestamp || Date.now()).toISOString(),
  };
  const selectedUser = useChatStore.getState().selectedUser;
  const selectedUserId = typeof selectedUser === "string" ? selectedUser : selectedUser?._id;
  const isCurrentChatOpen = selectedUserId && chatId === [String(authUser._id), String(selectedUserId)].sort().join("_");
  if (isCurrentChatOpen) {
    useQueryPagination.setState((state) => ({
      messages: mergeDecryptedMessage(state.messages, decryptedMessage),
    }));
    axiosInstance.post(`/messages/${message.senderId}/read`, { seenAt: Date.now() }).catch(() => {});
  } else {
    useChatStore.setState((state) => ({
      unreadCounts: {
        ...state.unreadCounts,
        [message.senderId]: (state.unreadCounts?.[message.senderId] || 0) + 1,
      },
    }));
  }
});

export const useChatStore=create((set,get)=>({
    unreadCounts: {},  
    ackedMessageIds: {},
    selectedUser:null,
    isMessagesLoding:false,

    sendMessages: async (messageData) => {
      const { selectedUser } = get();
      const authUser = useAuthStore.getState().authUser;
        const selectedUserId = typeof selectedUser === "string" ? selectedUser : selectedUser?._id;
        if (!authUser?._id || !selectedUserId) {
        throw new Error("Select a chat and sign in before sending a message");
      }

      const image = messageData?.image ?? null;
      const video = messageData?.video ?? null;
      if (image || video || messageData?.media) {
        throw new Error("Encrypted image and video messages are not supported yet");
      }

      const text = String(messageData?.text || "").trim();
      if (!text) return;

      const userId = String(authUser._id);
      const recipientUserId = String(selectedUserId);
      const chatId = [userId, recipientUserId].sort().join("_");
      const clientMessageId = createClientMessageId();
      const createdAt = new Date().toISOString();
      const queuedMessage = {
        clientMessageId,
        userId,
        recipientUserId,
        conversationId: chatId,
        text,
        createdAt,
        status: "queued",
        attempts: 0,
        nextAttemptAt: 0,
        lastError: null,
      };

      await saveQueuedOutgoingText(queuedMessage);
      useQueryPagination.setState((state) => ({
        messages: [
          ...state.messages,
          {
            _id: `queued-${clientMessageId}`,
            clientMessageId,
            senderId: userId,
            receiverId: recipientUserId,
            chatId,
            text,
            encryptionKind: "e2ee",
            status: "queued",
            createdAt,
          },
        ],
      }));

      void get().flushQueuedMessages(userId).catch(reportOutboxError);
    },

    flushQueuedMessages: async (requestedUserId) => {
      const currentAuthUserId = String(useAuthStore.getState().authUser?._id || "");
      const userId = String(requestedUserId || currentAuthUserId);
      if (!userId || userId !== currentAuthUserId) return;

      const e2eeState = useE2ee.getState();
      if (e2eeState.userId !== userId || e2eeState.clientStatus !== "ready") return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;

      if (outgoingFlushPromise) {
        if (outgoingFlushUserId === userId) return outgoingFlushPromise;
        await outgoingFlushPromise;
        return get().flushQueuedMessages(userId);
      }

      const flush = async () => {
        const queuedMessages = await getQueuedOutgoingText(userId);
        for (const queuedMessage of queuedMessages) {
          if (queuedMessage.status !== "queued") continue;
          if (queuedMessage.nextAttemptAt > Date.now()) {
            scheduleOutgoingRetry(queuedMessage.nextAttemptAt - Date.now());
            break;
          }

          const latestAuthUserId = String(useAuthStore.getState().authUser?._id || "");
          const latestE2EEState = useE2ee.getState();
          if (
            latestAuthUserId !== userId ||
            latestE2EEState.userId !== userId ||
            latestE2EEState.clientStatus !== "ready"
          ) {
            break;
          }

          updateQueuedMessage(queuedMessage.clientMessageId, { status: "sending" });
          let result;
          try {
            result = await sendE2EEText(
              userId,
              queuedMessage.recipientUserId,
              queuedMessage.conversationId,
              queuedMessage.text,
              queuedMessage.clientMessageId
            );
          } catch (error) {
            const message = errorMessage(error);
            if (isRetryableDeliveryError(error)) {
              const attempts = queuedMessage.attempts + 1;
              const retryDelay = Math.min(30000, 1000 * (2 ** Math.min(attempts - 1, 5)));
              updateQueuedMessage(queuedMessage.clientMessageId, {
                status: "queued",
                deliveryError: message,
              });
              scheduleOutgoingRetry(retryDelay);
              await saveQueuedOutgoingText({
                ...queuedMessage,
                attempts,
                nextAttemptAt: Date.now() + retryDelay,
                lastError: message,
              });
              break;
            }

            updateQueuedMessage(queuedMessage.clientMessageId, {
              status: "failed",
              deliveryError: message,
            });
            await saveQueuedOutgoingText({
              ...queuedMessage,
              status: "failed",
              lastError: message,
            });
            continue;
          }

          try {
            await removeQueuedOutgoingText(queuedMessage.clientMessageId);
          } catch (error) {
            const attempts = queuedMessage.attempts + 1;
            const retryDelay = Math.min(30000, 1000 * (2 ** Math.min(attempts - 1, 5)));
            updateQueuedMessage(queuedMessage.clientMessageId, { status: "queued" });
            scheduleOutgoingRetry(retryDelay);
            console.error("Sent message but could not remove it from the local outbox", error);
            break;
          }

          useQueryPagination.setState((state) => ({
            messages: state.messages.map((message) =>
              message.clientMessageId === queuedMessage.clientMessageId
                ? {
                    ...message,
                    _id: String(result.messageId || message._id),
                    status: "sent",
                    encryptionKind: "e2ee",
                    deliveryError: null,
                  }
                : message
            ),
          }));
        }
      };

      outgoingFlushUserId = userId;
      outgoingFlushPromise = flush();
      try {
        await outgoingFlushPromise;
      } finally {
        outgoingFlushPromise = null;
        outgoingFlushUserId = null;
      }
    },
  // authUser subscribing to the messages 
  SubscribeToMessages: () => {
   const socket = useAuthStore.getState().socket;
    if (!socket) {
        return;
    }
   
    socket.off("newMessage");
    socket.off("message-sent-Ack");

    // listen for the new messages 
    socket.on("newMessage", (newMessage) => {
      console.log(`latency in ms is ${Date.now()-newMessage.sendAt}`);
     
      const { selectedUser } = get();

      //just for the safety wheater the user is online or not 
      const currentUserId = String(useAuthStore.getState().authUser?._id || "");
      
      if (!currentUserId) {
       
        return;
      }

      // is the currentUserid match any then user is involve in this message 
      const [userId1, userId2] = (newMessage.chatId || "").split("_");
      const isMessageForMe = userId1 === currentUserId || userId2 === currentUserId;
     
      
      // if the user is not involve in this message just return 
      if (!isMessageForMe) {
        return;
      }

      // get teh sendrId & check currentUser is sender ?? 
      const messageSenderId = String(newMessage.senderId);
      const isFromMe = messageSenderId === currentUserId;
     

      // get the selecteduserId
      const selectedUserId = typeof selectedUser === "string" ? selectedUser : selectedUser?._id;

      
      // check is chat open between the users 
      const isCurrentChatOpen =
        !!selectedUserId &&
        [currentUserId, String(selectedUserId)].sort().join("_") === newMessage.chatId;
      
      

      // if current chat open add message to current chat uniquely 
      if (isCurrentChatOpen) {
        
        useQueryPagination.setState((state) => ({
          messages: appendUniqueMessage(state.messages, newMessage),
        }));
        
        // as chat is open mark the message is read instantly (this can be bottleneck)

        if (!isFromMe) {
          const seenAt=Date.now();
         
          axiosInstance.post(`/messages/${messageSenderId}/read`,{seenAt})
            .catch(err => console.error("Error marking message as read:", err));
        }
        return;
      }
      

      //now the case that chat is not open 
      // if the chat not open and some one send message to me increase the count for that particular user , also show enrichedMessage
      if (!isFromMe && !isCurrentChatOpen) {
       
        // Look up sender's fullname from friends list
        const friends = useQueryPagination.getState().friends || [];
       
        const senderFriend = friends.find((friend) => String(friend._id) === messageSenderId);
       
        const enrichedMessage = {
          ...newMessage,
          senderId:senderFriend?._id,
          senderName: senderFriend?.fullname,
          senderProfilePicture: senderFriend?.profilePicture || "",
        };
        showMessageToast(enrichedMessage);
       set((state) => ({
          unreadCounts: {
            ...state.unreadCounts,
            [messageSenderId]: (state.unreadCounts?.[messageSenderId] || 0) + 1,
          },
        }));
       
      }
    });

    // listen for this message Ack and mark message as delivered-to-server (single tick)
    socket.on("message-sent-Ack",(message)=>{
      if (!message?._id) return;
      const ackId = String(message._id);

      // add the acked_id to ackedMessagesIds
      set((state) => ({
        ackedMessageIds: {
          ...state.ackedMessageIds,
          [ackId]: true,
        },
      }));

      // find the message rececived in messages and upadte as sent 
      useQueryPagination.setState((state) => ({
        messages: state.messages.map((msg) =>
          String(msg._id) === ackId ? { ...msg, status: "sent" } : msg
        ),
      }));
    });

    // Listen for message seen acknowledgment (double tick)
    socket.on("message-seen-Ack", (data) => {
      if (!data?.senderId || !data?.chatId) return;
      console.log("read-Ack latency is ",Date.now()-data.seenAt);
      
      const { senderId, chatId } = data;
      const currentUserId = String(useAuthStore.getState().authUser?._id || "");
      
      if (senderId !== currentUserId) {
        return;
      }

      // Update messages from this sender in THIS chat to "seen" status
      useQueryPagination.setState((state) => ({
        messages: state.messages.map((msg) =>
          msg.chatId === chatId &&
          String(msg.senderId) === currentUserId && 
          msg.status !== "failed"
            ? { ...msg, status: "seen" }
            : msg
        ),
      }));
      });

},

// when you are not chatting with the selectedUser // chat colse and opening new chat  (chat swithcing) 
      unsubscribeToMessages:()=>{
        const authUser=useAuthStore.getState().authUser;
        if(!authUser) return;
        const socket=useAuthStore.getState().socket;
        if(!socket) return ;

        // first close the old listener of this user with old selectedUser
        socket.off("newMessage");
        socket.off("message-sent-Ack");
        socket.off("message-seen-Ack");
     },
     // now user select other chat 
     setselectedUser: async (selectedUser)=>{ 
      set({selectedUser});
      
      // store in local Storage this open chat ko
      if (selectedUser) {
        localStorage.setItem("chat-selected-user", JSON.stringify(selectedUser));
      } else {
        localStorage.removeItem("chat-selected-user");
        return;
      }
      
      // now get the selected user Id 
      const selectedUserId = typeof selectedUser === "string" ? selectedUser : selectedUser?._id;
      if (!selectedUserId) {
        return;
      }
      
      // as the authUser have selected this user i should emit the seen message to sender of this (selectedUser should know that his all send message is seen by the user)
      const authUser = useAuthStore.getState().authUser;
      const socket = useAuthStore.getState().socket;

      // for now the marking is done using http but its bottle neck use socket event to do so // mark this selectedUser all unread messages as read as its chat is open 
      // when selecting a chat, mark all messages from that user as read and clear unread badge locally
      try {
         await axiosInstance.post(`/messages/${selectedUserId}/read`);
         set((state) => {
           const newCounts = { ...state.unreadCounts }; // make a copy 
           delete newCounts[selectedUserId];
           return { unreadCounts: newCounts };
         });
      }catch(error){
        toast.error(error.response?.data?.message || "Failed to mark messages as read");
      }

      
      
    },

    getAllunreadMessages: async()=>{
      // as the user login and land to home page find all unread messages for him to show on screen as badge 
      try{
        const res= await  axiosInstance.get(`/messages/unreadmessages`);

        set({unreadCounts:res.data.unreadMap});
      }catch(error){

      if (error.response?.status === 429) {
          toast.error(
            `Too many requests. Try again in ${Math.ceil(
              error.response.data.retryAfterMs / 1000
            )} seconds.`
          );
          return;
        }
         toast.error("Error occur in loading the unreadMessages");
      }

    },

    // deleting the messages 
    deleteMessageById:async(chatId)=>{
      try{
        const res=await axiosInstance.delete(`/messages/${chatId}`);
        toast.success("message Deleted");
      }catch(error){
        toast.error("error in deleting the messages");
      }
    },








    // already handled in socket logic above this both but may require if want to upadte the state directly from the other part of the app 
    IncrementUnreadCount: (senderId) => {
      set((state) => ({
        unreadCounts: {
          ...state.unreadCounts,
          [senderId]: (state.unreadCounts?.[senderId] || 0) + 1,
        },
      }));
    },
    ResetUnreadCount: (senderId) => {
      set((state) => {
        const newCounts = { ...state.unreadCounts };
        delete newCounts[senderId]; 
        return { unreadCounts: newCounts };
      });
    },


}));

useE2ee.subscribe((state, previousState) => {
  if (
    state.userId &&
    state.clientStatus === "ready" &&
    (state.userId !== previousState.userId || previousState.clientStatus !== "ready")
  ) {
    void useChatStore.getState().flushQueuedMessages(state.userId).catch(reportOutboxError);
  }
});

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    const { userId, clientStatus } = useE2ee.getState();
    if (userId && clientStatus === "ready") {
      void useChatStore.getState().flushQueuedMessages(userId).catch(reportOutboxError);
    }
  });
}
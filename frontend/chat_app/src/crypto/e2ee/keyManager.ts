
import { createSignalProtocolClient } from "@open-e2ee/signal-protocol-sdk";
import { createE2EEStorage } from "./storage";
import { createAppRelay } from "./relay";
import { axiosInstance } from "../../lib/axios";
import { useE2ee } from "../../store/useE2EEStore";
import { openDB } from "idb";

let activeClient: any = null;
let activeUserId: string | null = null;
let activeSocket: any = null;
let activeRelay: any = null;
let socketSubscription: any = null;
let initializationPromise: Promise<any> | null = null;
let initializingUserId: string | null = null;
const decryptedListeners = new Set<(message: any) => void>();

function getDisplayText(content: unknown): string {
  let payload = content;
  if (typeof content === "string") {
    try {
      payload = JSON.parse(content);
    } catch {
      return content;
    }
  }
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const candidate = record.dataMessage;
    const message = candidate && typeof candidate === "object" && !Array.isArray(candidate)
      ? candidate as Record<string, unknown>
      : record;
    for (const field of ["body", "text", "message"]) {
      if (typeof message[field] === "string") return message[field];
    }
    return JSON.stringify(payload);
  }
  return payload == null ? "" : String(payload);
}

function generateDeviceToken(): string {
  // native UUID V4
  if(globalThis.crypto?.randomUUID){
     return globalThis.crypto.randomUUID();
  }

  if(globalThis.crypto?.getRandomValues) {
     const bytes = new Uint8Array(16);
     globalThis.crypto.getRandomValues(bytes);
     return Array.from(bytes, (b)=> b.toString(16).padStart(2,"0")).join("");
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;

}

const cacheDbPromise = openDB("privex-e2ee-app-cache", 1, {
  upgrade(db) {
    if (!db.objectStoreNames.contains("plaintext-messages")) {
      db.createObjectStore("plaintext-messages");
    }
  },
});

export function onDecryptedMessage(listener: (message: any) => void) {
  decryptedListeners.add(listener);
  return () => decryptedListeners.delete(listener);
}

async function cachePlaintext(messageId: string, plaintext: string) {
  const db = await cacheDbPromise;
  await db.put("plaintext-messages", plaintext, messageId);
}

export async function getCachedPlaintext(messageId: string) {
  const db = await cacheDbPromise;
  return await db.get("plaintext-messages", messageId);
}

export async function initializeE2EE(userId: string, socket?: any) {
  if (!userId) throw new Error("E2EE requires an authenticated user ID");
  const e2eeState = useE2ee.getState();
  if (e2eeState.userId !== userId) e2eeState.beginForUser(userId);
  if (activeClient && activeUserId === userId && activeSocket === socket) {
    useE2ee.getState().setClientStatus(userId, "ready");
    return activeClient;
  }
  useE2ee.getState().setClientStatus(userId, "initializing");
  if (initializationPromise) {
    if (initializingUserId === userId) return initializationPromise;
    await initializationPromise.catch(() => undefined);  // because we can use then and catch on promises
    if (activeClient && activeUserId === userId) return activeClient;
  }
  if (activeClient) {
    await stopE2EE();
    const state = useE2ee.getState();
    if (state.userId !== userId) state.beginForUser(userId);
    useE2ee.getState().setClientStatus(userId, "initializing");
  }

  const initialize = async () => {
    let phase = "device registration";
    try {
      const deviceTokenKey = `privex-e2ee-device-token-${userId}`;
      let deviceToken = localStorage.getItem(deviceTokenKey);
      if (!deviceToken) {
        deviceToken = generateDeviceToken();
        localStorage.setItem(deviceTokenKey, deviceToken);
      }
      const registration = await axiosInstance.post("/e2ee/devices/register", {
        deviceToken,
        deviceName: "Privex web browser",
        deviceType: "web",
      });
      const deviceId = Number(registration.data.deviceId);

      phase = "browser storage initialization";
      const storage = await createE2EEStorage();
      const relay = createAppRelay(socket, (state) => {
        useE2ee.getState().setRelayStatus(userId, state.state, state.reason);
      });
      activeRelay = relay;

      phase = "SDK client initialization";
      const client = await createSignalProtocolClient({
        identity: { userId, deviceId },
        adapters: { storage, relay },
        hooks: {
          onMessageDecrypted: async (message: any) => {
            const displayText = getDisplayText(message.content);
            await cachePlaintext(message.messageId, displayText);
            decryptedListeners.forEach((listener) => {
              void listener({
                ...message,
                plaintext: displayText,
              });
            });
          },
          onDecryptionError: (_sessionId: string, error: unknown) => {
            console.warn("E2EE decryption failed", error instanceof Error ? error.name : "unknown");
          },
        },
      });

      phase = "public key synchronization";
      await client.syncToServer();

      phase = "encrypted message listener startup";
      client.startRelaySubscription();
      socketSubscription = () => client.stopRelaySubscription?.();

      activeClient = client;
      activeUserId = userId;
      activeSocket = socket;
      useE2ee.getState().setClientStatus(userId, "ready");
      return client;
    } catch (error: any) {
      const detail = getFailureDetail(error);
      const message = `E2EE ${phase} failed: ${detail}`;
      activeRelay = null;
      useE2ee.getState().setRelayStatus(userId, "stopped");
      useE2ee.getState().setClientStatus(userId, "error", message);
      throw new Error(message);
    }
  };

  initializingUserId = userId;
  initializationPromise = initialize();
  try {
    return await initializationPromise;
  } finally {
    initializationPromise = null;
    initializingUserId = null;
  }
}


function getFailureDetail(error: any): string {
  const details: string[] = [];
  const visited = new Set<any>();
  const visit = (value: any) => {
    if (!value || typeof value !== "object" || visited.has(value)) return;
    visited.add(value);
    if (value.response?.status) details.push(`HTTP ${value.response.status}`);
    if (value.response?.data?.message) details.push(String(value.response.data.message));
    if (value.code) details.push(String(value.code));
    else if (value.message) details.push(String(value.message));
    visit(value.cause);
    visit(value.context?.originalError);
  };
  visit(error);
  return [...new Set(details)].join(" - ") || "Unknown initialization error";
}

export async function sendE2EEText(
  senderUserId: string,
  recipientUserId: string,
  chatId: string,
  text: string,
  clientMessageId: string
) {
  if (!activeClient || activeUserId !== senderUserId) {
    throw new Error("E2EE is not initialized for the signed-in user");
  }
  const result = await activeClient.send(recipientUserId, {
    body: text,
    conversationId: chatId,
    timestamp: undefined,
  }, {
    clientMessageId,
  });
  await cachePlaintext(result.messageId, text);
  await cachePlaintext(result.clientMessageId, text);
  return result;
}

export async function stopE2EE() {
  const stoppedUserId = activeUserId || useE2ee.getState().userId;
  try {
    socketSubscription?.();
    socketSubscription = null;
    if (activeClient) {
      await activeClient.stop();
    }
  } finally {
    activeClient = null;
    activeUserId = null;
    activeSocket = null;
    activeRelay = null;
    if (stoppedUserId) useE2ee.getState().resetForUser(stoppedUserId);
  }
}

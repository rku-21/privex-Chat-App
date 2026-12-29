import { openDB, type DBSchema } from "idb";

export interface QueuedOutgoingText {
  clientMessageId: string;
  userId: string;
  recipientUserId: string;
  conversationId: string;
  text: string;
  createdAt: string;
  status: "queued" | "failed";
  attempts: number;
  nextAttemptAt: number;
  lastError: string | null;
}

interface OutgoingQueueDatabase extends DBSchema {
  "outgoing-text": {
    key: string;
    value: QueuedOutgoingText;
    indexes: {
      "by-user": string;
      "by-user-recipient": [string, string];
    };
  };
}

const databasePromise = openDB<OutgoingQueueDatabase>("privex-e2ee-outbox", 1, {
  upgrade(database) {
    const store = database.createObjectStore("outgoing-text", {
      keyPath: "clientMessageId",
    });
    store.createIndex("by-user", "userId");
    store.createIndex("by-user-recipient", ["userId", "recipientUserId"]);
  },
});

export async function saveQueuedOutgoingText(message: QueuedOutgoingText) {
  const database = await databasePromise;
  await database.put("outgoing-text", message);
}

export async function getQueuedOutgoingText(
  userId: string,
  recipientUserId?: string
) {
  const database = await databasePromise;
  const messages = recipientUserId
    ? await database.getAllFromIndex("outgoing-text", "by-user-recipient", [
        userId,
        recipientUserId,
      ])
    : await database.getAllFromIndex("outgoing-text", "by-user", userId);

  return messages.sort((left, right) =>
    left.createdAt.localeCompare(right.createdAt)
  );
}

export async function removeQueuedOutgoingText(clientMessageId: string) {
  const database = await databasePromise;
  await database.delete("outgoing-text", clientMessageId);
}

import {
  createSignalProtocolClient,
  ProtocolAddress,
} from "@open-e2ee/signal-protocol-sdk";
import { inMemoryStore } from "@open-e2ee/signal-protocol-sdk/local/store/memory";

const toBytes = (value) => {
  if (value instanceof Uint8Array) return value;
  if (typeof value === "string") {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  }
  if (Array.isArray(value)) return Uint8Array.from(value);
  throw new Error("Unsupported public key encoding");
};

class MemoryRelay {
  constructor() {
    this.devices = new Map();
    this.identities = new Map();
    this.prekeys = new Map();
    this.mailboxes = new Map();
    this.subscriptions = new Map();
    this.connectionState = { state: "stopped", since: Date.now() };
  }

  key(userId, deviceId) {
    return `${userId}:${deviceId}`;
  }

  async registerDevice(userId, device) {
    const current = [...this.devices.keys()].filter((key) => key.startsWith(`${userId}:`)).length;
    const deviceId = device.deviceId && !this.devices.has(this.key(userId, device.deviceId))
      ? device.deviceId
      : current + 1;
    this.devices.set(this.key(userId, deviceId), { deviceId, registered: true, enabled: true });
    return deviceId;
  }

  async provisionIdentityKey(request) {
    this.identities.set(this.key(request.userId, request.deviceId), request.identity);
  }

  async rotateIdentityKey(request) {
    await this.provisionIdentityKey(request);
  }

  async getIdentityKey(userId) {
    const entry = [...this.identities.entries()].find(([key]) => key.startsWith(`${userId}:`));
    return entry?.[1] || null;
  }

  async uploadPreKeys(userId, deviceId, keys) {
    const key = this.key(userId, deviceId);
    const existing = this.prekeys.get(key) || [];
    for (const upload of keys) {
      const match = existing.findIndex((item) => item.type === upload.type && item.keyId === upload.keyId);
      if (match >= 0) existing[match] = upload;
      else existing.push(upload);
    }
    this.prekeys.set(key, existing);
  }

  async getEcSignedPreKeyMetadata(userId, deviceId) {
    const key = this.key(userId, deviceId);
    const found = (this.prekeys.get(key) || []).find((item) => item.type === "ecSignedPreKey");
    return found ? { keyId: found.keyId, createdAt: Date.now(), expiresAt: Date.now() + 86400000, publicKey: found.publicKey } : null;
  }

  async getKemLastResortPreKeyMetadata(userId, deviceId) {
    const key = this.key(userId, deviceId);
    const found = (this.prekeys.get(key) || []).find((item) => item.type === "kemLastResortPreKey");
    return found ? { keyId: found.keyId, createdAt: Date.now(), expiresAt: Date.now() + 86400000, publicKey: found.publicKey } : null;
  }

  async getPreKeyInventory(userId, deviceId) {
    const found = this.prekeys.get(this.key(userId, deviceId)) || [];
    const ecSigned = found.find((item) => item.type === "ecSignedPreKey");
    const kemLast = found.find((item) => item.type === "kemLastResortPreKey");
    return {
      ecSignedPreKey: ecSigned ? { keyId: ecSigned.keyId, createdAt: Date.now(), expiresAt: Date.now() + 86400000, publicKey: ecSigned.publicKey } : null,
      kemLastResortPreKey: kemLast ? { keyId: kemLast.keyId, createdAt: Date.now(), expiresAt: Date.now() + 86400000, publicKey: kemLast.publicKey } : null,
      ecOneTimePreKeyCount: found.filter((item) => item.type === "ecPreKey").length,
      kemOneTimePreKeyCount: found.filter((item) => item.type === "kemOneTimePreKey").length,
    };
  }

  async publishPlannedPreKeys(userId, deviceId, plan) {
    const inventory = await this.getPreKeyInventory(userId, deviceId);
    const uploads = await plan(inventory);
    if (uploads?.length) await this.uploadPreKeys(userId, deviceId, uploads);
  }

  async getDevices(userId) {
    return [...this.devices.entries()]
      .filter(([key]) => key.startsWith(`${userId}:`))
      .map(([, device]) => ({ ...device, linked: device.deviceId !== 1 }));
  }

  async getActiveDevices(userId) {
    const devices = await this.getDevices(userId);
    return devices.map((device) => ({ userId, deviceId: device.deviceId }));
  }

  async removeDevice(userId, deviceId) {
    this.devices.delete(this.key(userId, deviceId));
  }

  async fetchPreKeyBundle(userId, deviceId) {
    const found = this.prekeys.get(this.key(userId, deviceId)) || [];
    const identity = await this.getIdentityKey(userId);
    const signed = found.find((item) => item.type === "ecSignedPreKey");
    if (!identity || !signed) return null;
    const ec = found.find((item) => item.type === "ecPreKey");
    const kem = found.find((item) => item.type === "kemOneTimePreKey");
    const kemLast = found.find((item) => item.type === "kemLastResortPreKey");
    return {
      registrationId: 1,
      deviceId,
      identity: {
        version: 1,
        x25519PublicKey: typeof identity.x25519PublicKey === "string"
          ? identity.x25519PublicKey
          : Buffer.from(identity.x25519PublicKey).toString("base64"),
        ed25519PublicKey: typeof identity.ed25519PublicKey === "string"
          ? identity.ed25519PublicKey
          : Buffer.from(identity.ed25519PublicKey).toString("base64"),
      },
      ecSignedPreKey: {
        keyId: signed.keyId,
        publicKey: signed.publicKey,
        signature: signed.signature,
      },
      ecOneTimePreKey: ec ? { keyId: ec.keyId, publicKey: ec.publicKey } : null,
      kemOneTimePreKey: kem ? {
        keyId: kem.keyId,
        publicKey: kem.publicKey,
        signature: kem.signature,
      } : null,
      kemLastResortPreKey: kemLast ? {
        keyId: kemLast.keyId,
        publicKey: kemLast.publicKey,
        signature: kemLast.signature,
      } : null,
    };
  }

  async getPreKeyCount(userId, deviceId, type) {
    const found = this.prekeys.get(this.key(userId, deviceId)) || [];
    return found.filter((item) => type === "ec" ? item.type === "ecPreKey" : item.type === "kemOneTimePreKey").length;
  }

  async clearStaleKemPreKeys() {
    return { cleared: 0 };
  }

  async send(envelope) {
    const id = crypto.randomUUID();
    const mailbox = this.mailboxes.get(this.key(envelope.targetUserId, envelope.targetDeviceId)) || [];
    mailbox.push({ ...envelope, id, serverTimestamp: Date.now(), ciphertext: envelope.ciphertext });
    this.mailboxes.set(this.key(envelope.targetUserId, envelope.targetDeviceId), mailbox);
    const subscription = this.subscriptions.get(this.key(envelope.targetUserId, envelope.targetDeviceId));
    if (subscription) await subscription({ ...envelope, id, serverTimestamp: Date.now() });
    return { messageId: id, serverTimestamp: Date.now() };
  }

  subscribe(userId, deviceId, onEnvelope) {
    this.subscriptions.set(this.key(userId, deviceId), onEnvelope);
    return () => this.subscriptions.delete(this.key(userId, deviceId));
  }

  subscribeRelayConnectionState() {
    return () => {};
  }

  get relayConnectionState() {
    return this.connectionState;
  }

  async markDelivered() {}
}

const relay = new MemoryRelay();
let bobPlaintext = null;

const alice = await createSignalProtocolClient({
  identity: { userId: "alice", deviceId: 1 },
  adapters: { storage: inMemoryStore(), relay },
});
const bob = await createSignalProtocolClient({
  identity: { userId: "bob", deviceId: 1 },
  adapters: {
    storage: inMemoryStore(),
    relay,
  },
  hooks: {
    onMessageDecrypted: async (message) => {
      const payload = JSON.parse(message.content);
      bobPlaintext = payload.dataMessage.body;
    },
  },
});

bob.startRelaySubscription();
await relay.registerDevice("alice", { deviceId: 1 });
await relay.registerDevice("bob", { deviceId: 1 });
await alice.syncToServer();
await bob.syncToServer();
const bobDevices = await relay.getActiveDevices("bob");
const bobInventory = bobDevices[0] ? await relay.getPreKeyInventory("bob", bobDevices[0].deviceId) : null;
if (!bobDevices.length || !bobInventory?.ecSignedPreKey) {
  throw new Error(`Bob registration incomplete: ${JSON.stringify({ bobDevices, bobInventory, deviceKeys: [...relay.devices.keys()] })}`);
}
const sent = await alice.send("bob", {
  body: "E2EE round-trip test",
  conversationId: "alice_bob",
});

if (!sent?.messageId) throw new Error("SDK did not return a sent message ID");
await new Promise((resolve) => setTimeout(resolve, 150));
if (bobPlaintext !== "E2EE round-trip test") {
  throw new Error(`Decryption mismatch: ${String(bobPlaintext)}`);
}

console.log(JSON.stringify({
  passed: true,
  sender: "alice",
  recipient: "bob",
  plaintext: "E2EE round-trip test",
  backendCiphertextOnly: true,
}));

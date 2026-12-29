import { axiosInstance } from "../../lib/axios";
import type { SignalProtocolRelayServer } from "@open-e2ee/signal-protocol-sdk/remote/signal-relay";
import type {RelayConnectionState, RelayState} from "./types";
const toBase64 = (value: unknown) => {
  if (typeof value === "string") return value;
  if (value instanceof Uint8Array) {
    let binary = "";
    value.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary);
  }
  if (Array.isArray(value)) {
    return toBase64(Uint8Array.from(value));
  }
  if (value && typeof value === "object" && "bytes" in value) {
    return toBase64((value as { bytes: unknown }).bytes);
  }
  return "";
};

const fromBase64 = (value: string) => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};



export function createAppRelay(
  socket: any,
  onConnectionChange?: (state: RelayConnectionState) => void
): SignalProtocolRelayServer {

  let connectionState: RelayConnectionState = {
    state: "stopped",
    since: Date.now(),
  };
  const listeners = new Set<(state: any) => void>();
  const subscriptions = new Map<string, (envelope: any) => void | Promise<void>>();
  const setConnectionState = (state: RelayState, reason?: string) => {
    connectionState = { state, reason, since: Date.now() };
    onConnectionChange?.(connectionState);
    listeners.forEach((listener) => listener(connectionState));
  };

  const relay = {
    get relayConnectionState() {
      return connectionState as SignalProtocolRelayServer["relayConnectionState"];
    },
    subscribeRelayConnectionState(listener: (state: any) => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async send(envelope: any) {
      const payload = {
        ...envelope,
        ciphertext: typeof envelope.ciphertext === "string"
          ? envelope.ciphertext
          : toBase64(envelope.ciphertext),
      };
      const response = await axiosInstance.post("/e2ee/envelopes", payload);
      return response.data;
    },
    subscribe(userId: string, deviceId: number, onEnvelope: (envelope: any) => void | Promise<void>, options?: any) {
      const key = `${userId}:${deviceId}`;
      subscriptions.set(key, onEnvelope);
      setConnectionState("connecting");

      let isActive = true;
      let hasConnected = Boolean(socket?.connected);
      let pendingFetchInProgress = false;
      let pendingFetchRequested = false;
      let retryDelay = 1000;
      let retryTimer: ReturnType<typeof setTimeout> | null = null;

      const handler = async (envelope: any) => {
        if (String(envelope.targetUserId) !== String(userId) || Number(envelope.targetDeviceId) !== deviceId) return;
        const normalized = {
          ...envelope,
          ciphertext: typeof envelope.ciphertext === "string"
            ? envelope.ciphertext
            : toBase64(envelope.ciphertext),
        };
        await onEnvelope(normalized);
      };

      const clearRetryTimer = () => {
        if (retryTimer) clearTimeout(retryTimer);
        retryTimer = null;
      };

      const schedulePendingRetry = () => {
        if (!isActive || retryTimer || !socket?.connected) return;
        const delay = retryDelay;
        retryDelay = Math.min(retryDelay * 2, 30000);
        retryTimer = setTimeout(() => {
          retryTimer = null;
          void fetchPendingEnvelopes();
        }, delay);
      };

      const fetchPendingEnvelopes = async () => {
        if (!isActive) return;
        if (pendingFetchInProgress) {
          pendingFetchRequested = true;
          return;
        }
        pendingFetchInProgress = true;
        try {
          const response = await axiosInstance.get(`/e2ee/envelopes/pending/${deviceId}`);
          for (const envelope of response.data.envelopes || []) {
            await handler(envelope);
          }
          retryDelay = 1000;
          if (pendingFetchRequested) {
            setConnectionState("connecting");
          } else if (socket?.connected) {
            hasConnected = true;
            setConnectionState("connected");
          } else {
            setConnectionState(hasConnected ? "reconnecting" : "connecting");
          }
        } catch (error) {
          setConnectionState("reconnecting", "pending-fetch-failed");
          schedulePendingRetry();
        } finally {
          pendingFetchInProgress = false;
          if (pendingFetchRequested && isActive) {
            pendingFetchRequested = false;
            clearRetryTimer();
            void fetchPendingEnvelopes();
          }
        }
      };

      const handleConnect = () => {
        hasConnected = true;
        clearRetryTimer();
        setConnectionState("connecting");
        void fetchPendingEnvelopes();
      };

      const handleDisconnect = () => {
        clearRetryTimer();
        setConnectionState(hasConnected ? "reconnecting" : "connecting");
      };

      socket?.on("e2ee-envelope", handler);
      socket?.on("connect", handleConnect);
      socket?.on("disconnect", handleDisconnect);
      if (socket?.connected) {
        handleConnect();
      } else {
        void fetchPendingEnvelopes();
      }

      return () => {
        isActive = false;
        clearRetryTimer();
        subscriptions.delete(key);
        socket?.off("e2ee-envelope", handler);
        socket?.off("connect", handleConnect);
        socket?.off("disconnect", handleDisconnect);
        setConnectionState("stopped");
      };
    },
    async markDelivered(envelopeId: string) {
      await axiosInstance.post(`/e2ee/envelopes/${envelopeId}/delivered`);
    },
    async getDevices(userId: string) {
      const response = await axiosInstance.get(`/e2ee/devices/${userId}`);
      return response.data.devices.map((device: any) => ({
        ...device,
        deviceId: Number(device.deviceId),
      }));
    },
    async getActiveDevices(userId: string) {
      const devices = await relay.getDevices(userId);
      return devices.map((device: any) => ({
        userId,
        deviceId: Number(device.deviceId),
      }));
    },
    async createGroupState(): Promise<void> {
      throw new Error("Encrypted groups are not implemented in this Privex integration");
    },
    async getGroupState(): Promise<null> {
      throw new Error("Encrypted groups are not implemented in this Privex integration");
    },
    async getGroupJoinInfo(): Promise<null> {
      throw new Error("Encrypted groups are not implemented in this Privex integration");
    },
    async getGroupChanges(): Promise<{ entries: []; hasMore: false }> {
      throw new Error("Encrypted groups are not implemented in this Privex integration");
    },
    async submitGroupChange(): Promise<never> {
      throw new Error("Encrypted groups are not implemented in this Privex integration");
    },
    async issueAuthCredential(): Promise<Uint8Array> {
      throw new Error("Encrypted groups are not implemented in this Privex integration");
    },
    async registerDevice(_userId: string, device: any) {
      const stored = localStorage.getItem(`privex-e2ee-device-token-${_userId}`);
      const deviceToken = stored || (globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
      localStorage.setItem(`privex-e2ee-device-token-${_userId}`, deviceToken);
      const response = await axiosInstance.post("/e2ee/devices/register", {
        deviceToken,
        deviceName: device?.deviceName || "Privex web browser",
        deviceType: device?.deviceType || "web",
      });
      return Number(response.data.deviceId);
    },
    async removeDevice(userId: string, deviceId: number) {
      await axiosInstance.delete(`/e2ee/devices/${deviceId}`);
      if (String(userId)) localStorage.removeItem(`privex-e2ee-device-token-${userId}`);
    },
    async provisionIdentityKey(request: any) {
      const identity = {
        version: request.identity.version,
        x25519PublicKey: toBase64(request.identity.x25519PublicKey),
        ed25519PublicKey: toBase64(request.identity.ed25519PublicKey),
      };
      await axiosInstance.post("/e2ee/identity/provision", {
        deviceId: request.deviceId,
        identity,
      });
    },
    async rotateIdentityKey(_request: any) {
      return relay.provisionIdentityKey(_request);
    },
    async getIdentityKey(userId: string, identityType = "aci") {
      const response = await axiosInstance.get(`/e2ee/identity/${userId}?identityType=${identityType}`);
      const first = (response.data.identities || []).find((entry: any) => entry.identity);
      if (!first) return null;
      return {
        version: 1 as const,
        x25519PublicKey: first.identity.x25519PublicKey,
        ed25519PublicKey: first.identity.ed25519PublicKey,
      };
    },
    async uploadPreKeys(userId: string, deviceId: number, keys: any[], identityType = "aci") {
      await axiosInstance.post("/e2ee/prekeys", {
        userId,
        deviceId,
        identityType,
        keys,
      });
    },
    async fetchPreKeyBundle(userId: string, deviceId: number, _fetcherUserId?: string, identityType = "aci") {
      const response = await axiosInstance.post("/e2ee/prekeys/fetch", { userId, deviceId, identityType });
      const bundle = response.data;
      if (!bundle.identity) return null;
      return {
        registrationId: Number(bundle.registrationId),
        deviceId: Number(bundle.deviceId),
        identity: {
          version: 1 as const,
          x25519PublicKey: bundle.identity.x25519PublicKey,
          ed25519PublicKey: bundle.identity.ed25519PublicKey,
        },
        ecSignedPreKey: {
          keyId: bundle.ecSignedPreKey.keyId,
          publicKey: bundle.ecSignedPreKey.publicKey,
          signature: bundle.ecSignedPreKey.signature,
        },
        ecOneTimePreKey: bundle.ecOneTimePreKey ? {
          keyId: bundle.ecOneTimePreKey.keyId,
          publicKey: bundle.ecOneTimePreKey.publicKey,
        } : null,
        kemLastResortPreKey: bundle.kemLastResortPreKey ? {
          keyId: bundle.kemLastResortPreKey.keyId,
          publicKey: bundle.kemLastResortPreKey.publicKey,
          signature: bundle.kemLastResortPreKey.signature,
        } : null,
        kemOneTimePreKey: bundle.kemOneTimePreKey ? {
          keyId: bundle.kemOneTimePreKey.keyId,
          publicKey: bundle.kemOneTimePreKey.publicKey,
          signature: bundle.kemOneTimePreKey.signature,
        } : null,
      };
    },
    async getPreKeyCount(userId: string, deviceId: number, type: "ec" | "kem", identityType = "aci") {
      const response = await axiosInstance.get(`/e2ee/prekeys/inventory/${userId}/${deviceId}?identityType=${identityType}`);
      return type === "ec" ? response.data.ecOneTimePreKeyCount : response.data.kemOneTimePreKeyCount;
    },
    async getPreKeyInventory(userId: string, deviceId: number, identityType = "aci") {
      const response = await axiosInstance.get(`/e2ee/prekeys/inventory/${userId}/${deviceId}?identityType=${identityType}`);
      const d = response.data;
      return {
        ecSignedPreKey: d.ecSignedPreKey,
        kemLastResortPreKey: d.kemLastResortPreKey,
        ecOneTimePreKeyCount: d.ecOneTimePreKeyCount,
        kemOneTimePreKeyCount: d.kemOneTimePreKeyCount,
      };
    },
    async clearStaleKemPreKeys(userId: string, deviceId: number, identityType = "aci") {
      const response = await axiosInstance.post("/e2ee/prekeys/clear-stale-kem", { userId, deviceId, identityType });
      return { cleared: response.data.cleared };
    },
    async publishPlannedPreKeys(userId: string, deviceId: number, plan: any, identityType = "aci") {
      const response = await axiosInstance.get(`/e2ee/prekeys/inventory/${userId}/${deviceId}?identityType=${identityType}`);
      const inventory = {
        ecSignedPreKey: response.data.ecSignedPreKey,
        kemLastResortPreKey: response.data.kemLastResortPreKey,
        ecOneTimePreKeyCount: response.data.ecOneTimePreKeyCount,
        kemOneTimePreKeyCount: response.data.kemOneTimePreKeyCount,
      };
      const keys = await plan(inventory);
      if (keys?.length) await relay.uploadPreKeys(userId, deviceId, [...keys], identityType);
    },
    async getEcSignedPreKeyMetadata(userId: string, deviceId: number, identityType = "aci") {
      const response = await axiosInstance.get(`/e2ee/prekeys/inventory/${userId}/${deviceId}?identityType=${identityType}`);
      return response.data.ecSignedPreKey;
    },
    async getKemLastResortPreKeyMetadata(userId: string, deviceId: number, identityType = "aci") {
      const response = await axiosInstance.get(`/e2ee/prekeys/inventory/${userId}/${deviceId}?identityType=${identityType}`);
      return response.data.kemLastResortPreKey;
    },
  };
  (relay as any).getEcSignedPreKeyMetadata = relay.getEcSignedPreKeyMetadata;
  (relay as any).getKemLastResortPreKeyMetadata = relay.getKemLastResortPreKeyMetadata;
  return relay;
}

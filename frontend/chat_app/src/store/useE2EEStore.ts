import { create } from "zustand";
import type { RelayState } from "../crypto/e2ee/types";

export type E2EEClientStatus = "stopped" | "initializing" | "ready" | "error";

interface E2EEStore {
  userId: string | null;
  clientStatus: E2EEClientStatus;
  clientError: string | null;
  relayStatus: RelayState;
  relayReason: string | null;

  beginForUser: (userId: string) => void;
  setClientStatus: (
    userId: string,
    status: E2EEClientStatus,
    error?: string | null
  ) => void;
  setRelayStatus: (
    userId: string,
    status: RelayState,
    reason?: string | null
  ) => void;
  resetForUser: (userId: string) => void;
}

export const useE2ee = create<E2EEStore>((set) => ({
  userId: null,
  clientStatus: "stopped",
  clientError: null,
  relayStatus: "stopped",
  relayReason: null,

  beginForUser: (userId) =>
    set({
      userId,
      clientStatus: "initializing",
      clientError: null,
      relayStatus: "stopped",
      relayReason: null,
    }),

  setClientStatus: (userId, status, error = null) =>
    set((state) =>
      state.userId !== userId
        ? state
        : {
            clientStatus: status,
            clientError: error,
          }
    ),

  setRelayStatus: (userId, status, reason = null) =>
    set((state) =>
      state.userId !== userId
        ? state
        : {
            relayStatus: status,
            relayReason: reason,
          }
    ),

  resetForUser: (userId) =>
    set((state) =>
      state.userId !== userId
        ? state
        : {
            userId: null,
            clientStatus: "stopped",
            clientError: null,
            relayStatus: "stopped",
            relayReason: null,
          }
    ),
}));

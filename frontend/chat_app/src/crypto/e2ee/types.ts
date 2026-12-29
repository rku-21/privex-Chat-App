import type { SignalProtocolRelayConnectionReason } from "@open-e2ee/signal-protocol-sdk";

export interface DeviceIdentity {
    userId : string,
    deviceId : string,
    registrationId : string,

}

export interface PublicPreKeyBundle {
    userId : string,
    deviceId : string,
    identityKey : string,
    signedPreKey : string,
    signatureKey :string,
    onTimePreKey?: string,
}

export interface EncryptedMessage {
    type : "signal",
    protocolVersion : number,
    cipherText : string,
}

export type RelayState = "stopped" | "connecting" | "connected" | "reconnecting";

export interface RelayConnectionState {
    state : RelayState,
    reason?: string,
    since : number,
}

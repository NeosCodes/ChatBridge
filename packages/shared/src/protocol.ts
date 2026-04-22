export const PROTOCOL_VERSION = 1;

export interface AppTextMessage {
    type: "text";
    text: string;
    timestamp: number;
    messageId: string;
    funMode?: string;
}

export interface AppPingMessage {
    type: "ping";
    timestamp: number;
}

export interface AppPongMessage {
    type: "pong";
    timestamp: number;
}

export interface AppJoinMessage {
    type: "join";
    peerId: string;
    publicKey: string;
    displayName?: string;
}

export interface AppLeaveMessage {
    type: "leave";
    peerId: string;
}

export interface AppHandshakeMessage {
    type: "handshake";
    ephemeralPublicKey: string;
    identityPublicKey: string;
    role: "initiator" | "responder";
}

export interface AppImageMessage {
    type: "image";
    data: string;
    mimeType: string;
    messageId: string;
    timestamp: number;
}

export type AppMessage =
    | AppTextMessage
    | AppPingMessage
    | AppPongMessage
    | AppJoinMessage
    | AppLeaveMessage
    | AppHandshakeMessage
    | AppImageMessage;

export interface WireEnvelope {
    v: number;
    from: string;
    to: string;
    payload: object;
    sig?: string;
}

export interface SignalingMessage {
    type: "join" | "leave" | "signal" | "room-state" | "peer-joined" | "peer-left" | "error";
    [key: string]: unknown;
}

export function encodeAppMessage(msg: AppMessage): Uint8Array {
    return new TextEncoder().encode(JSON.stringify(msg));
}

export function decodeAppMessage(data: Uint8Array): AppMessage {
    const json = new TextDecoder().decode(data);
    return JSON.parse(json) as AppMessage;
}

export function validateWireEnvelope(data: unknown): WireEnvelope {
    if (typeof data !== "object" || data === null) {
        throw new Error("Ungültiger Envelope");
    }
    const e = data as Record<string, unknown>;
    if (e["v"] !== PROTOCOL_VERSION) throw new Error(`Unbekannte Protokollversion: ${e["v"]}`);
    if (typeof e["from"] !== "string") throw new Error("Fehlendes 'from'-Feld");
    if (typeof e["to"] !== "string") throw new Error("Fehlendes 'to'-Feld");
    if (typeof e["payload"] !== "object" || e["payload"] === null) throw new Error("Fehlendes payload");
    return e as unknown as WireEnvelope;
}

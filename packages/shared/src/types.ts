export type PeerId = string;
export type RoomId = string;
export type MessageId = string;

export interface User {
    peerId: PeerId;
    displayName?: string;
    publicKey: string;
    fingerprint?: string;
    verified: boolean;
}

export interface ChatMessage {
    id: MessageId;
    roomId: RoomId;
    senderId: PeerId;
    senderName?: string;
    text?: string;
    imageData?: string;
    mimeType?: string;
    funMode?: string;
    timestamp: number;
    counter: number;
}

export interface Room {
    id: RoomId;
    name?: string;
    peers: PeerId[];
    createdAt: number;
}

export type ConnectionState = "disconnected" | "connecting" | "connected" | "failed";

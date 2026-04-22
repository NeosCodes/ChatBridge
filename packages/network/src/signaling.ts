import { generateId } from "@bridgechat/shared";

export type SignalingEvent =
    | { type: "connected" }
    | { type: "disconnected" }
    | { type: "error"; error: Error }
    | { type: "peer-joined"; peerId: string }
    | { type: "peer-left"; peerId: string }
    | { type: "room-state"; peers: string[] }
    | { type: "signal"; from: string; payload: unknown };

type SignalingListener = (event: SignalingEvent) => void;

export interface SignalingClientOptions {
    url: string;
    peerId?: string;
    reconnectDelay?: number;
    maxReconnects?: number;
}

export class SignalingClient {
    private ws: WebSocket | null = null;
    private listeners = new Set<SignalingListener>();
    private currentRoomId: string | null = null;
    private reconnectCount = 0;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    private closed = false;

    readonly peerId: string;
    private readonly url: string;
    private readonly reconnectDelay: number;
    private readonly maxReconnects: number;

    constructor(opts: SignalingClientOptions) {
        this.url = opts.url;
        this.peerId = opts.peerId ?? generateId("peer");
        this.reconnectDelay = opts.reconnectDelay ?? 2000;
        this.maxReconnects = opts.maxReconnects ?? 5;
    }

    connect(): void {
        if (this.ws?.readyState === WebSocket.OPEN) return;
        this.closed = false;
        this.ws = new WebSocket(this.url);
        this.ws.onopen = () => {
            this.reconnectCount = 0;
            this.emit({ type: "connected" });
            if (this.currentRoomId) {
                this.sendRaw({ type: "join", roomId: this.currentRoomId, peerId: this.peerId });
            }
        };
        this.ws.onmessage = (e) => this.handleMessage(e.data);
        this.ws.onclose = () => {
            this.emit({ type: "disconnected" });
            if (!this.closed) this.scheduleReconnect();
        };
        this.ws.onerror = () => {
            this.emit({ type: "error", error: new Error("WebSocket-Fehler") });
        };
    }

    joinRoom(roomId: string): void {
        this.currentRoomId = roomId;
        this.sendRaw({ type: "join", roomId, peerId: this.peerId });
    }

    leaveRoom(): void {
        if (this.currentRoomId) {
            this.sendRaw({ type: "leave", peerId: this.peerId });
            this.currentRoomId = null;
        }
    }

    sendSignal(to: string, payload: unknown): void {
        this.sendRaw({ type: "signal", from: this.peerId, to, payload });
    }

    on(listener: SignalingListener): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    close(): void {
        this.closed = true;
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.ws?.close();
        this.ws = null;
    }

    private handleMessage(raw: unknown): void {
        try {
            const msg = JSON.parse(typeof raw === "string" ? raw : String(raw)) as Record<string, unknown>;
            switch (msg["type"]) {
                case "room-state":
                    this.emit({ type: "room-state", peers: (msg["peers"] as string[]) ?? [] });
                    break;
                case "peer-joined":
                    this.emit({ type: "peer-joined", peerId: msg["peerId"] as string });
                    break;
                case "peer-left":
                    this.emit({ type: "peer-left", peerId: msg["peerId"] as string });
                    break;
                case "signal":
                    this.emit({ type: "signal", from: msg["from"] as string, payload: msg["payload"] });
                    break;
            }
        } catch {
            // ignore malformed messages
        }
    }

    private sendRaw(data: object): void {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        }
    }

    private scheduleReconnect(): void {
        if (this.reconnectCount >= this.maxReconnects) return;
        this.reconnectCount++;
        this.reconnectTimer = setTimeout(() => this.connect(), this.reconnectDelay);
    }

    private emit(event: SignalingEvent): void {
        this.listeners.forEach(l => l(event));
    }
}

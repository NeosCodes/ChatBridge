import { type Identity } from "@bridgechat/crypto";
import { Session, generateEphemeralKeypair, performHandshake } from "@bridgechat/crypto";
import { encodeAppMessage, decodeAppMessage, type AppMessage, PROTOCOL_VERSION } from "@bridgechat/shared";
import { generateId } from "@bridgechat/shared";

export type RelayEvent =
    | { type: "connected"; peerId: string }
    | { type: "disconnected" }
    | { type: "message"; from: string; msg: AppMessage; timestamp: number }
    | { type: "peer-joined"; peerId: string }
    | { type: "peer-left"; peerId: string }
    | { type: "error"; error: Error };

type RelayEventListener = (event: RelayEvent) => void;

export interface RelayClientOptions {
    url: string;
    roomId: string;
    localIdentity: Identity;
    peerId?: string;
    reconnectDelay?: number;
}

export class RelayClient {
    private ws: WebSocket | null = null;
    private sessions = new Map<string, Session>();
    private pendingHandshakes = new Map<string, ReturnType<typeof generateEphemeralKeypair>>();
    private listeners = new Set<RelayEventListener>();
    private closed = false;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    readonly peerId: string;
    private readonly url: string;
    private readonly roomId: string;
    private readonly localIdentity: Identity;
    private readonly reconnectDelay: number;

    constructor(opts: RelayClientOptions) {
        this.url = opts.url;
        this.roomId = opts.roomId;
        this.localIdentity = opts.localIdentity;
        this.peerId = opts.peerId ?? generateId("peer");
        this.reconnectDelay = opts.reconnectDelay ?? 2000;
    }

    connect(): void {
        this.closed = false;
        this.ws = new WebSocket(this.url);
        this.ws.onopen = () => {
            this.sendRaw({ type: "join", roomId: this.roomId, peerId: this.peerId, v: PROTOCOL_VERSION });
        };
        this.ws.onmessage = (e) => this.handleMessage(e.data);
        this.ws.onclose = () => {
            this.emit({ type: "disconnected" });
            if (!this.closed) this.scheduleReconnect();
        };
        this.ws.onerror = () => {
            this.emit({ type: "error", error: new Error("Relay-Verbindungsfehler") });
        };
    }

    sendTo(toPeerId: string, msg: AppMessage): void {
        const session = this.sessions.get(toPeerId);
        if (!session) {
            this.initiateHandshake(toPeerId);
            return;
        }
        const plaintext = encodeAppMessage(msg);
        const { payload } = session.send(plaintext);
        this.sendRaw({ type: "relay", from: this.peerId, to: toPeerId, payload });
    }

    broadcast(msg: AppMessage): void {
        this.sessions.forEach((_, peerId) => this.sendTo(peerId, msg));
    }

    on(listener: RelayEventListener): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    close(): void {
        this.closed = true;
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.sessions.forEach(s => s.destroy());
        this.ws?.close();
    }

    private initiateHandshake(toPeerId: string): void {
        const ephemeral = generateEphemeralKeypair();
        this.pendingHandshakes.set(toPeerId, ephemeral);
        this.sendRaw({
            type: "relay",
            from: this.peerId,
            to: toPeerId,
            payload: {
                type: "handshake",
                ephemeralPublicKey: btoa(String.fromCharCode(...ephemeral.publicKey)),
                identityPublicKey: btoa(String.fromCharCode(...this.localIdentity.publicKey)),
                role: "initiator",
            },
        });
    }

    private handleMessage(raw: unknown): void {
        try {
            const msg = JSON.parse(typeof raw === "string" ? raw : String(raw)) as Record<string, unknown>;
            switch (msg["type"]) {
                case "room-state": {
                    const peers = msg["peers"] as string[];
                    for (const peerId of peers) {
                        this.emit({ type: "peer-joined", peerId });
                        this.initiateHandshake(peerId);
                    }
                    break;
                }
                case "peer-joined": {
                    const peerId = msg["peerId"] as string;
                    this.emit({ type: "peer-joined", peerId });
                    break;
                }
                case "peer-left": {
                    const peerId = msg["peerId"] as string;
                    this.sessions.get(peerId)?.destroy();
                    this.sessions.delete(peerId);
                    this.emit({ type: "peer-left", peerId });
                    break;
                }
                case "relay":
                    this.handleRelayMessage(msg["from"] as string, msg["payload"]);
                    break;
            }
        } catch {
            // ignore
        }
    }

    private handleRelayMessage(fromPeerId: string, payload: unknown): void {
        const p = payload as Record<string, unknown>;

        if (p["type"] === "handshake") {
            this.completeHandshake(fromPeerId, p);
            return;
        }

        const session = this.sessions.get(fromPeerId);
        if (!session) return;

        const incoming = session.receive(payload);
        const msg = decodeAppMessage(incoming.plaintext);
        this.emit({ type: "message", from: fromPeerId, msg, timestamp: incoming.timestamp });
    }

    private completeHandshake(fromPeerId: string, msg: Record<string, unknown>): void {
        const remoteEphemeral = Uint8Array.from(
            atob(msg["ephemeralPublicKey"] as string), c => c.charCodeAt(0)
        );
        const remoteIdentity = Uint8Array.from(
            atob(msg["identityPublicKey"] as string), c => c.charCodeAt(0)
        );
        const role = msg["role"] as "initiator" | "responder";
        const hadPending = this.pendingHandshakes.has(fromPeerId);
        let localEphemeral = this.pendingHandshakes.get(fromPeerId);
        if (!localEphemeral) {
            localEphemeral = generateEphemeralKeypair();
            this.pendingHandshakes.set(fromPeerId, localEphemeral);
            this.sendRaw({
                type: "relay",
                from: this.peerId,
                to: fromPeerId,
                payload: {
                    type: "handshake",
                    ephemeralPublicKey: btoa(String.fromCharCode(...localEphemeral.publicKey)),
                    identityPublicKey: btoa(String.fromCharCode(...this.localIdentity.publicKey)),
                    role: "responder",
                },
            });
        }

        // Both sides sent "initiator" → deterministic role via peerId comparison
        const myRole: "initiator" | "responder" =
            role === "initiator" && hadPending
                ? (this.peerId < fromPeerId ? "initiator" : "responder")
                : (role === "initiator" ? "responder" : "initiator");
        const result = performHandshake(localEphemeral, remoteEphemeral, this.localIdentity.publicKey, remoteIdentity, myRole);
        const session = new Session({
            handshake: result,
            localPublicKey: this.localIdentity.publicKey,
            remotePublicKey: remoteIdentity,
            peerId: fromPeerId,
        });
        this.sessions.set(fromPeerId, session);
        this.pendingHandshakes.delete(fromPeerId);
        this.emit({ type: "connected", peerId: fromPeerId });
    }

    private sendRaw(data: object): void {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        }
    }

    private scheduleReconnect(): void {
        this.reconnectTimer = setTimeout(() => this.connect(), this.reconnectDelay);
    }

    private emit(event: RelayEvent): void {
        this.listeners.forEach(l => l(event));
    }
}

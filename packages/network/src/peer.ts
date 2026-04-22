import {
    Session,
    type Identity,
    generateEphemeralKeypair,
    performHandshake,
    exportPublicKey,
    importPublicKey,
    type EphemeralKeypair,
} from "@bridgechat/crypto";
import {
    encodeAppMessage,
    decodeAppMessage,
    type AppMessage,
    PROTOCOL_VERSION,
} from "@bridgechat/shared";
import { generateId } from "@bridgechat/shared";

const PING_INTERVAL_MS = 5_000;
const PING_TIMEOUT_MS = 15_000;
const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
];

export type PeerState = "new" | "connecting" | "handshaking" | "connected" | "disconnected" | "failed";

export type PeerEvent =
    | { type: "state-change"; state: PeerState }
    | { type: "message"; msg: AppMessage; counter: number; timestamp: number }
    | { type: "error"; error: Error };

type PeerEventListener = (event: PeerEvent) => void;

export interface PeerOptions {
    localIdentity: Identity;
    remotePeerId: string;
    isInitiator: boolean;
    iceServers?: RTCIceServer[];
    onSignal: (payload: unknown) => void;
}

export class Peer {
    private pc: RTCPeerConnection;
    private dc: RTCDataChannel | null = null;
    private session: Session | null = null;
    private localEphemeral: EphemeralKeypair | null = null;
    private remoteIdentityPublicKey: Uint8Array | null = null;
    private state: PeerState = "new";
    private pingTimer: ReturnType<typeof setInterval> | null = null;
    private pongTimer: ReturnType<typeof setTimeout> | null = null;
    private listeners = new Set<PeerEventListener>();

    readonly remotePeerId: string;
    private readonly localIdentity: Identity;
    private readonly isInitiator: boolean;
    private readonly onSignal: (payload: unknown) => void;

    constructor(opts: PeerOptions) {
        this.localIdentity = opts.localIdentity;
        this.remotePeerId = opts.remotePeerId;
        this.isInitiator = opts.isInitiator;
        this.onSignal = opts.onSignal;

        this.pc = new RTCPeerConnection({ iceServers: opts.iceServers ?? DEFAULT_ICE_SERVERS });
        this.setupPeerConnection();
    }

    async start(): Promise<void> {
        this.setState("connecting");
        if (this.isInitiator) {
            this.dc = this.pc.createDataChannel("chat", { ordered: true });
            this.setupDataChannel(this.dc);
            const offer = await this.pc.createOffer();
            await this.pc.setLocalDescription(offer);
            this.onSignal({ type: "offer", sdp: offer.sdp, version: PROTOCOL_VERSION });
        }
    }

    async handleSignal(payload: unknown): Promise<void> {
        const msg = payload as Record<string, unknown>;
        switch (msg["type"]) {
            case "offer": {
                await this.pc.setRemoteDescription({ type: "offer", sdp: msg["sdp"] as string });
                const answer = await this.pc.createAnswer();
                await this.pc.setLocalDescription(answer);
                this.onSignal({ type: "answer", sdp: answer.sdp });
                break;
            }
            case "answer":
                await this.pc.setRemoteDescription({ type: "answer", sdp: msg["sdp"] as string });
                break;
            case "ice-candidate":
                await this.pc.addIceCandidate(msg["candidate"] as RTCIceCandidateInit);
                break;
            case "handshake":
                this.handleHandshakeMessage(msg);
                break;
        }
    }

    sendText(text: string): void {
        this.sendAppMessage({ type: "text", text, timestamp: Date.now(), messageId: generateId("msg") });
    }

    sendAppMessage(msg: AppMessage): void {
        if (!this.session || !this.dc || this.dc.readyState !== "open") {
            throw new Error("Verbindung nicht bereit");
        }
        const plaintext = encodeAppMessage(msg);
        const { payload } = this.session.send(plaintext);
        this.dc.send(JSON.stringify(payload));
    }

    on(listener: PeerEventListener): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    close(): void {
        this.clearTimers();
        this.session?.destroy();
        this.dc?.close();
        this.pc.close();
        this.setState("disconnected");
    }

    getState(): PeerState { return this.state; }

    private setupPeerConnection(): void {
        this.pc.onicecandidate = (e) => {
            if (e.candidate) this.onSignal({ type: "ice-candidate", candidate: e.candidate.toJSON() });
        };
        this.pc.ondatachannel = (e) => {
            this.dc = e.channel;
            this.setupDataChannel(this.dc);
        };
        this.pc.onconnectionstatechange = () => {
            if (this.pc.connectionState === "failed") {
                this.setState("failed");
                this.clearTimers();
            }
        };
    }

    private setupDataChannel(dc: RTCDataChannel): void {
        dc.onopen = () => this.initiateHandshake();
        dc.onmessage = (e) => this.handleDataChannelMessage(e.data);
        dc.onclose = () => {
            this.clearTimers();
            this.setState("disconnected");
        };
    }

    private initiateHandshake(): void {
        this.setState("handshaking");
        this.localEphemeral = generateEphemeralKeypair();
        this.sendRaw({
            type: "handshake",
            ephemeralPublicKey: btoa(String.fromCharCode(...this.localEphemeral.publicKey)),
            identityPublicKey: exportPublicKey(this.localIdentity),
            role: this.isInitiator ? "initiator" : "responder",
        });
    }

    private handleHandshakeMessage(msg: Record<string, unknown>): void {
        const remoteEphemeralKey = Uint8Array.from(
            atob(msg["ephemeralPublicKey"] as string), c => c.charCodeAt(0)
        );
        this.remoteIdentityPublicKey = importPublicKey(msg["identityPublicKey"] as string);

        if (!this.localEphemeral) {
            this.localEphemeral = generateEphemeralKeypair();
            this.sendRaw({
                type: "handshake",
                ephemeralPublicKey: btoa(String.fromCharCode(...this.localEphemeral.publicKey)),
                identityPublicKey: exportPublicKey(this.localIdentity),
                role: "responder",
            });
        }

        const role = this.isInitiator ? "initiator" : "responder";
        const handshakeResult = performHandshake(
            this.localEphemeral,
            remoteEphemeralKey,
            this.localIdentity.publicKey,
            this.remoteIdentityPublicKey,
            role,
        );

        this.session = new Session({
            handshake: handshakeResult,
            localPublicKey: this.localIdentity.publicKey,
            remotePublicKey: this.remoteIdentityPublicKey,
            peerId: this.remotePeerId,
        });

        this.setState("connected");
        this.startPing();
    }

    private handleDataChannelMessage(raw: unknown): void {
        try {
            const wire = JSON.parse(typeof raw === "string" ? raw : String(raw));

            if (wire.type === "handshake") {
                this.handleHandshakeMessage(wire as Record<string, unknown>);
                return;
            }

            if (!this.session) return;

            const incoming = this.session.receive(wire);
            const msg = decodeAppMessage(incoming.plaintext);

            if (msg.type === "ping") {
                this.sendRaw({ type: "pong", timestamp: msg.timestamp });
                return;
            }
            if (msg.type === "pong") {
                this.resetPongTimer();
                return;
            }

            this.emit({ type: "message", msg, counter: incoming.counter, timestamp: incoming.timestamp });
        } catch (err) {
            this.emit({ type: "error", error: err instanceof Error ? err : new Error(String(err)) });
        }
    }

    private sendRaw(data: object): void {
        if (this.dc?.readyState === "open") {
            this.dc.send(JSON.stringify(data));
        }
    }

    private startPing(): void {
        this.pingTimer = setInterval(() => {
            if (this.session) {
                const ts = Date.now();
                const plaintext = encodeAppMessage({ type: "ping", timestamp: ts });
                const { payload } = this.session.send(plaintext);
                this.sendRaw(payload);
                this.pongTimer = setTimeout(() => {
                    this.setState("failed");
                    this.close();
                }, PING_TIMEOUT_MS);
            }
        }, PING_INTERVAL_MS);
    }

    private resetPongTimer(): void {
        if (this.pongTimer) {
            clearTimeout(this.pongTimer);
            this.pongTimer = null;
        }
    }

    private clearTimers(): void {
        if (this.pingTimer) clearInterval(this.pingTimer);
        if (this.pongTimer) clearTimeout(this.pongTimer);
        this.pingTimer = null;
        this.pongTimer = null;
    }

    private setState(state: PeerState): void {
        if (this.state !== state) {
            this.state = state;
            this.emit({ type: "state-change", state });
        }
    }

    private emit(event: PeerEvent): void {
        this.listeners.forEach(l => l(event));
    }
}

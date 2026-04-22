import { type Identity } from "@bridgechat/crypto";
import { type AppMessage, type AppTextMessage } from "@bridgechat/shared";
import { generateId } from "@bridgechat/shared";
import { Peer, type PeerState } from "./peer";
import { SignalingClient } from "./signaling";

export type RoomEvent =
    | { type: "peer-joined"; peerId: string }
    | { type: "peer-left"; peerId: string }
    | { type: "peer-state"; peerId: string; state: PeerState }
    | { type: "message"; from: string; msg: AppMessage; timestamp: number }
    | { type: "error"; peerId: string; error: Error };

type RoomEventListener = (event: RoomEvent) => void;

export interface RoomOptions {
    roomId?: string;
    localIdentity: Identity;
    signalingUrl: string;
}

export class Room {
    readonly roomId: string;
    private readonly localIdentity: Identity;
    private readonly signaling: SignalingClient;
    private peers = new Map<string, Peer>();
    private listeners = new Set<RoomEventListener>();
    private unsubSignaling: (() => void) | null = null;

    constructor(opts: RoomOptions) {
        this.roomId = opts.roomId ?? generateId("room");
        this.localIdentity = opts.localIdentity;
        this.signaling = new SignalingClient({
            url: opts.signalingUrl,
            peerId: generateId("peer"),
        });
    }

    async join(): Promise<void> {
        this.signaling.connect();
        this.unsubSignaling = this.signaling.on((event) => {
            switch (event.type) {
                case "room-state":
                    event.peers.forEach(peerId => this.connectToPeer(peerId, true));
                    break;
                case "peer-joined":
                    this.connectToPeer(event.peerId, false);
                    break;
                case "peer-left":
                    this.removePeer(event.peerId);
                    break;
                case "signal":
                    this.peers.get(event.from)?.handleSignal(event.payload);
                    break;
            }
        });
        this.signaling.joinRoom(this.roomId);
    }

    leave(): void {
        this.unsubSignaling?.();
        this.signaling.leaveRoom();
        this.peers.forEach(p => p.close());
        this.peers.clear();
        this.signaling.close();
    }

    broadcast(text: string): void {
        this.peers.forEach(peer => {
            if (peer.getState() === "connected") {
                try {
                    peer.sendText(text);
                } catch {
                    // ignore send errors for individual peers
                }
            }
        });
    }

    sendTo(peerId: string, msg: AppMessage): void {
        this.peers.get(peerId)?.sendAppMessage(msg);
    }

    getPeers(): string[] {
        return [...this.peers.keys()];
    }

    on(listener: RoomEventListener): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    private connectToPeer(peerId: string, isInitiator: boolean): void {
        if (this.peers.has(peerId)) return;

        const peer = new Peer({
            localIdentity: this.localIdentity,
            remotePeerId: peerId,
            isInitiator,
            onSignal: (payload) => this.signaling.sendSignal(peerId, payload),
        });

        peer.on((event) => {
            switch (event.type) {
                case "state-change":
                    if (event.state === "connected") this.emit({ type: "peer-joined", peerId });
                    if (event.state === "disconnected" || event.state === "failed") this.removePeer(peerId);
                    this.emit({ type: "peer-state", peerId, state: event.state });
                    break;
                case "message":
                    this.emit({ type: "message", from: peerId, msg: event.msg, timestamp: event.timestamp });
                    break;
                case "error":
                    this.emit({ type: "error", peerId, error: event.error });
                    break;
            }
        });

        this.peers.set(peerId, peer);
        peer.start();
    }

    private removePeer(peerId: string): void {
        const peer = this.peers.get(peerId);
        if (peer) {
            peer.close();
            this.peers.delete(peerId);
            this.emit({ type: "peer-left", peerId });
        }
    }

    private emit(event: RoomEvent): void {
        this.listeners.forEach(l => l(event));
    }
}

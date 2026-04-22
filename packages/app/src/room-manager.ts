import { type Identity } from "@bridgechat/crypto";
import { type ChatMessage, type User, type Room, generateId } from "@bridgechat/shared";
import { RelayClient } from "@bridgechat/network";
import { type Store } from "./store";
import { type AppState } from "./store";

export interface RoomManagerOptions {
    store: Store<AppState>;
}

export interface HostResult {
    roomId: string;
    wsUrl: string;
}

export class RoomManager {
    private relay: RelayClient | null = null;
    private readonly store: Store<AppState>;

    constructor(opts: RoomManagerOptions) {
        this.store = opts.store;
    }

    async host(identity: Identity, wsUrl: string, roomName?: string): Promise<HostResult> {
        const roomId = generateId("room");
        await this.connect(identity, wsUrl, roomId, roomName);
        return { roomId, wsUrl };
    }

    async join(identity: Identity, wsUrl: string, roomId: string, roomName?: string): Promise<void> {
        await this.connect(identity, wsUrl, roomId, roomName);
    }

    leave(): void {
        this.relay?.close();
        this.relay = null;
        this.store.setState(s => ({
            ...s,
            currentRoom: null,
            peers: new Map(),
            connectionState: "disconnected",
        }));
    }

    sendText(text: string, funMode?: string): void {
        this.sendToAll({ type: "text", text, timestamp: Date.now(), messageId: generateId("msg"), funMode });
    }

    sendImage(data: string, mimeType: string): void {
        this.sendToAll({ type: "image", data, mimeType, timestamp: Date.now(), messageId: generateId("msg") });
    }

    private sendToAll(msg: import("@bridgechat/shared").AppMessage): void {
        const state = this.store.getState();
        if (!this.relay || !state.currentRoom) return;
        for (const peerId of [...state.peers.keys()]) {
            try { this.relay.sendTo(peerId, msg); } catch {}
        }
    }

    private async connect(identity: Identity, wsUrl: string, roomId: string, roomName?: string): Promise<void> {
        if (this.relay) this.leave();

        const room: Room = {
            id: roomId,
            name: roomName,
            peers: [],
            createdAt: Date.now(),
        };

        this.store.setState(s => ({ ...s, identity, currentRoom: room, connectionState: "connecting" }));

        this.relay = new RelayClient({
            url: wsUrl,
            roomId,
            localIdentity: identity,
        });

        this.relay.on((event) => {
            switch (event.type) {
                case "connected":
                    this.store.setState(s => {
                        const peers = new Map(s.peers);
                        peers.set(event.peerId, { peerId: event.peerId, publicKey: "", verified: false });
                        const currentRoom = s.currentRoom
                            ? { ...s.currentRoom, peers: [...s.currentRoom.peers, event.peerId] }
                            : s.currentRoom;
                        return { ...s, peers, currentRoom, connectionState: "connected" };
                    });
                    break;

                case "peer-joined":
                    this.store.setState(s => {
                        const peers = new Map(s.peers);
                        if (!peers.has(event.peerId)) {
                            peers.set(event.peerId, { peerId: event.peerId, publicKey: "", verified: false });
                        }
                        return { ...s, peers };
                    });
                    break;

                case "peer-left":
                    this.store.setState(s => {
                        const peers = new Map(s.peers);
                        peers.delete(event.peerId);
                        const currentRoom = s.currentRoom
                            ? { ...s.currentRoom, peers: s.currentRoom.peers.filter(id => id !== event.peerId) }
                            : s.currentRoom;
                        return { ...s, peers, currentRoom };
                    });
                    break;

                case "message": {
                    const { msg } = event;
                    let chatMsg: ChatMessage | null = null;
                    if (msg.type === "text") {
                        chatMsg = { id: msg.messageId, roomId, senderId: event.from, text: msg.text, funMode: msg.funMode, timestamp: msg.timestamp, counter: 0 };
                    } else if (msg.type === "image") {
                        chatMsg = { id: msg.messageId, roomId, senderId: event.from, imageData: msg.data, mimeType: msg.mimeType, timestamp: msg.timestamp, counter: 0 };
                    }
                    if (chatMsg) this.store.setState(s => ({ ...s, messages: [...s.messages, chatMsg!] }));
                    break;
                }

                case "disconnected":
                    this.store.setState(s => ({ ...s, connectionState: "disconnected" }));
                    break;
            }
        });

        this.relay.connect();
    }
}

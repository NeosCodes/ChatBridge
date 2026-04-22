import { type ChatMessage, generateId } from "@bridgechat/shared";
import { type Store } from "./store";
import { type AppState } from "./store";
import { type RoomManager } from "./room-manager";

const MAX_HISTORY = 1000;

export class Chat {
    private readonly store: Store<AppState>;
    private readonly roomManager: RoomManager;

    constructor(store: Store<AppState>, roomManager: RoomManager) {
        this.store = store;
        this.roomManager = roomManager;
    }

    sendText(text: string, funMode?: string): void {
        const state = this.store.getState();
        if (!state.identity || !state.currentRoom) throw new Error("Kein aktiver Raum");
        const msg: ChatMessage = {
            id: generateId("msg"),
            roomId: state.currentRoom.id,
            senderId: "self",
            senderName: state.identity.displayName,
            text,
            funMode: funMode !== "none" ? funMode : undefined,
            timestamp: Date.now(),
            counter: 0,
        };
        this.roomManager.sendText(text, funMode !== "none" ? funMode : undefined);
        this.store.setState(s => ({ ...s, messages: trimHistory([...s.messages, msg]) }));
    }

    sendImage(data: string, mimeType: string): void {
        const state = this.store.getState();
        if (!state.identity || !state.currentRoom) throw new Error("Kein aktiver Raum");
        const msg: ChatMessage = {
            id: generateId("msg"),
            roomId: state.currentRoom.id,
            senderId: "self",
            senderName: state.identity.displayName,
            imageData: data,
            mimeType,
            timestamp: Date.now(),
            counter: 0,
        };
        this.roomManager.sendImage(data, mimeType);
        this.store.setState(s => ({ ...s, messages: trimHistory([...s.messages, msg]) }));
    }

    getMessages(): ChatMessage[] {
        return this.store.getState().messages;
    }

    clearHistory(): void {
        this.store.setState(s => ({ ...s, messages: [] }));
    }

    subscribe(listener: (messages: ChatMessage[]) => void): () => void {
        return this.store.subscribe(state => listener(state.messages));
    }
}

function trimHistory(messages: ChatMessage[]): ChatMessage[] {
    return messages.length > MAX_HISTORY ? messages.slice(-MAX_HISTORY) : messages;
}

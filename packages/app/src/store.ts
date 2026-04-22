import { type Identity, generateIdentity, serializeIdentity, deserializeIdentity } from "@bridgechat/crypto";
import { type ChatMessage, type User, type Room, type ConnectionState } from "@bridgechat/shared";

export interface AppState {
    identity: Identity | null;
    currentRoom: Room | null;
    peers: Map<string, User>;
    messages: ChatMessage[];
    connectionState: ConnectionState;
}

type Listener<T> = (state: T) => void;

class Store<T> {
    private state: T;
    private listeners = new Set<Listener<T>>();

    constructor(initial: T) {
        this.state = initial;
    }

    getState(): T {
        return this.state;
    }

    setState(updater: (prev: T) => T): void {
        this.state = updater(this.state);
        this.listeners.forEach(l => l(this.state));
    }

    subscribe(listener: Listener<T>): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }
}

const IDENTITY_KEY = "bridgechat:identity";

export function createAppStore(): Store<AppState> {
    return new Store<AppState>({
        identity: null,
        currentRoom: null,
        peers: new Map(),
        messages: [],
        connectionState: "disconnected",
    });
}

export function loadOrCreateIdentity(displayName?: string): Identity {
    const raw = localStorage.getItem(IDENTITY_KEY);
    if (raw) {
        try {
            return deserializeIdentity(JSON.parse(raw));
        } catch {
            // corrupt — regenerate
        }
    }
    const identity = generateIdentity(displayName);
    localStorage.setItem(IDENTITY_KEY, JSON.stringify(serializeIdentity(identity)));
    return identity;
}

export function saveIdentity(identity: Identity): void {
    localStorage.setItem(IDENTITY_KEY, JSON.stringify(serializeIdentity(identity)));
}

export function clearIdentity(): void {
    localStorage.removeItem(IDENTITY_KEY);
}

export { Store };
export type { AppState as State };

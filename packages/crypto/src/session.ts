import { HandshakeResult } from "./handshake";
import { encrypt, decrypt, EncryptedMessage, serializeEncryptedMessage, deserializeEncryptedMessage } from "./cipher";
import { toBase64, deriveKey } from "./identity";
import { SymmetricRatchet } from "./ratchet";

export interface SessionConfig {
    handshake: HandshakeResult;
    localPublicKey: Uint8Array;
    remotePublicKey: Uint8Array;
    peerId: string;
}

export interface OutgoingMessage {
    payload: object;
    counter: number;
}

export interface IncomingMessage {
    plaintext: Uint8Array;
    counter: number;
    timestamp: number;
    senderPublicKey: string;
}

export interface SessionStats {
    peerId: string;
    role: "initiator" | "responder";
    messageSent: number;
    messageReceived: number;
    sessionAgeMs: number;
    rotationDue: boolean;
}

interface WireMessage {
    v: 1;
    c: number;
    n: string;
    ct: string;
    aad?: string;
}

const SESSION_KEY_ROTATION_MESSAGE = 10_000;
const SESSION_KEY_ROTATION_MS = 24 * 60 * 60 * 1000;

export class Session {
    private readonly sendRatchet: SymmetricRatchet;
    private readonly recvRatchet: SymmetricRatchet;
    private readonly role: "initiator" | "responder";
    private readonly localPublicKeyB64: string;
    private readonly remotePublicKeyB64: string;
    readonly peerId: string;
    private sendCounter = 0;
    private lastReceivedCounter = -1;
    private messagesSent = 0;
    private messageReceived = 0;
    private readonly createdAt = Date.now();

    constructor(config: SessionConfig) {
        this.role = config.handshake.role;
        this.localPublicKeyB64 = toBase64(config.localPublicKey);
        this.remotePublicKeyB64 = toBase64(config.remotePublicKey);
        this.peerId = config.peerId;

        const sessionKey = config.handshake.sessionKey;
        const initSeed = deriveKey(sessionKey, "bridgechat-init-send-chain");
        const respSeed = deriveKey(sessionKey, "bridgechat-resp-send-chain");

        if (this.role === "initiator") {
            this.sendRatchet = new SymmetricRatchet(initSeed);
            this.recvRatchet = new SymmetricRatchet(respSeed);
        } else {
            this.sendRatchet = new SymmetricRatchet(respSeed);
            this.recvRatchet = new SymmetricRatchet(initSeed);
        }

        initSeed.fill(0);
        respSeed.fill(0);
    }

    send(plaintext: Uint8Array): OutgoingMessage {
        const counter = this.sendCounter++;
        const timestamp = Date.now();
        const msgKey = this.sendRatchet.getKeyAt(counter);

        try {
            const encrypted = encrypt(msgKey, plaintext, {
                senderPublicKey: this.localPublicKeyB64,
                timestamp,
                messageId: `${this.peerId}-${counter}`,
            });
            const wire = serializeToWire(encrypted, counter);
            this.messagesSent++;
            return { payload: wire, counter };
        } finally {
            msgKey.fill(0);
        }
    }

    sendText(text: string): OutgoingMessage {
        return this.send(new TextEncoder().encode(text));
    }

    receive(payload: unknown): IncomingMessage {
        const wire = validateWireMessage(payload);
        const msgKey = this.recvRatchet.getKeyAt(wire.c);

        try {
            const encrypted = deserializeFromWire(wire);
            const plaintext = decrypt(msgKey, encrypted);

            if (wire.c > this.lastReceivedCounter) this.lastReceivedCounter = wire.c;
            this.messageReceived++;

            let timestamp = Date.now();
            let senderPublicKey = this.remotePublicKeyB64;
            if (encrypted.aad) {
                try {
                    const aadJson = JSON.parse(new TextDecoder().decode(encrypted.aad));
                    timestamp = aadJson.timestamp ?? timestamp;
                    senderPublicKey = aadJson.senderPublicKey ?? senderPublicKey;
                } catch {}
            }

            return { plaintext, counter: wire.c, timestamp, senderPublicKey };
        } finally {
            msgKey.fill(0);
        }
    }

    receiveText(payload: unknown): string {
        const msg = this.receive(payload);
        return new TextDecoder().decode(msg.plaintext);
    }

    getStats(): SessionStats {
        const sessionAgeMs = Date.now() - this.createdAt;
        const rotationDue = this.messagesSent >= SESSION_KEY_ROTATION_MESSAGE || sessionAgeMs >= SESSION_KEY_ROTATION_MS;
        return {
            peerId: this.peerId,
            role: this.role,
            messageSent: this.messagesSent,
            messageReceived: this.messageReceived,
            sessionAgeMs,
            rotationDue,
        };
    }

    isRotationDue(): boolean {
        return this.getStats().rotationDue;
    }

    destroy(): void {
        this.sendRatchet.destroy();
        this.recvRatchet.destroy();
    }
}

function serializeToWire(msg: EncryptedMessage, counter: number): WireMessage {
    const serialized = serializeEncryptedMessage(msg) as { nonce: string; ciphertext: string; aad?: string };
    return { v: 1, c: counter, n: serialized.nonce, ct: serialized.ciphertext, aad: serialized.aad };
}

function deserializeFromWire(wire: WireMessage): EncryptedMessage {
    return deserializeEncryptedMessage({ nonce: wire.n, ciphertext: wire.ct, aad: wire.aad });
}

function validateWireMessage(payload: unknown): WireMessage {
    if (typeof payload !== "object" || payload === null) throw new Error("ungültiges wire objekt");
    const w = payload as Record<string, unknown>;
    if (w.v !== 1) throw new Error(`ungültige Protokollversion: ${w.v}`);
    if (typeof w.c !== "number") throw new Error("Fehlender Counter");
    if (typeof w.n !== "string") throw new Error("Fehlende Nonce");
    if (typeof w.ct !== "string") throw new Error("Fehlender Ciphertext");
    return w as unknown as WireMessage;
}

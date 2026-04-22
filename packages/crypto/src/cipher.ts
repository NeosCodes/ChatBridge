import { xchacha20poly1305 } from "@noble/ciphers/chacha";
import { randomBytes } from "@noble/ciphers/webcrypto";

export interface EncryptedMessage {
    nonce: Uint8Array;
    ciphertext: Uint8Array;
    aad?: Uint8Array;
}

export interface MessageMetadata {
    senderPublicKey: string;
    timestamp: number;
    messageId?: string;
}

export function encrypt(sessionKey: Uint8Array, plainText: Uint8Array, metadata?: MessageMetadata): EncryptedMessage {
    if (sessionKey.length !== 32) {
        throw new Error(`ungültiger Session Key: ${sessionKey.length}`);
    }

    const nonce = randomBytes(24);
    const aad = metadata ? encodeMetadata(metadata) : undefined;
    const cipher = xchacha20poly1305(sessionKey, nonce, aad);
    const ciphertext = cipher.encrypt(plainText);
    return {
        nonce,
        ciphertext,
        aad
    };
}

export function encryptText(sessionKey: Uint8Array, text: string, metadata?: MessageMetadata): EncryptedMessage {
    const plainText = new TextEncoder().encode(text);
    return encrypt(sessionKey, plainText, metadata);
}

export function decryptText(sessionKey: Uint8Array, message: EncryptedMessage): string {
    return new TextDecoder().decode(decrypt(sessionKey, message));
}

export function decrypt(sessionKey: Uint8Array, message: EncryptedMessage): Uint8Array {
    if (sessionKey.length !== 32) {
        throw new Error(`ungültiger session key: ${sessionKey.length}`);
    }
    if (message.nonce.length !== 24) {
        throw new Error(`ungültiger Nonce: ${message.nonce.length}`);
    }

    try {
        const cipher = xchacha20poly1305(sessionKey, message.nonce, message.aad);
        return cipher.decrypt(message.ciphertext);
    } catch {
        throw new Error("Entschlüsselung fehlgeschlagen.");
    }
}

export function serializeEncryptedMessage(msg: EncryptedMessage): object {
    return {
        nonce: toBase64(msg.nonce), ciphertext: toBase64(msg.ciphertext), aad: msg.aad ? toBase64(msg.aad) : undefined,
    };
}

export function deserializeEncryptedMessage(data: {
    nonce: string;
    ciphertext: string;
    aad?: string;
}): EncryptedMessage {
    return {
        nonce: fromBase64(data.nonce), ciphertext: fromBase64(data.ciphertext), aad: data.aad ? fromBase64(data.aad) : undefined,
    };
}

function encodeMetadata(metadata: MessageMetadata): Uint8Array {
    const normalized = {
        messageId: metadata.messageId ?? "",
        senderPublicKey: metadata.senderPublicKey,
        timestamp: metadata.timestamp,
    };
    return new TextEncoder().encode(JSON.stringify(normalized));
}

export function decodeMetadata(aad: Uint8Array): MessageMetadata {
    const json = new TextDecoder().decode(aad);
    return JSON.parse(json) as MessageMetadata;
}

function toBase64 (bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes));
}
function fromBase64(base64: string): Uint8Array {
    return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}
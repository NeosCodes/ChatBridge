import { ed25519 } from "@noble/curves/ed25519";
import { hkdf } from "@noble/hashes/hkdf";
import { sha256 } from "@noble/hashes/sha256";

export interface Identity {
    privateKey: Uint8Array;
    publicKey: Uint8Array;
    displayName?: string;
    createdAt: number;
}

export interface SerializedIdentity {
    privateKey: string;
    publicKey: string;
    displayName?: string;
    createdAt: number;
}

export function generateIdentity(displayName?: string): Identity {
    const privateKey = ed25519.utils.randomPrivateKey();
    const publicKey = ed25519.getPublicKey(privateKey);
    return {
        privateKey, publicKey, displayName, createdAt: Date.now(),
    };
}

export function sign(identity: Identity, message: Uint8Array): Uint8Array {
    return ed25519.sign(message, identity.privateKey);
}

export function verify(publicKey: Uint8Array, message: Uint8Array, signature: Uint8Array): boolean {
    try {
        return ed25519.verify(signature, message, publicKey);
    } catch {
        return false;
    }
}

export function serializeIdentity(identity: Identity): SerializedIdentity {
    return {
        privateKey: toBase64(identity.privateKey),
        publicKey: toBase64(identity.publicKey),
        displayName: identity.displayName,
        createdAt: identity.createdAt,
    };
}

export function deserializeIdentity(data: SerializedIdentity): Identity {
    const privateKey = fromBase64(data.privateKey);
    const publicKey = fromBase64(data.publicKey);
    if (privateKey.length !== 32) {
        throw new Error (`Ungültige Prv Key Länge: ${privateKey.length} (erwartet 32)`);
    }
    if (publicKey.length !== 32) {
        throw new Error (`Ungültige Pub Key Länge: ${publicKey.length} (erwartet 32)`);
    }
    const expectedPublicKey = ed25519.getPublicKey(privateKey);
    if (!bytesEqual(expectedPublicKey, publicKey)) {
        throw new Error("Identität beschädigt");
    }

    return {
        privateKey, publicKey,
        displayName: data.displayName,
        createdAt: data.createdAt,
    };
}

export function exportPublicKey(identity: Identity): string {
    return toBase64(identity.publicKey);
}

export function importPublicKey(base64: string): Uint8Array {
    const key = fromBase64(base64);
    if (key.length !== 32) {
        throw new Error(`ungültiger Pub Key ${key.length} (erwartet 32)`);
    }
    return key;
}

export function toBase64(bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes));
}

export function fromBase64(base64: string): Uint8Array {
    return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

export function deriveKey(secret: Uint8Array, context: string, length = 32): Uint8Array {
    return hkdf(sha256, secret, undefined, new TextEncoder().encode(context), length);
}

export function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
        diff |= a[i] ^ b[i];
    }
    return diff === 0;
}
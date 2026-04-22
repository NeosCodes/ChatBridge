import { x25519 } from "@noble/curves/ed25519";
import { hkdf } from "@noble/hashes/hkdf";
import { sha256 } from "@noble/hashes/sha256";
import { toBase64, fromBase64 } from "./identity";

export interface EphemeralKeypair {
    privateKey: Uint8Array;
    publicKey: Uint8Array;
}

export interface HandshakeResult {
    sessionKey: Uint8Array;
    role: "initiator" | "responder";
}

export function generateEphemeralKeypair(): EphemeralKeypair {
    const privateKey = x25519.utils.randomPrivateKey();
    const publicKey = x25519.getPublicKey(privateKey);
    return { privateKey, publicKey }
}

export function exportEphemeralPublicKey(keypair: EphemeralKeypair): string {
    return toBase64(keypair.publicKey);
}

export function importEphemeralPublicKey(base64: string): Uint8Array {
    const key = fromBase64(base64);
    if (key.length !== 32) {
        throw new Error(`Ungültiger Pub Key ${key.length} Byte`);
    }
    return key;
}

export function performHandshake(localKeypair: EphemeralKeypair, remotePublicKey: Uint8Array, localIdentityPub: Uint8Array, remoteIdentityPub: Uint8Array, role: "initiator" | "responder"): HandshakeResult {
    const rawSecret = x25519.getSharedSecret(localKeypair.privateKey, remotePublicKey);
    const [initiatorPub, responderPub] = role === "initiator" ? [localIdentityPub, remoteIdentityPub] : [remoteIdentityPub, localIdentityPub];
    const info = buildHkdfInfo(initiatorPub, responderPub);
    const sessionKey = hkdf(sha256, rawSecret, undefined, info, 32);
    return { sessionKey, role };
}

function buildHkdfInfo(initiatorPub: Uint8Array, responderPub: Uint8Array): Uint8Array {
    const prefix = new TextEncoder().encode("bridgechat-v1");
    const info = new Uint8Array(prefix.length + 32 + 32);
    info.set(prefix, 0);
    info.set(initiatorPub, prefix.length);
    info.set(responderPub, prefix.length + 32);
    return info;
}

export function sessionKeysMatch(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
        diff |= a[i] ^ b[i];
    }
    return diff === 0;
}
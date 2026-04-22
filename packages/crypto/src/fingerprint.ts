import { sha256 } from "@noble/hashes/sha256";

export interface Fingerprint {
    display: string;
    groups: string[];
    hex: string;
}

/**
 * @param publicKey
 * @param context
 */
export function generateFingerprint( publicKey: Uint8Array, context = "bridgechat-v1"): Fingerprint {
    if (publicKey.length !== 32) {
        throw new Error(`Ungültiger Public Key: ${publicKey.length} Byte (erwartet 32)`);
    }

    const contextBytes = new TextEncoder().encode(context);
    const input = new Uint8Array(contextBytes.length + publicKey.length);
    input.set(contextBytes, 0);
    input.set(publicKey, contextBytes.length);

    const hash = sha256(input);
    const groups = hashToDecimalGroups(hash);

    return {
        display: groups.join(" "),
        groups,
        hex: bytesToHex(hash),
    };
}

export function generatePairFingerprint(keyA: Uint8Array,keyB: Uint8Array,context = "bridgechat-v1"): Fingerprint {
    const [first, second] = compareBytes(keyA, keyB) <= 0 ? [keyA, keyB] : [keyB, keyA];

    const contextBytes = new TextEncoder().encode(context);
    const input = new Uint8Array(contextBytes.length + 32 + 32);
    input.set(contextBytes, 0);
    input.set(first, contextBytes.length);
    input.set(second, contextBytes.length + 32);

    const hash = sha256(input);
    const groups = hashToDecimalGroups(hash);

    return {
        display: groups.join(" "),
        groups,
        hex: bytesToHex(hash),
    };
}

export function fingerprintsMatch(a: Fingerprint, b: Fingerprint): boolean {
    if (a.hex.length !== b.hex.length) return false;
    let diff = 0;
    for (let i = 0; i < a.hex.length; i++) {
        diff |= a.hex.charCodeAt(i) ^ b.hex.charCodeAt(i);
    }
    return diff === 0;
}

export function parseFingerprint(display: string): Fingerprint | null {
    const groups: string[] = display.trim().split(/\D+/).filter(Boolean).map(g => String(g));

    if (groups.length !== 8 || !groups.every(g => g.length === 5 && /^\d+$/.test(g))) {
        return null;
    }

    return {
        display: groups.join(" "),
        groups,
        hex: "",
    };
}

function hashToDecimalGroups(hash: Uint8Array): string[] {
    const groups: string[] = [];

    for (let i = 0; i < 8; i++) {
        const offset = i * 4;
        const value =
            (hash[offset] << 24) |
            (hash[offset + 1] << 16) |
            (hash[offset + 2] << 8) |
            hash[offset + 3];

        const unsigned = value >>> 0;
        const group = (unsigned % 100000).toString().padStart(5, "0");
        groups.push(group);
    }

    return groups;
}

function bytesToHex(bytes: Uint8Array): string {
    return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}

function compareBytes(a: Uint8Array, b: Uint8Array): number {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
        if (a[i] !== b[i]) return a[i] - b[i];
    }
    return a.length - b.length;
}
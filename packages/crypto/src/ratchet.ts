import { hkdf } from "@noble/hashes/hkdf";
import { sha256 } from "@noble/hashes/sha256";

const MSG_KEY_INFO = new TextEncoder().encode("bridgechat-msg-key");
const CHAIN_KEY_INFO = new TextEncoder().encode("bridgechat-chain-key");
const MAX_SKIP = 100;

export class SymmetricRatchet {
    private chainKey: Uint8Array;
    private position = 0;
    private readonly skipped = new Map<number, Uint8Array>();

    constructor(seed: Uint8Array) {
        this.chainKey = new Uint8Array(seed);
    }

    getKeyAt(counter: number): Uint8Array {
        if (counter < this.position) {
            const cached = this.skipped.get(counter);
            if (!cached) throw new Error(`Ratchet: Nachricht ${counter} nicht verfügbar (zu alt oder Replay)`);
            this.skipped.delete(counter);
            return cached;
        }

        if (counter - this.position > MAX_SKIP) {
            throw new Error(`Ratchet: Zu viele übersprungene Nachrichten (${counter - this.position})`);
        }

        while (this.position < counter) {
            this.skipped.set(this.position, this.deriveMessageKey());
            this.advanceChain();
            this.position++;
        }

        const msgKey = this.deriveMessageKey();
        this.advanceChain();
        this.position++;
        return msgKey;
    }

    private deriveMessageKey(): Uint8Array {
        return hkdf(sha256, this.chainKey, undefined, MSG_KEY_INFO, 32);
    }

    private advanceChain(): void {
        const next = hkdf(sha256, this.chainKey, undefined, CHAIN_KEY_INFO, 32);
        this.chainKey.fill(0);
        this.chainKey = next;
    }

    destroy(): void {
        this.chainKey.fill(0);
        for (const key of this.skipped.values()) key.fill(0);
        this.skipped.clear();
    }
}

import { type Identity, deriveKey, encrypt, decrypt, toBase64, fromBase64 } from "@bridgechat/crypto";
import { type ChatMessage } from "@bridgechat/shared";

const EXPORT_CONTEXT = "bridgechat-export-v1";

interface ExportFile {
    v: number;
    nonce: string;
    ct: string;
}

export function encryptExport(identity: Identity, messages: ChatMessage[]): string {
    const key = deriveKey(identity.privateKey, EXPORT_CONTEXT);
    const plaintext = new TextEncoder().encode(JSON.stringify(messages));
    const { nonce, ciphertext } = encrypt(key, plaintext);
    const file: ExportFile = { v: 1, nonce: toBase64(nonce), ct: toBase64(ciphertext) };
    return JSON.stringify(file);
}

export function decryptExport(identity: Identity, raw: string): ChatMessage[] {
    const file = JSON.parse(raw) as ExportFile;
    if (file.v !== 1) throw new Error(`Unbekannte Export-Version: ${file.v}`);
    const key = deriveKey(identity.privateKey, EXPORT_CONTEXT);
    try {
        const plaintext = decrypt(key, { nonce: fromBase64(file.nonce), ciphertext: fromBase64(file.ct) });
        return JSON.parse(new TextDecoder().decode(plaintext)) as ChatMessage[];
    } catch {
        throw new Error("Entschlüsselung fehlgeschlagen — falsche Identität oder beschädigte Datei.");
    }
}

import { describe, it, expect } from "vitest";
import { generateIdentity, sign, verify, serializeIdentity, deserializeIdentity } from "../src/identity";
import { generateEphemeralKeypair, performHandshake, sessionKeysMatch } from "../src/handshake";
import { encrypt, decrypt, encryptText, decryptText, serializeEncryptedMessage, deserializeEncryptedMessage } from "../src/cipher";
import { Session } from "../src/session";
import { generateFingerprint, generatePairFingerprint, fingerprintsMatch, parseFingerprint } from "../src/fingerprint";

function setupSession() {
  const id1 = generateIdentity("Peer1");
  const id2 = generateIdentity("Peer2");
  const eph1 = generateEphemeralKeypair();
  const eph2 = generateEphemeralKeypair();
  const result1 = performHandshake(eph1, eph2.publicKey, id1.publicKey, id2.publicKey, "initiator");
  const result2 = performHandshake(eph2, eph1.publicKey, id2.publicKey, id1.publicKey, "responder");
  const session1 = new Session({ handshake: result1, localPublicKey: id1.publicKey, remotePublicKey: id2.publicKey, peerId: "peer2" });
  const session2 = new Session({ handshake: result2, localPublicKey: id2.publicKey, remotePublicKey: id1.publicKey, peerId: "peer1" });
  return { id1, id2, session1, session2 };
}

describe("identity", () => {
  it("generiert ein gültiges Keypair", () => {
    const id = generateIdentity("TestUser");
    expect(id.privateKey).toHaveLength(32);
    expect(id.publicKey).toHaveLength(32);
    expect(id.displayName).toBe("TestUser");
  });
  it("signiert und verifiziert eine Nachricht", () => {
    const id = generateIdentity();
    const msg = new TextEncoder().encode("Hallo Welt");
    expect(verify(id.publicKey, msg, sign(id, msg))).toBe(true);
  });
  it("lehnt manipulierte Nachrichten ab", () => {
    const id = generateIdentity();
    const sig = sign(id, new TextEncoder().encode("Original"));
    expect(verify(id.publicKey, new TextEncoder().encode("Fake"), sig)).toBe(false);
  });
  it("serialisiert und deserialisiert korrekt", () => {
    const id = generateIdentity("Test");
    const restored = deserializeIdentity(serializeIdentity(id));
    expect(restored.privateKey).toEqual(id.privateKey);
    expect(restored.publicKey).toEqual(id.publicKey);
  });
  it("erkennt beschädigte Identitäten", () => {
    const data = serializeIdentity(generateIdentity());
    data.publicKey = serializeIdentity(generateIdentity()).publicKey;
    expect(() => deserializeIdentity(data)).toThrow();
  });
});

describe("handshake", () => {
  it("beide Peers leiten denselben Session-Key ab", () => {
    const id1 = generateIdentity();
    const id2 = generateIdentity();
    const eph1 = generateEphemeralKeypair();
    const eph2 = generateEphemeralKeypair();
    const r1 = performHandshake(eph1, eph2.publicKey, id1.publicKey, id2.publicKey, "initiator");
    const r2 = performHandshake(eph2, eph1.publicKey, id2.publicKey, id1.publicKey, "responder");
    expect(sessionKeysMatch(r1.sessionKey, r2.sessionKey)).toBe(true);
  });
  it("verschiedene Sessions haben verschiedene Keys", () => {
    const id1 = generateIdentity();
    const id2 = generateIdentity();
    const r1 = performHandshake(generateEphemeralKeypair(), generateEphemeralKeypair().publicKey, id1.publicKey, id2.publicKey, "initiator");
    const r2 = performHandshake(generateEphemeralKeypair(), generateEphemeralKeypair().publicKey, id1.publicKey, id2.publicKey, "initiator");
    expect(sessionKeysMatch(r1.sessionKey, r2.sessionKey)).toBe(false);
  });
});

describe("cipher", () => {
  const key = new Uint8Array(32).fill(42);
  it("encrypt/decrypt roundtrip", () => {
    const pt = new TextEncoder().encode("Geheime Nachricht");
    expect(decrypt(key, encrypt(key, pt))).toEqual(pt);
  });
  it("text roundtrip", () => {
    expect(decryptText(key, encryptText(key, "Hallo!"))).toBe("Hallo!");
  });
  it("gleicher Plaintext → verschiedener Ciphertext (IND-CPA)", () => {
    const m1 = encryptText(key, "gleich");
    const m2 = encryptText(key, "gleich");
    expect(m1.nonce).not.toEqual(m2.nonce);
    expect(m1.ciphertext).not.toEqual(m2.ciphertext);
  });
  it("erkennt Manipulation", () => {
    const enc = encryptText(key, "Original");
    enc.ciphertext[0] ^= 0xff;
    expect(() => decrypt(key, enc)).toThrow();
  });
  it("falscher Key schlägt fehl", () => {
    expect(() => decrypt(new Uint8Array(32).fill(99), encryptText(key, "Geheim"))).toThrow();
  });
  it("serialisiert und deserialisiert korrekt", () => {
    const enc = encryptText(key, "Test");
    const s = serializeEncryptedMessage(enc) as { nonce: string; ciphertext: string; aad?: string };
    expect(decryptText(key, deserializeEncryptedMessage(s))).toBe("Test");
  });
});

describe("session", () => {
  it("Peer1 sendet, Peer2 empfängt", () => {
    const { session1, session2 } = setupSession();
    expect(session2.receiveText(session1.sendText("Hallo!").payload)).toBe("Hallo!");
  });
  it("Peer2 sendet, Peer1 empfängt", () => {
    const { session1, session2 } = setupSession();
    expect(session1.receiveText(session2.sendText("Antwort").payload)).toBe("Antwort");
  });
  it("mehrere Nachrichten in Folge", () => {
    const { session1, session2 } = setupSession();
    for (const t of ["Eins", "Zwei", "Drei"]) {
      expect(session2.receiveText(session1.sendText(t).payload)).toBe(t);
    }
  });
  it("Replay-Angriff wird erkannt", () => {
    const { session1, session2 } = setupSession();
    const out = session1.sendText("Einmalig");
    session2.receiveText(out.payload);
    expect(() => session2.receiveText(out.payload)).toThrow(/Replay/);
  });
  it("Counter steigt monoton", () => {
    const { session1 } = setupSession();
    expect([session1.sendText("A").counter, session1.sendText("B").counter, session1.sendText("C").counter]).toEqual([0, 1, 2]);
  });
});

describe("fingerprint", () => {
  it("erzeugt 8 Gruppen à 5 Ziffern", () => {
    const fp = generateFingerprint(generateIdentity().publicKey);
    expect(fp.groups).toHaveLength(8);
    fp.groups.forEach(g => expect(g).toMatch(/^\d{5}$/));
  });
  it("gleicher Key → gleicher Fingerprint", () => {
    const key = generateIdentity().publicKey;
    expect(fingerprintsMatch(generateFingerprint(key), generateFingerprint(key))).toBe(true);
  });
  it("verschiedene Keys → verschiedene Fingerprints", () => {
    expect(fingerprintsMatch(generateFingerprint(generateIdentity().publicKey), generateFingerprint(generateIdentity().publicKey))).toBe(false);
  });
  it("Pair-Fingerprint ist reihenfolgeunabhängig", () => {
    const kA = generateIdentity().publicKey;
    const kB = generateIdentity().publicKey;
    expect(fingerprintsMatch(generatePairFingerprint(kA, kB), generatePairFingerprint(kB, kA))).toBe(true);
  });
  it("parst gültigen Fingerprint-String", () => {
    const fp = generateFingerprint(generateIdentity().publicKey);
    const parsed = parseFingerprint(fp.display);
    expect(parsed?.groups).toEqual(fp.groups);
  });
  it("lehnt ungültige Strings ab", () => {
    expect(parseFingerprint("abc")).toBeNull();
    expect(parseFingerprint("12345 67890")).toBeNull();
  });
});
export type { Identity, SerializedIdentity } from "./identity";
export {
  generateIdentity,
  sign,
  verify,
  serializeIdentity,
  deserializeIdentity,
  exportPublicKey,
  importPublicKey,
  deriveKey,
  toBase64,
  fromBase64,
} from "./identity";

export type { EphemeralKeypair, HandshakeResult } from "./handshake";
export {
  generateEphemeralKeypair,
  exportEphemeralPublicKey,
  importEphemeralPublicKey,
  performHandshake,
  sessionKeysMatch,
} from "./handshake";

export type { EncryptedMessage, MessageMetadata } from "./cipher";
export {
  encrypt,
  decrypt,
  encryptText,
  decryptText,
  serializeEncryptedMessage,
  deserializeEncryptedMessage,
  decodeMetadata,
} from "./cipher";

export type { SessionConfig, OutgoingMessage, IncomingMessage, SessionStats } from "./session";
export { Session } from "./session";

export { SymmetricRatchet } from "./ratchet";

export type { Fingerprint } from "./fingerprint";
export {
  generateFingerprint,
  generatePairFingerprint,
  fingerprintsMatch,
  parseFingerprint,
} from "./fingerprint";
import { useState } from "react";
import { generateFingerprint, generatePairFingerprint, fingerprintsMatch } from "@bridgechat/crypto";

interface Props {
    localPublicKey: Uint8Array;
    remotePublicKey: Uint8Array;
    remoteName?: string;
    onVerified: () => void;
    onCancel: () => void;
}

export function FingerprintVerify({ localPublicKey, remotePublicKey, remoteName, onVerified, onCancel }: Props) {
    const pairFp = generatePairFingerprint(localPublicKey, remotePublicKey);
    const [confirmed, setConfirmed] = useState(false);

    return (
        <div style={styles.overlay}>
            <div style={styles.dialog}>
                <h2 style={styles.title}>Identität prüfen</h2>
                <p style={styles.hint}>
                    Vergleiche diesen Fingerabdruck mit {remoteName ?? "dem anderen Gerät"} — <strong>auf einem anderen Kanal</strong>.
                </p>
                <div style={styles.fpGrid}>
                    {pairFp.groups.map((g, i) => (
                        <div key={i} style={styles.fpGroup}>{g}</div>
                    ))}
                </div>
                <label style={styles.checkLabel}>
                    <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
                    &nbsp;Fingerabdrücke stimmen überein
                </label>
                <div style={styles.actions}>
                    <button style={styles.cancelBtn} onClick={onCancel}>Abbrechen</button>
                    <button style={{ ...styles.confirmBtn, opacity: confirmed ? 1 : 0.4 }} disabled={!confirmed} onClick={onVerified}>
                        Bestätigen
                    </button>
                </div>
            </div>
        </div>
    );
}

const styles: Record<string, React.CSSProperties> = {
    overlay: { position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 },
    dialog: { backgroundColor: "#1e1e1e", borderRadius: "12px", padding: "28px", maxWidth: "420px", width: "90%", color: "#e0e0e0" },
    title: { margin: "0 0 12px", fontSize: "18px" },
    hint: { fontSize: "13px", color: "#aaa", marginBottom: "20px" },
    fpGrid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px", marginBottom: "20px" },
    fpGroup: { backgroundColor: "#2d2d2d", borderRadius: "6px", padding: "10px", textAlign: "center", fontFamily: "monospace", fontSize: "16px", fontWeight: 700, letterSpacing: "2px" },
    checkLabel: { display: "flex", alignItems: "center", fontSize: "13px", marginBottom: "20px", cursor: "pointer" },
    actions: { display: "flex", gap: "10px", justifyContent: "flex-end" },
    cancelBtn: { padding: "8px 16px", borderRadius: "8px", border: "1px solid #444", backgroundColor: "transparent", color: "#aaa", cursor: "pointer" },
    confirmBtn: { padding: "8px 16px", borderRadius: "8px", border: "none", backgroundColor: "#4caf50", color: "#fff", cursor: "pointer", fontWeight: 600 },
};

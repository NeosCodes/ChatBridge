import { useState } from "react";
import { createInvite, encodeInvite } from "@bridgechat/app";

interface Props {
    roomId: string;
    wsUrl: string;
    roomName?: string;
    onClose: () => void;
}

export function InviteDialog({ roomId, wsUrl, roomName, onClose }: Props) {
    const invite = createInvite(roomId, wsUrl, roomName);
    const code = encodeInvite(invite);
    const [copied, setCopied] = useState(false);

    function copy(text: string): void {
        navigator.clipboard.writeText(text).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    }

    return (
        <div style={styles.overlay}>
            <div style={styles.dialog}>
                <h2 style={styles.title}>Einladen</h2>

                <div style={styles.section}>
                    <label style={styles.label}>Einladungscode</label>
                    <div style={styles.row}>
                        <input style={styles.input} value={code} readOnly />
                        <button style={styles.btn} onClick={() => copy(code)}>{copied ? "Kopiert!" : "Kopieren"}</button>
                    </div>
                    <p style={styles.hint}>
                        Teile diesen Code mit anderen — er enthält die Server-Adresse und Raum-ID.
                    </p>
                </div>

                <div style={styles.info}>
                    <span style={styles.infoIcon}>ℹ</span>
                    Andere müssen sich im gleichen Netzwerk befinden oder du benötigst Port-Forwarding für Verbindungen aus dem Internet.
                </div>

                <button style={styles.closeBtn} onClick={onClose}>Schließen</button>
            </div>
        </div>
    );
}

const styles: Record<string, React.CSSProperties> = {
    overlay: { position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 },
    dialog: { backgroundColor: "#1e1e1e", borderRadius: "12px", padding: "28px", maxWidth: "500px", width: "90%", color: "#e0e0e0" },
    title: { margin: "0 0 20px", fontSize: "18px" },
    section: { marginBottom: "20px" },
    label: { display: "block", fontSize: "12px", color: "#888", marginBottom: "6px", textTransform: "uppercase" },
    row: { display: "flex", gap: "8px" },
    input: { flex: 1, padding: "8px", borderRadius: "6px", border: "1px solid #444", backgroundColor: "#2d2d2d", color: "#e0e0e0", fontSize: "13px", fontFamily: "monospace" },
    btn: { padding: "8px 14px", borderRadius: "6px", border: "none", backgroundColor: "#4f83cc", color: "#fff", cursor: "pointer", whiteSpace: "nowrap" },
    hint: { fontSize: "12px", color: "#666", margin: "6px 0 0" },
    info: { backgroundColor: "#1a2a3a", border: "1px solid #2a4a6a", borderRadius: "8px", padding: "12px", fontSize: "12px", color: "#7ab", marginBottom: "20px", display: "flex", gap: "8px", alignItems: "flex-start" },
    infoIcon: { flexShrink: 0, fontWeight: 700 },
    closeBtn: { width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #444", backgroundColor: "transparent", color: "#aaa", cursor: "pointer" },
};

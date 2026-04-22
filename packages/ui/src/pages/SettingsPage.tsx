import { type Identity } from "@bridgechat/crypto";
import { generateFingerprint } from "@bridgechat/crypto";
import { clearIdentity } from "@bridgechat/app";

interface Props {
    identity: Identity;
    onNameChange: (name: string) => void;
    onClose: () => void;
}

export function SettingsPage({ identity, onNameChange, onClose }: Props) {
    const fingerprint = generateFingerprint(identity.publicKey);

    function handleReset(): void {
        if (confirm("Identität zurücksetzen? Alle Verbindungen gehen verloren.")) {
            clearIdentity();
            window.location.reload();
        }
    }

    return (
        <div style={styles.overlay}>
            <div style={styles.panel}>
                <div style={styles.header}>
                    <h2 style={styles.title}>Einstellungen</h2>
                    <button style={styles.closeBtn} onClick={onClose}>✕</button>
                </div>

                <div style={styles.section}>
                    <label style={styles.label}>Anzeigename</label>
                    <input
                        style={styles.input}
                        defaultValue={identity.displayName ?? ""}
                        onBlur={e => { if (e.target.value.trim()) onNameChange(e.target.value.trim()); }}
                        placeholder="Anonym"
                    />
                </div>

                <div style={styles.section}>
                    <label style={styles.label}>Mein Fingerabdruck</label>
                    <div style={styles.fpGrid}>
                        {fingerprint.groups.map((g, i) => (
                            <div key={i} style={styles.fpGroup}>{g}</div>
                        ))}
                    </div>
                    <p style={styles.hint}>
                        Teile diesen Fingerabdruck auf einem anderen Kanal, damit andere deine Identität prüfen können.
                    </p>
                </div>

                <div style={styles.section}>
                    <label style={styles.label}>Identität</label>
                    <button style={styles.dangerBtn} onClick={handleReset}>Identität zurücksetzen</button>
                </div>
            </div>
        </div>
    );
}

const styles: Record<string, React.CSSProperties> = {
    overlay: { position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.7)", display: "flex", justifyContent: "flex-end", zIndex: 100 },
    panel: { width: "360px", height: "100%", backgroundColor: "#1e1e1e", padding: "24px", overflowY: "auto", color: "#e0e0e0" },
    header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "28px" },
    title: { margin: 0, fontSize: "18px" },
    closeBtn: { background: "none", border: "none", color: "#aaa", fontSize: "18px", cursor: "pointer" },
    section: { marginBottom: "28px" },
    label: { display: "block", fontSize: "12px", color: "#888", marginBottom: "8px", textTransform: "uppercase" },
    input: { width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #444", backgroundColor: "#2d2d2d", color: "#e0e0e0", fontSize: "14px", boxSizing: "border-box" },
    fpGrid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "6px", marginBottom: "8px" },
    fpGroup: { backgroundColor: "#2d2d2d", borderRadius: "6px", padding: "8px", textAlign: "center", fontFamily: "monospace", fontSize: "14px", fontWeight: 700 },
    hint: { fontSize: "12px", color: "#666", margin: 0 },
    dangerBtn: { padding: "10px 16px", borderRadius: "8px", border: "1px solid #ef5350", backgroundColor: "transparent", color: "#ef5350", cursor: "pointer" },
};

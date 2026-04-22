import { useState } from "react";
import { parseInviteFromCurrentUrl } from "@bridgechat/app";

interface Props {
    displayName: string;
    isElectron: boolean;
    onNameChange: (name: string) => void;
    onCreate: () => void;
    onJoin: (codeOrUrl: string) => void;
    error?: string;
}

export function WelcomePage({ displayName, isElectron, onNameChange, onCreate, onJoin, error }: Props) {
    const [joinInput, setJoinInput] = useState(() => {
        const invite = parseInviteFromCurrentUrl();
        return invite ? btoa(JSON.stringify(invite)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "") : "";
    });
    const [nameInput, setNameInput] = useState(displayName);

    return (
        <div style={styles.page}>
            <div style={styles.card}>
                <div style={styles.logo}>🔐 BridgeChat</div>
                <p style={styles.tagline}>Ende-zu-Ende verschlüsselt · Peer-to-Peer · Kein Cloud-Server</p>

                <div style={styles.field}>
                    <label style={styles.label}>Dein Name</label>
                    <input
                        style={styles.input}
                        value={nameInput}
                        onChange={e => setNameInput(e.target.value)}
                        placeholder="Anonym"
                        onBlur={() => { if (nameInput.trim()) onNameChange(nameInput.trim()); }}
                    />
                </div>

                {isElectron ? (
                    <button style={styles.primaryBtn} onClick={onCreate}>
                        Neuen Raum erstellen
                    </button>
                ) : (
                    <div style={styles.hostNote}>
                        <strong>Raum erstellen</strong> erfordert die <strong>Desktop-App</strong> — sie startet den lokalen Server auf deinem Gerät.
                    </div>
                )}

                <div style={styles.divider}>oder beitreten</div>

                <div style={styles.field}>
                    <label style={styles.label}>Einladungscode eingeben</label>
                    <div style={styles.row}>
                        <input
                            style={styles.input}
                            value={joinInput}
                            onChange={e => setJoinInput(e.target.value)}
                            placeholder="Einladungscode…"
                        />
                        <button
                            style={{ ...styles.secondaryBtn, opacity: joinInput.trim() ? 1 : 0.4 }}
                            onClick={() => {
                                if (!joinInput.trim()) return;
                                if (nameInput.trim()) onNameChange(nameInput.trim());
                                onJoin(joinInput.trim());
                            }}
                            disabled={!joinInput.trim()}
                        >
                            Beitreten
                        </button>
                    </div>
                </div>

                {error && <div style={styles.error}>{error}</div>}
            </div>
        </div>
    );
}

const styles: Record<string, React.CSSProperties> = {
    page: { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#121212" },
    card: { backgroundColor: "#1e1e1e", borderRadius: "16px", padding: "40px", maxWidth: "420px", width: "90%", color: "#e0e0e0" },
    logo: { fontSize: "28px", fontWeight: 700, textAlign: "center", marginBottom: "8px" },
    tagline: { textAlign: "center", color: "#888", fontSize: "12px", marginBottom: "32px" },
    field: { marginBottom: "16px" },
    label: { display: "block", fontSize: "12px", color: "#888", marginBottom: "6px", textTransform: "uppercase" },
    row: { display: "flex", gap: "8px" },
    input: { flex: 1, padding: "10px", borderRadius: "8px", border: "1px solid #444", backgroundColor: "#2d2d2d", color: "#e0e0e0", fontSize: "14px" },
    primaryBtn: { width: "100%", padding: "12px", borderRadius: "8px", border: "none", backgroundColor: "#4f83cc", color: "#fff", fontSize: "15px", fontWeight: 600, cursor: "pointer", marginBottom: "12px" },
    secondaryBtn: { padding: "10px 16px", borderRadius: "8px", border: "1px solid #4f83cc", backgroundColor: "transparent", color: "#4f83cc", cursor: "pointer", whiteSpace: "nowrap" },
    divider: { textAlign: "center", color: "#555", margin: "16px 0", fontSize: "13px" },
    hostNote: { backgroundColor: "#1e2a1e", border: "1px solid #2a4a2a", borderRadius: "8px", padding: "12px", fontSize: "13px", color: "#8bc", marginBottom: "12px" },
    error: { backgroundColor: "#2a1e1e", border: "1px solid #4a2a2a", borderRadius: "8px", padding: "10px", fontSize: "13px", color: "#f88", marginTop: "12px" },
};

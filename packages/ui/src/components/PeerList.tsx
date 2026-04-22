import { type User } from "@bridgechat/shared";

interface Props {
    peers: Map<string, User>;
}

export function PeerList({ peers }: Props) {
    const list = [...peers.values()];

    return (
        <div style={styles.panel}>
            <div style={styles.title}>Teilnehmer ({list.length})</div>
            {list.length === 0 && <div style={styles.empty}>Niemand im Raum</div>}
            {list.map(peer => (
                <div key={peer.peerId} style={styles.peer}>
                    <div style={styles.avatar}>{(peer.displayName ?? peer.peerId).slice(0, 1).toUpperCase()}</div>
                    <div style={styles.info}>
                        <span style={styles.name}>{peer.displayName ?? peer.peerId.slice(0, 12)}</span>
                        {peer.verified && <span style={styles.verified}>✓</span>}
                    </div>
                </div>
            ))}
        </div>
    );
}

const styles: Record<string, React.CSSProperties> = {
    panel: { width: "200px", borderLeft: "1px solid #333", backgroundColor: "#161616", padding: "12px", overflowY: "auto" },
    title: { fontSize: "12px", fontWeight: 700, color: "#888", textTransform: "uppercase", marginBottom: "12px" },
    empty: { fontSize: "13px", color: "#555" },
    peer: { display: "flex", alignItems: "center", gap: "8px", padding: "6px 0" },
    avatar: { width: "32px", height: "32px", borderRadius: "50%", backgroundColor: "#4f83cc", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: "14px" },
    info: { display: "flex", alignItems: "center", gap: "4px" },
    name: { fontSize: "13px", color: "#e0e0e0" },
    verified: { color: "#4caf50", fontSize: "12px" },
};

import { FUN_MODES, type FunModeId } from "../lib/fun-modes";

interface Props {
    active: FunModeId;
    onChange: (id: FunModeId) => void;
    onClose: () => void;
}

export function FunModeSelector({ active, onChange, onClose }: Props) {
    return (
        <div style={styles.overlay} onClick={onClose}>
            <div style={styles.panel} onClick={e => e.stopPropagation()}>
                <div style={styles.title}>Fun Mode</div>
                <div style={styles.grid}>
                    {FUN_MODES.map(mode => (
                        <button
                            key={mode.id}
                            style={{ ...styles.chip, ...(active === mode.id ? styles.chipActive : {}) }}
                            onClick={() => { onChange(mode.id); onClose(); }}
                            title={mode.label}
                        >
                            <span style={styles.emoji}>{mode.emoji}</span>
                            <span style={styles.chipLabel}>{mode.label}</span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}

const styles: Record<string, React.CSSProperties> = {
    overlay: { position: "fixed", inset: 0, zIndex: 100 },
    panel: {
        position: "absolute", bottom: "70px", left: "12px",
        backgroundColor: "#1e1e1e", border: "1px solid #444", borderRadius: "12px",
        padding: "12px", boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
        minWidth: "260px",
    },
    title: { fontSize: "11px", color: "#666", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "8px" },
    grid: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" },
    chip: {
        display: "flex", flexDirection: "column", alignItems: "center", gap: "2px",
        padding: "8px 6px", borderRadius: "8px", border: "1px solid #333",
        backgroundColor: "#2d2d2d", color: "#ccc", cursor: "pointer", fontSize: "12px",
    },
    chipActive: { backgroundColor: "#4f83cc22", border: "1px solid #4f83cc", color: "#fff" },
    emoji: { fontSize: "18px" },
    chipLabel: { fontSize: "10px" },
};

import { useState, useRef, type KeyboardEvent } from "react";
import { getFunMode, type FunModeId } from "../lib/fun-modes";
import { FunModeSelector } from "./FunModeSelector";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface Props {
    onSend: (text: string, funMode: FunModeId) => void;
    onSendImage: (data: string, mimeType: string) => void;
    funMode: FunModeId;
    onFunModeChange: (id: FunModeId) => void;
    disabled?: boolean;
    placeholder?: string;
}

export function MessageInput({ onSend, onSendImage, funMode, onFunModeChange, disabled, placeholder = "Nachricht schreiben…" }: Props) {
    const [value, setValue] = useState("");
    const [showModes, setShowModes] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    const mode = getFunMode(funMode);
    const isEncoded = funMode !== "none";

    function handleSend(): void {
        if (!value.trim()) return;
        const encoded = isEncoded ? mode.encode(value.trim()) : value.trim();
        onSend(encoded, funMode);
        setValue("");
    }

    function handleKey(e: KeyboardEvent<HTMLTextAreaElement>): void {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    }

    function handleFile(e: React.ChangeEvent<HTMLInputElement>): void {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > MAX_IMAGE_BYTES) {
            alert("Bild zu groß (max. 5 MB)");
            e.target.value = "";
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const result = reader.result as string;
            const base64 = result.split(",")[1];
            if (base64) onSendImage(base64, file.type);
        };
        reader.readAsDataURL(file);
        e.target.value = "";
    }

    return (
        <div style={styles.wrapper}>
            {showModes && (
                <FunModeSelector
                    active={funMode}
                    onChange={onFunModeChange}
                    onClose={() => setShowModes(false)}
                />
            )}
            <input
                ref={fileRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleFile}
            />
            <button
                style={styles.imageBtn}
                onClick={() => fileRef.current?.click()}
                disabled={disabled}
                title="Bild senden"
            >
                📎
            </button>
            <button
                style={{ ...styles.modeBtn, ...(isEncoded ? styles.modeBtnActive : {}) }}
                onClick={() => setShowModes(v => !v)}
                disabled={disabled}
                title={`Fun Mode: ${mode.label}`}
            >
                {mode.emoji}
                {isEncoded && <span style={styles.modeBadge}>{mode.label}</span>}
            </button>
            <textarea
                style={{ ...styles.textarea, ...(isEncoded ? styles.textareaEncoded : {}) }}
                value={value}
                onChange={e => setValue(e.target.value)}
                onKeyDown={handleKey}
                placeholder={isEncoded ? `${mode.label}-Modus aktiv…` : placeholder}
                disabled={disabled}
                rows={2}
            />
            <button style={styles.button} onClick={handleSend} disabled={disabled || !value.trim()}>
                Senden
            </button>
        </div>
    );
}

const styles: Record<string, React.CSSProperties> = {
    wrapper: { position: "relative", display: "flex", gap: "8px", padding: "12px", borderTop: "1px solid #333", backgroundColor: "#1a1a1a", alignItems: "flex-end" },
    imageBtn: { padding: "8px 10px", borderRadius: "8px", border: "1px solid #444", backgroundColor: "#2d2d2d", cursor: "pointer", fontSize: "16px", flexShrink: 0 },
    modeBtn: { display: "flex", alignItems: "center", gap: "4px", padding: "8px 10px", borderRadius: "8px", border: "1px solid #444", backgroundColor: "#2d2d2d", cursor: "pointer", fontSize: "16px", flexShrink: 0, color: "#aaa" },
    modeBtnActive: { backgroundColor: "#4f83cc22", border: "1px solid #4f83cc", color: "#fff" },
    modeBadge: { fontSize: "10px", color: "#4f83cc" },
    textarea: { flex: 1, resize: "none", padding: "8px", borderRadius: "8px", border: "1px solid #444", backgroundColor: "#2d2d2d", color: "#e0e0e0", fontSize: "14px", fontFamily: "inherit" },
    textareaEncoded: { border: "1px solid #4f83cc55", backgroundColor: "#1a2a3a" },
    button: { padding: "0 20px", borderRadius: "8px", border: "none", backgroundColor: "#4f83cc", color: "#fff", cursor: "pointer", fontWeight: 600, height: "38px", flexShrink: 0 },
};

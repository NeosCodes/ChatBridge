import { useEffect, useRef, useState } from "react";
import { type ChatMessage } from "@bridgechat/shared";
import { getFunMode, type FunModeId } from "../lib/fun-modes";

interface Props {
    messages: ChatMessage[];
    selfId?: string;
}

export function MessageList({ messages, selfId }: Props) {
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    return (
        <div style={styles.list}>
            {messages.map(msg => {
                const isSelf = msg.senderId === selfId || msg.senderId === "self";
                return (
                    <div key={msg.id} style={{ ...styles.bubble, ...(isSelf ? styles.self : styles.other) }}>
                        {!isSelf && (
                            <span style={styles.sender}>{msg.senderName ?? msg.senderId.slice(0, 8)}</span>
                        )}
                        {msg.imageData ? (
                            <ImageBubble data={msg.imageData} mimeType={msg.mimeType ?? "image/png"} isSelf={isSelf} />
                        ) : (
                            <TextBubble text={msg.text ?? ""} funMode={msg.funMode as FunModeId | undefined} isSelf={isSelf} />
                        )}
                        <span style={styles.time}>{formatTime(msg.timestamp)}</span>
                    </div>
                );
            })}
            <div ref={bottomRef} />
        </div>
    );
}

function TextBubble({ text, funMode, isSelf }: { text: string; funMode?: FunModeId; isSelf: boolean }) {
    const [decoded, setDecoded] = useState(false);

    if (!funMode || funMode === "none") {
        return <span style={styles.text}>{text}</span>;
    }

    const mode = getFunMode(funMode);
    const displayText = decoded ? mode.decode(text) : text;

    return (
        <div>
            <span style={styles.modePill}>
                {mode.emoji} {mode.label}
            </span>
            <span style={{ ...styles.text, fontFamily: funMode === "morse" || funMode === "binary" ? "monospace" : "inherit" }}>
                {displayText}
            </span>
            <button
                style={{ ...styles.decodeBtn, ...(isSelf ? styles.decodeBtnSelf : {}) }}
                onClick={() => setDecoded(v => !v)}
                title={decoded ? "Encoded anzeigen" : "Entschlüsseln"}
            >
                {decoded ? "🔒" : "🔓"} {decoded ? "Original" : "Decode"}
            </button>
        </div>
    );
}

function ImageBubble({ data, mimeType, isSelf }: { data: string; mimeType: string; isSelf: boolean }) {
    const [expanded, setExpanded] = useState(false);
    const src = `data:${mimeType};base64,${data}`;

    function download(): void {
        const ext = mimeType.split("/")[1] ?? "png";
        const a = document.createElement("a");
        a.href = src;
        a.download = `bild.${ext}`;
        a.click();
    }

    return (
        <div style={styles.imageWrapper}>
            <img
                src={src}
                alt="Bild"
                style={{ ...styles.image, cursor: "pointer", border: isSelf ? "none" : "1px solid #444" }}
                onClick={() => setExpanded(true)}
            />
            <button
                style={{ ...styles.dlBtn, ...(isSelf ? styles.dlBtnSelf : styles.dlBtnOther) }}
                onClick={download}
                title="Herunterladen"
            >
                ⬇
            </button>
            {expanded && (
                <div style={styles.lightbox} onClick={() => setExpanded(false)}>
                    <img src={src} alt="Vollbild" style={styles.lightboxImg} onClick={e => e.stopPropagation()} />
                </div>
            )}
        </div>
    );
}

function formatTime(ts: number): string {
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const styles: Record<string, React.CSSProperties> = {
    list: { flex: 1, overflowY: "auto", padding: "12px", display: "flex", flexDirection: "column", gap: "8px" },
    bubble: { maxWidth: "70%", padding: "8px 12px", borderRadius: "12px", display: "flex", flexDirection: "column", gap: "2px" },
    self: { alignSelf: "flex-end", backgroundColor: "#4f83cc", color: "#fff" },
    other: { alignSelf: "flex-start", backgroundColor: "#2d2d2d", color: "#e0e0e0" },
    sender: { fontSize: "11px", opacity: 0.7 },
    text: { fontSize: "14px", wordBreak: "break-word" },
    time: { fontSize: "10px", opacity: 0.5, alignSelf: "flex-end" },
    modePill: { display: "inline-block", fontSize: "10px", opacity: 0.7, marginBottom: "2px", marginRight: "4px" },
    decodeBtn: { display: "inline-block", marginTop: "4px", fontSize: "11px", padding: "2px 6px", borderRadius: "4px", border: "none", backgroundColor: "rgba(0,0,0,0.2)", color: "#ccc", cursor: "pointer" },
    decodeBtnSelf: { backgroundColor: "rgba(255,255,255,0.2)", color: "#fff" },
    imageWrapper: { position: "relative", display: "inline-block" },
    image: { maxWidth: "260px", maxHeight: "260px", borderRadius: "8px", objectFit: "contain", display: "block" },
    dlBtn: { position: "absolute", bottom: "6px", right: "6px", border: "none", borderRadius: "6px", width: "28px", height: "28px", cursor: "pointer", fontSize: "13px", display: "flex", alignItems: "center", justifyContent: "center", opacity: 0.85 },
    dlBtnSelf: { backgroundColor: "rgba(0,0,0,0.35)", color: "#fff" },
    dlBtnOther: { backgroundColor: "rgba(0,0,0,0.45)", color: "#fff" },
    lightbox: { position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, cursor: "zoom-out" },
    lightboxImg: { maxWidth: "90vw", maxHeight: "90vh", borderRadius: "8px", objectFit: "contain" },
};

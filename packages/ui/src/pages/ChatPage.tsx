import { useState } from "react";
import { type Identity } from "@bridgechat/crypto";
import { type User } from "@bridgechat/shared";
import { type Store, type AppState, RoomManager, encryptExport, decryptExport } from "@bridgechat/app";
import { MessageList } from "../components/MessageList";
import { MessageInput } from "../components/MessageInput";
import { PeerList } from "../components/PeerList";
import { InviteDialog } from "../components/InviteDialog";
import { useChat } from "../hooks/useChat";
import { type FunModeId } from "../lib/fun-modes";

interface Props {
    identity: Identity;
    roomId: string;
    wsUrl: string;
    roomName?: string;
    peers: Map<string, User>;
    store: Store<AppState>;
    roomManager: RoomManager;
    isPublic?: boolean;
    onLeave: () => void;
}

export function ChatPage({ identity, roomId, wsUrl, roomName, peers, store, roomManager, isPublic, onLeave }: Props) {
    const [showInvite, setShowInvite] = useState(false);
    const [funMode, setFunMode] = useState<FunModeId>("none");
    const { messages, sendMessage, sendImage } = useChat(store, roomManager);

    function handleExport(): void {
        const json = encryptExport(identity, messages);
        const blob = new Blob([json], { type: "application/octet-stream" });
        const date = new Date().toISOString().slice(0, 10);
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `bridgechat-export-${date}.bce`;
        a.click();
        URL.revokeObjectURL(a.href);
    }

    function handleImport(): void {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".bce";
        input.style.display = "none";
        document.body.appendChild(input);
        input.onchange = () => {
            const file = input.files?.[0];
            document.body.removeChild(input);
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const imported = decryptExport(identity, reader.result as string);
                    store.setState(s => ({
                        ...s,
                        messages: [...imported, ...s.messages.filter(m => !imported.find(i => i.id === m.id))],
                    }));
                } catch (e) {
                    alert(e instanceof Error ? e.message : "Import fehlgeschlagen");
                }
            };
            reader.readAsText(file);
        };
        input.click();
    }

    return (
        <div style={styles.page}>
            <div style={styles.header}>
                <div style={styles.roomInfo}>
                    <span style={styles.roomName}>{roomName ?? "Raum"}</span>
                    <div style={styles.roomMeta}>
                        <span style={styles.roomId}>{peers.size + 1} Teilnehmer</span>
                        {isPublic !== undefined && (
                            <span style={{ ...styles.netBadge, ...(isPublic ? styles.netPublic : styles.netLan) }}>
                                {isPublic ? "🌐 Internet" : "🏠 LAN"}
                            </span>
                        )}
                    </div>
                </div>
                <div style={styles.headerActions}>
                    <button style={styles.iconBtn} onClick={() => setShowInvite(true)}>+ Einladen</button>
                    <button style={styles.iconBtn} onClick={handleExport} disabled={messages.length === 0} title="Chat verschlüsselt exportieren">⬇ Export</button>
                    <button style={styles.iconBtn} onClick={handleImport} title="Chat-Export importieren">⬆ Import</button>
                    <button style={styles.iconBtn} onClick={onLeave}>Verlassen</button>
                </div>
            </div>

            <div style={styles.body}>
                <div style={styles.chatArea}>
                    <MessageList messages={messages} selfId="self" />
                    <MessageInput
                        onSend={sendMessage}
                        onSendImage={sendImage}
                        funMode={funMode}
                        onFunModeChange={setFunMode}
                    />
                </div>
                <PeerList peers={peers} />
            </div>

            {showInvite && (
                <InviteDialog
                    roomId={roomId}
                    wsUrl={wsUrl}
                    roomName={roomName}
                    onClose={() => setShowInvite(false)}
                />
            )}
        </div>
    );
}

const styles: Record<string, React.CSSProperties> = {
    page: { height: "100vh", display: "flex", flexDirection: "column", backgroundColor: "#121212", color: "#e0e0e0" },
    header: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 20px", borderBottom: "1px solid #333", backgroundColor: "#1a1a1a" },
    roomInfo: { display: "flex", flexDirection: "column" },
    roomName: { fontWeight: 700, fontSize: "16px" },
    roomMeta: { display: "flex", alignItems: "center", gap: "8px" },
    roomId: { fontSize: "11px", color: "#666", fontFamily: "monospace" },
    netBadge: { fontSize: "10px", padding: "1px 6px", borderRadius: "4px", fontWeight: 600 },
    netPublic: { backgroundColor: "#1a3a1a", color: "#4caf50", border: "1px solid #2a5a2a" },
    netLan: { backgroundColor: "#1a2a3a", color: "#64b5f6", border: "1px solid #2a4a6a" },
    headerActions: { display: "flex", gap: "8px" },
    iconBtn: { padding: "6px 12px", borderRadius: "6px", border: "1px solid #444", backgroundColor: "transparent", color: "#aaa", cursor: "pointer", fontSize: "13px" },
    body: { flex: 1, display: "flex", overflow: "hidden" },
    chatArea: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
};

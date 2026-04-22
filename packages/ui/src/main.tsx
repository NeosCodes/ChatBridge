import { useState } from "react";
import { useIdentity } from "./hooks/useIdentity";
import { useRoom } from "./hooks/useRoom";
import { WelcomePage } from "./pages/WelcomePage";
import { ChatPage } from "./pages/ChatPage";
import { SettingsPage } from "./pages/SettingsPage";

export function App() {
    const { identity, updateDisplayName } = useIdentity();
    const { roomId, wsUrl, connectionState, peers, createRoom, joinRoom, leaveRoom, store, manager, isElectron, isPublic } = useRoom(identity);
    const [showSettings, setShowSettings] = useState(false);
    const [error, setError] = useState<string | undefined>();

    if (!identity) return <div style={{ color: "#e0e0e0", padding: 20 }}>Lade…</div>;

    async function handleCreate(): Promise<void> {
        setError(undefined);
        try { await createRoom(); }
        catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    }

    async function handleJoin(code: string): Promise<void> {
        setError(undefined);
        try { await joinRoom(code); }
        catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    }

    return (
        <div style={{ fontFamily: "system-ui, sans-serif" }}>
            {roomId && wsUrl && manager ? (
                <ChatPage
                    identity={identity}
                    roomId={roomId}
                    wsUrl={wsUrl}
                    peers={peers}
                    store={store}
                    roomManager={manager}
                    isPublic={isPublic}
                    onLeave={leaveRoom}
                />
            ) : (
                <WelcomePage
                    displayName={identity.displayName ?? ""}
                    isElectron={isElectron}
                    onNameChange={updateDisplayName}
                    onCreate={handleCreate}
                    onJoin={handleJoin}
                    error={error}
                />
            )}
            {showSettings && (
                <SettingsPage
                    identity={identity}
                    onNameChange={updateDisplayName}
                    onClose={() => setShowSettings(false)}
                />
            )}
        </div>
    );
}

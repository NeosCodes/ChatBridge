import { useState, useEffect, useRef } from "react";
import { type Identity } from "@bridgechat/crypto";
import { type User, type ConnectionState } from "@bridgechat/shared";
import { createAppStore, RoomManager } from "@bridgechat/app";
import { decodeInvite } from "@bridgechat/app";

declare global {
    interface Window {
        electronBridge?: {
            isElectron: boolean;
            startServer: (port?: number) => Promise<{
                ok: boolean;
                localUrl?: string;
                publicUrl?: string;
                isPublic?: boolean;
                ip?: string;
                port?: number;
                error?: string;
            }>;
            stopServer: () => Promise<{ ok: boolean }>;
        };
    }
}

export const isElectron = typeof window !== "undefined" && !!window.electronBridge?.isElectron;

export function useRoom(identity: Identity | null) {
    const store = useRef(createAppStore()).current;
    const managerRef = useRef<RoomManager | null>(null);

    const [connectionState, setConnectionState] = useState<ConnectionState>("disconnected");
    const [peers, setPeers] = useState<Map<string, User>>(new Map());
    const [roomId, setRoomId] = useState<string | null>(null);
    const [wsUrl, setWsUrl] = useState<string | null>(null);
    const [isPublic, setIsPublic] = useState(false);

    useEffect(() => {
        if (!identity) return;
        managerRef.current = new RoomManager({ store });
        const unsub = store.subscribe(state => {
            setConnectionState(state.connectionState);
            setPeers(new Map(state.peers));
            setRoomId(state.currentRoom?.id ?? null);
        });
        return () => {
            unsub();
            managerRef.current?.leave();
            if (isElectron) window.electronBridge?.stopServer();
        };
    }, [identity]);

    async function createRoom(name?: string): Promise<{ roomId: string; wsUrl: string }> {
        if (!identity || !managerRef.current) throw new Error("Keine Identität");
        if (!isElectron) throw new Error("Hosting erfordert die Desktop-App");

        const res = await window.electronBridge!.startServer();
        if (!res.ok || !res.localUrl || !res.publicUrl) {
            throw new Error(res.error ?? "Server konnte nicht gestartet werden");
        }

        // Host connects via localhost (reliable), guests get publicUrl in invite
        setWsUrl(res.publicUrl);
        setIsPublic(res.isPublic ?? false);
        const result = await managerRef.current.host(identity, res.localUrl, name);
        return { ...result, wsUrl: res.publicUrl };
    }

    async function joinRoom(wsUrlOrCode: string, roomIdParam?: string): Promise<void> {
        if (!identity || !managerRef.current) throw new Error("Keine Identität");

        let resolvedWsUrl = wsUrlOrCode;
        let resolvedRoomId = roomIdParam ?? "";

        if (!wsUrlOrCode.startsWith("ws")) {
            const invite = decodeInvite(wsUrlOrCode);
            if (!invite) throw new Error("Ungültiger Einladungscode");
            resolvedWsUrl = invite.wsUrl;
            resolvedRoomId = invite.roomId;
        }

        setWsUrl(resolvedWsUrl);
        setIsPublic(false);
        await managerRef.current.join(identity, resolvedWsUrl, resolvedRoomId);
    }

    function leaveRoom(): void {
        managerRef.current?.leave();
        setWsUrl(null);
        setIsPublic(false);
        if (isElectron) window.electronBridge?.stopServer();
    }

    const manager = managerRef.current;
    return { roomId, wsUrl, connectionState, peers, createRoom, joinRoom, leaveRoom, store, manager, isElectron, isPublic };
}

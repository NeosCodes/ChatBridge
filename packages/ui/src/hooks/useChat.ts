import { useState, useEffect } from "react";
import { type ChatMessage } from "@bridgechat/shared";
import { Chat, RoomManager, type AppState, Store } from "@bridgechat/app";
import { type FunModeId } from "../lib/fun-modes";

export function useChat(store: Store<AppState>, roomManager: RoomManager | null) {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [chat] = useState(() => roomManager ? new Chat(store, roomManager) : null);

    useEffect(() => {
        if (!chat) return;
        return chat.subscribe(setMessages);
    }, [chat]);

    function sendMessage(text: string, funMode: FunModeId = "none"): void {
        if (!text.trim()) return;
        chat?.sendText(text.trim(), funMode);
    }

    function sendImage(data: string, mimeType: string): void {
        chat?.sendImage(data, mimeType);
    }

    return { messages, sendMessage, sendImage };
}

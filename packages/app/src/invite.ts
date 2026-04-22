export interface InviteData {
    roomId: string;
    wsUrl: string;
    roomName?: string;
    createdAt: number;
    expiresAt?: number;
}

export function createInvite(roomId: string, wsUrl: string, roomName?: string, ttlMs?: number): InviteData {
    return {
        roomId,
        wsUrl,
        roomName,
        createdAt: Date.now(),
        expiresAt: ttlMs ? Date.now() + ttlMs : undefined,
    };
}

export function encodeInvite(invite: InviteData): string {
    const json = JSON.stringify(invite);
    return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

export function decodeInvite(encoded: string): InviteData | null {
    try {
        const padded = encoded.replace(/-/g, "+").replace(/_/g, "/");
        const remainder = padded.length % 4;
        const base64 = remainder ? padded + "=".repeat(4 - remainder) : padded;
        const json = atob(base64);
        const data = JSON.parse(json) as InviteData;
        if (typeof data.roomId !== "string") return null;
        return data;
    } catch {
        return null;
    }
}

export function isInviteExpired(invite: InviteData): boolean {
    return invite.expiresAt !== undefined && Date.now() > invite.expiresAt;
}

export function buildInviteUrl(invite: InviteData, baseUrl?: string): string {
    const base = baseUrl ?? window.location.origin;
    const code = encodeInvite(invite);
    return `${base}/join#${code}`;
}

export function parseInviteFromUrl(url: string): InviteData | null {
    try {
        const hash = new URL(url).hash.slice(1);
        if (!hash) return null;
        return decodeInvite(hash);
    } catch {
        return null;
    }
}

export function parseInviteFromCurrentUrl(): InviteData | null {
    const hash = window.location.hash.slice(1);
    if (!hash) return null;
    return decodeInvite(hash);
}

import { WebSocketServer, WebSocket } from "ws";

interface Client {
    ws: WebSocket;
    peerId: string;
    roomId: string | null;
}

const PORT = process.env["PORT"] ? parseInt(process.env["PORT"]) : 8080;
const wss = new WebSocketServer({ port: PORT });
const clients = new Map<WebSocket, Client>();

wss.on("connection", (ws) => {
    const client: Client = { ws, peerId: "", roomId: null };
    clients.set(ws, client);

    ws.on("message", (data) => {
        try {
            const msg = JSON.parse(data.toString()) as Record<string, unknown>;
            handleMessage(client, msg);
        } catch {
            // ignore
        }
    });

    ws.on("close", () => {
        if (client.roomId) broadcastToRoom(client.roomId, { type: "peer-left", peerId: client.peerId }, client.ws);
        clients.delete(ws);
    });
});

function handleMessage(client: Client, msg: Record<string, unknown>): void {
    switch (msg["type"]) {
        case "join": {
            client.peerId = msg["peerId"] as string;
            client.roomId = msg["roomId"] as string;
            const peers = getPeersInRoom(client.roomId).filter(id => id !== client.peerId);
            send(client.ws, { type: "room-state", peers });
            broadcastToRoom(client.roomId, { type: "peer-joined", peerId: client.peerId }, client.ws);
            break;
        }
        case "leave":
            if (client.roomId) {
                broadcastToRoom(client.roomId, { type: "peer-left", peerId: client.peerId }, client.ws);
                client.roomId = null;
            }
            break;
        case "signal": {
            const target = findClient(msg["to"] as string);
            if (target) send(target.ws, { type: "signal", from: client.peerId, payload: msg["payload"] });
            break;
        }
    }
}

function getPeersInRoom(roomId: string): string[] {
    return [...clients.values()]
        .filter(c => c.roomId === roomId && c.peerId)
        .map(c => c.peerId);
}

function broadcastToRoom(roomId: string, msg: object, exclude?: WebSocket): void {
    clients.forEach(c => {
        if (c.roomId === roomId && c.ws !== exclude) send(c.ws, msg);
    });
}

function findClient(peerId: string): Client | undefined {
    return [...clients.values()].find(c => c.peerId === peerId);
}

function send(ws: WebSocket, data: object): void {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}

console.log(`Signaling-Server läuft auf Port ${PORT}`);

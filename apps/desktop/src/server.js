const { WebSocketServer, WebSocket } = require("ws");
const os = require("os");
const dgram = require("dgram");
const http = require("http");
const { URL } = require("url");

const UPNP_TIMEOUT_MS = 6000;
const SSDP_ADDR = "239.255.255.250";
const SSDP_PORT = 1900;

function getLocalIP() {
    const nets = os.networkInterfaces();
    for (const iface of Object.values(nets)) {
        for (const net of iface) {
            if (net.family === "IPv4" && !net.internal) return net.address;
        }
    }
    return "127.0.0.1";
}

function httpGet(urlStr) {
    return new Promise((resolve, reject) => {
        const u = new URL(urlStr);
        http.get({ host: u.hostname, port: u.port || 80, path: u.pathname + u.search }, (res) => {
            let data = "";
            res.on("data", d => data += d);
            res.on("end", () => resolve(data));
        }).on("error", reject);
    });
}

function httpPost(urlStr, body, headers) {
    return new Promise((resolve, reject) => {
        const u = new URL(urlStr);
        const buf = Buffer.from(body, "utf8");
        const req = http.request({
            method: "POST",
            host: u.hostname,
            port: u.port || 80,
            path: u.pathname,
            headers: { "Content-Length": buf.length, "Content-Type": "text/xml; charset=utf-8", ...headers },
        }, (res) => {
            let data = "";
            res.on("data", d => data += d);
            res.on("end", () => resolve({ status: res.statusCode, body: data }));
        });
        req.on("error", reject);
        req.write(buf);
        req.end();
    });
}

function extractXmlValue(xml, tag) {
    const m = xml.match(new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, "i"));
    return m ? m[1].trim() : null;
}

function discoverGateway(timeoutMs) {
    return new Promise((resolve) => {
        const sock = dgram.createSocket("udp4");
        let done = false;
        const finish = (result) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            try { sock.close(); } catch {}
            resolve(result);
        };

        const timer = setTimeout(() => finish(null), timeoutMs);

        const msearch = Buffer.from(
            "M-SEARCH * HTTP/1.1\r\n" +
            `HOST: ${SSDP_ADDR}:${SSDP_PORT}\r\n` +
            "MAN: \"ssdp:discover\"\r\n" +
            "MX: 3\r\n" +
            "ST: urn:schemas-upnp-org:device:InternetGatewayDevice:1\r\n\r\n"
        );

        sock.on("message", (msg) => {
            const text = msg.toString();
            const loc = text.match(/^location:\s*(.+)$/im);
            if (loc) finish(loc[1].trim());
        });

        sock.on("error", () => finish(null));

        sock.bind(() => {
            sock.send(msearch, 0, msearch.length, SSDP_PORT, SSDP_ADDR);
        });
    });
}

async function upnpAddPort(port) {
    const location = await discoverGateway(UPNP_TIMEOUT_MS);
    if (!location) return null;

    const desc = await httpGet(location);

    // Find WANIPConnection or WANPPPConnection control URL
    const serviceTypes = ["WANIPConnection:1", "WANPPPConnection:1", "WANIPConnection:2"];
    let controlUrl = null;
    let serviceType = null;

    for (const st of serviceTypes) {
        const idx = desc.indexOf(st);
        if (idx === -1) continue;
        // Look backwards for <serviceType> block, then find <controlURL>
        const block = desc.slice(Math.max(0, idx - 200), idx + 500);
        const cu = block.match(/<controlURL>([^<]+)<\/controlURL>/i);
        if (cu) {
            const base = new URL(location);
            controlUrl = cu[1].startsWith("/") ? `${base.protocol}//${base.host}${cu[1]}` : cu[1];
            serviceType = `urn:schemas-upnp-org:service:${st}`;
            break;
        }
    }

    if (!controlUrl) return null;

    const localIp = getLocalIP();

    // Add port mapping
    const addBody = `<?xml version="1.0"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
<s:Body><u:AddPortMapping xmlns:u="${serviceType}">
<NewRemoteHost></NewRemoteHost>
<NewExternalPort>${port}</NewExternalPort>
<NewProtocol>TCP</NewProtocol>
<NewInternalPort>${port}</NewInternalPort>
<NewInternalClient>${localIp}</NewInternalClient>
<NewEnabled>1</NewEnabled>
<NewPortMappingDescription>BridgeChat</NewPortMappingDescription>
<NewLeaseDuration>3600</NewLeaseDuration>
</u:AddPortMapping></s:Body></s:Envelope>`;

    const addRes = await httpPost(controlUrl, addBody, {
        SOAPAction: `"${serviceType}#AddPortMapping"`,
    });
    if (addRes.status !== 200) return null;

    // Get external IP
    const ipBody = `<?xml version="1.0"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
<s:Body><u:GetExternalIPAddress xmlns:u="${serviceType}"></u:GetExternalIPAddress></s:Body></s:Envelope>`;

    const ipRes = await httpPost(controlUrl, ipBody, {
        SOAPAction: `"${serviceType}#GetExternalIPAddress"`,
    });
    const externalIp = extractXmlValue(ipRes.body, "NewExternalIPAddress");
    if (!externalIp) return null;

    return { controlUrl, serviceType, externalIp, port };
}

async function upnpRemovePort(controlUrl, serviceType, port) {
    const body = `<?xml version="1.0"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
<s:Body><u:DeletePortMapping xmlns:u="${serviceType}">
<NewRemoteHost></NewRemoteHost>
<NewExternalPort>${port}</NewExternalPort>
<NewProtocol>TCP</NewProtocol>
</u:DeletePortMapping></s:Body></s:Envelope>`;
    try { await httpPost(controlUrl, body, { SOAPAction: `"${serviceType}#DeletePortMapping"` }); } catch {}
}

class HostServer {
    constructor() {
        this.wss = null;
        this.clients = new Map();
        this.upnpMapping = null;
    }

    start(port = 0) {
        return new Promise((resolve, reject) => {
            this.wss = new WebSocketServer({ port }, async () => {
                const actualPort = this.wss.address().port;
                const localIp = getLocalIP();
                const localUrl = `ws://localhost:${actualPort}`;

                let publicUrl = `ws://${localIp}:${actualPort}`;
                let isPublic = false;

                try {
                    const mapping = await upnpAddPort(actualPort);
                    if (mapping) {
                        this.upnpMapping = mapping;
                        publicUrl = `ws://${mapping.externalIp}:${actualPort}`;
                        isPublic = true;
                    }
                } catch {}

                resolve({ ip: localIp, port: actualPort, localUrl, publicUrl, isPublic });
            });

            this.wss.on("error", reject);
            this.wss.on("connection", (ws) => this.handleConnection(ws));
        });
    }

    async stop() {
        if (this.upnpMapping) {
            await upnpRemovePort(this.upnpMapping.controlUrl, this.upnpMapping.serviceType, this.upnpMapping.port);
            this.upnpMapping = null;
        }
        if (this.wss) {
            this.wss.close();
            this.wss = null;
            this.clients.clear();
        }
    }

    handleConnection(ws) {
        const info = { peerId: null, roomId: null };
        this.clients.set(ws, info);

        ws.on("message", (data) => {
            try {
                const msg = JSON.parse(data.toString());
                this.handleMessage(ws, info, msg);
            } catch {}
        });

        ws.on("close", () => {
            if (info.roomId && info.peerId) {
                this.broadcastToRoom(info.roomId, { type: "peer-left", peerId: info.peerId }, ws);
            }
            this.clients.delete(ws);
        });
    }

    handleMessage(ws, info, msg) {
        switch (msg.type) {
            case "join": {
                info.peerId = msg.peerId;
                info.roomId = msg.roomId;
                const peers = this.getPeersInRoom(msg.roomId).filter(id => id !== msg.peerId);
                this.send(ws, { type: "room-state", peers });
                this.broadcastToRoom(msg.roomId, { type: "peer-joined", peerId: msg.peerId }, ws);
                break;
            }
            case "leave":
                if (info.roomId) {
                    this.broadcastToRoom(info.roomId, { type: "peer-left", peerId: info.peerId }, ws);
                    info.roomId = null;
                }
                break;
            case "signal": {
                const target = this.findClient(msg.to);
                if (target) this.send(target, { type: "signal", from: info.peerId, payload: msg.payload });
                break;
            }
            case "relay": {
                const target = this.findClient(msg.to);
                if (target) this.send(target, { type: "relay", from: msg.from, payload: msg.payload });
                break;
            }
        }
    }

    getPeersInRoom(roomId) {
        return [...this.clients.values()]
            .filter(c => c.roomId === roomId && c.peerId)
            .map(c => c.peerId);
    }

    broadcastToRoom(roomId, msg, exclude) {
        this.clients.forEach((info, ws) => {
            if (info.roomId === roomId && ws !== exclude) this.send(ws, msg);
        });
    }

    findClient(peerId) {
        for (const [ws, info] of this.clients.entries()) {
            if (info.peerId === peerId) return ws;
        }
        return null;
    }

    send(ws, data) {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
    }
}

module.exports = { HostServer };

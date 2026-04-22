# BridgeChat

P2P end-to-end encrypted chat — no servers, no accounts, no data retention.

## Features

- **Serverless P2P** — the host runs a lightweight WebSocket server locally, guests connect directly
- **End-to-end encryption** — ECDH key exchange + AES-GCM per message
- **Forward secrecy** — symmetric ratchet (HKDF-SHA256): each message uses a unique derived key that is deleted after use
- **Internet connectivity** — automatic UPnP port mapping; falls back to LAN if UPnP is unavailable
- **Fun Mode** — encode messages in Morse, Caesar, ROT13, Atbash, Binary, Pig Latin, L33tspeak or Enigma
- **Image sharing** — send images with lightbox preview and download
- **Encrypted export / import** — save and restore chat history as `.bce` files
- **No installation required** — single portable `.exe`

## Download

Grab the latest `BridgeChat X.X.X.exe` from the [Releases](../../releases) page and run it — no installer needed.

## How it works

1. One person clicks **Raum erstellen** — a local server starts and a UPnP port is opened on the router
2. An invite code is generated and shared with others
3. Others click **Beitreten**, paste the code, and connect directly
4. All messages are encrypted on-device before transmission; the signaling server only routes WebSocket handshakes

## Architecture

```
apps/
  desktop/      Electron wrapper + local WebSocket server (server.js)
  web/          Vite web build (LAN only, no server hosting)
packages/
  crypto/       ECDH, AES-GCM, SymmetricRatchet
  shared/       Protocol types
  app/          RoomManager, store, chat logic
  ui/           React UI components
```

## Build from source

Requires Node.js 20+ and pnpm.

```bash
pnpm install
pnpm --filter @bridgechat/desktop build
```

Output: `apps/desktop/dist/BridgeChat X.X.X.exe`

## Security notes

- Keys are generated locally and never leave the device in plaintext
- The ratchet ensures past messages cannot be decrypted even if the current session state is compromised
- UPnP opens a port only while the app is running; it is removed on close

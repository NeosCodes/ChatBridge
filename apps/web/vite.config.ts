import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath, URL } from "url";

function r(p: string) {
    return fileURLToPath(new URL(p, import.meta.url));
}

export default defineConfig({
    base: "./",
    plugins: [
        react(),
        VitePWA({
            registerType: "autoUpdate",
            manifest: {
                name: "BridgeChat",
                short_name: "BridgeChat",
                description: "Ende-zu-Ende verschlüsselter P2P-Chat",
                theme_color: "#121212",
                background_color: "#121212",
                display: "standalone",
                icons: [
                    { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
                    { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
                ],
            },
        }),
    ],
    resolve: {
        alias: {
            "@bridgechat/crypto":  r("../../packages/crypto/src/index.ts"),
            "@bridgechat/shared":  r("../../packages/shared/src/index.ts"),
            "@bridgechat/network": r("../../packages/network/src/index.ts"),
            "@bridgechat/app":     r("../../packages/app/src/index.ts"),
            "@bridgechat/ui":      r("../../packages/ui/src/main.tsx"),
        },
    },
    server: {
        port: 3000,
    },
});

import { defineConfig, loadEnv } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { readFileSync } from "node:fs";

import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

const appVersion = (
    JSON.parse(
        readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
    ) as { version: string }
).version;

const envDir = fileURLToPath(new URL("../../", import.meta.url));

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
    envDir,
    define: {
        "import.meta.env.VITE_APP_VERSION": JSON.stringify(appVersion),
    },
    server: {
        port: 5173,
        strictPort: true,
        proxy: {
            // Ảnh upload (avatar, thumbnail) BE trả về dạng /storage/img/...
            // → chuyển tiếp về BE khi dev.
            "/storage": {
                target: loadEnv(mode, envDir).VITE_API_URL ?? "http://localhost:3001",
                changeOrigin: true,
            },
        },
    },
    plugins: [
        react(),
        tailwindcss(),
        babel({ presets: [reactCompilerPreset()] }),
    ],
    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./src", import.meta.url)),
        },
    },
}));

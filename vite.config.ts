import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import { seoBuild } from "./scripts/seo-build";
import react from "@vitejs/plugin-react";

/**
 * Build und Entwicklungsserver (ersetzt Create React App).
 *
 * - Port 3000 wie bisher, damit Lesezeichen und CORS-Freigaben passen.
 * - Ausgabe nach build/ wie bisher (Deployment-Skripte, .htaccess).
 * - Umgebungsvariablen mit REACT_APP_ bleiben gültig - bestehende
 *   .env-Dateien und Server-Konfigurationen müssen nicht angepasst werden.
 */
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), ["VITE_", "REACT_APP_"]);
    return {
        plugins: [
            react(),
            // SEO: Seiten vorrendern, sitemap.xml, robots.txt, 404.html (scripts/seo-build.ts).
            seoBuild({ siteUrl: env.VITE_SITE_URL, apiBase: env.REACT_APP_API_BASE, verification: env.VITE_GOOGLE_SITE_VERIFICATION }),
        ],
        envPrefix: ["VITE_", "REACT_APP_"],
        server: { port: 3000, strictPort: true },
        preview: { port: 3000 },
        build: {
            outDir: "build",
            // Keine Source Maps in Produktion: sie würden den Quelltext offenlegen.
            sourcemap: false,
            target: "es2022",
        },
        test: {
            include: ["src/**/*.test.{ts,tsx}"],
            environment: "jsdom",
            globals: true,
            setupFiles: ["./src/setupTests.ts"],
            css: false,
        },
    };
});

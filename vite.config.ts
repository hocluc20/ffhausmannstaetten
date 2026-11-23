import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

/**
 * Build und Entwicklungsserver (ersetzt Create React App).
 *
 * - Port 3000 wie bisher, damit Lesezeichen und CORS-Freigaben passen.
 * - Ausgabe nach build/ wie bisher (Deployment-Skripte, .htaccess).
 * - Umgebungsvariablen mit REACT_APP_ bleiben gültig - bestehende
 *   .env-Dateien und Server-Konfigurationen müssen nicht angepasst werden.
 */
export default defineConfig({
    plugins: [react()],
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
});

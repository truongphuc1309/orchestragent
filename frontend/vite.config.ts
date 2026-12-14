/// <reference types="vitest/config" />
import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Where Vite forwards the server's paths: the dev backend, or the E2E backend on its own port.
const apiTarget = process.env.API_PROXY_TARGET || "http://localhost:8080";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The browser talks only to Vite; Vite forwards the server's paths to Spring. No changeOrigin: Spring must see the
    // Vite host, so the Google redirect URI and the session cookies stay on the origin the SPA uses (design D1).
    proxy: {
      "/api": { target: apiTarget },
      "/oauth2": { target: apiTarget },
      "/login/oauth2": { target: apiTarget },
    },
  },
  resolve: {
    alias: {
      "@constants": fileURLToPath(new URL("./src/shared/constants", import.meta.url)),
      "@typings": fileURLToPath(new URL("./src/shared/types", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["__tests__/**/*.test.{ts,tsx}"],
    setupFiles: ["./__tests__/setup.ts"],
    css: false,
    // vi.stubEnv (DEV on and off) is undone after every test.
    unstubEnvs: true,
  },
});

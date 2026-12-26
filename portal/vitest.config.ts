import { defineConfig } from "vitest/config";
import path from "node:path";

// Standalone Vitest config (kept separate from the Electron vite.config so unit
// tests don't load the desktop build plugins). Resolves the "@/" → src alias.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Stubs localStorage/sessionStorage for modules that touch Web Storage
    // directly - see src/test-setup.ts.
    setupFiles: ["./src/test-setup.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});

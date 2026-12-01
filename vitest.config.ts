import { defineConfig } from "vitest/config"
import path from "path"
const __dirname = import.meta.dirname

// Standalone vitest config: the app vite.config.ts carries dev-server and PWA
// plugins that are not test-safe, so tests resolve only what they need here.
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@contracts": path.resolve(__dirname, "./contracts"),
      "@db": path.resolve(__dirname, "./db"),
      db: path.resolve(__dirname, "./db"),
    },
  },
  test: {
    include: ["contracts/**/*.test.ts", "api/**/*.test.ts", "src/**/*.test.{ts,tsx}"],
  },
})

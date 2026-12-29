import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  cacheDir: process.env.BEYOND64_E2E ? "node_modules/.vite-e2e" : "node_modules/.vite",
  plugins: [react(), tailwindcss()],
  server: { strictPort: true },
  test: { include: ["src/**/*.test.js"] },
})

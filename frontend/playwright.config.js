import { defineConfig } from "@playwright/test"

const baseURL = "http://localhost:4175"
const server = "http://localhost:3115"

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 45000,
  use: { baseURL, channel: process.env.BROWSER_CHANNEL || "chrome" },
  webServer: [
    {
      command: "node src/index.js",
      cwd: "../backend",
      url: server + "/api/v1/health",
      timeout: 120000,
      env: {
        PORT: "3115",
        NODE_ENV: "test",
        SERVE_FRONTEND: "false",
        HOST: "127.0.0.1",
        CORS_ORIGIN: baseURL,
      },
    },
    {
      // This server uses its own port, DB and dependency cache, even during a live demo.
      command: "npm run dev -- --port 4175 --bypass-lock",
      url: baseURL,
      env: { BEYOND64_E2E: "1", VITE_API_URL: server + "/api/v1", VITE_SOCKET_URL: server },
    },
  ],
})

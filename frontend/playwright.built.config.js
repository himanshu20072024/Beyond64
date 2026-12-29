import { defineConfig } from "@playwright/test"

const baseURL = "http://127.0.0.1:3122"
export default defineConfig({
  testDir: "./smoke",
  use: { baseURL, channel: process.env.BROWSER_CHANNEL || "chrome" },
  webServer: {
    command: "node src/index.js",
    cwd: "../backend",
    url: baseURL + "/api/v1/health",
    env: {
      NODE_ENV: "test",
      CORS_ORIGIN: baseURL,
      PORT: "3122",
      HOST: "127.0.0.1",
      SERVE_FRONTEND: "true",
    },
    timeout: 120000,
  },
})

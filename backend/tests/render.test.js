import { randomBytes } from "node:crypto"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

// Isolate runtime configuration from the developer's dotenv file and Atlas account.
vi.mock("dotenv/config", () => ({}))

beforeEach(() => {
  vi.resetModules()
  for (const key of ["HOST", "SERVE_FRONTEND", "TRUST_LOCAL_PROXY", "CORS_ORIGIN"])
    vi.stubEnv(key, undefined)
  vi.stubEnv("RENDER_GIT_COMMIT", undefined)
  vi.stubEnv("RENDER", "true")
  vi.stubEnv("RENDER_EXTERNAL_URL", "https://demo.onrender.com")
  vi.stubEnv("PORT", "11122")
  vi.stubEnv("NODE_ENV", "production")
  vi.stubEnv("ACCESS_TOKEN_SECRET", randomBytes(32).toString("hex"))
  vi.stubEnv("REFRESH_TOKEN_SECRET", randomBytes(32).toString("hex"))
  vi.stubEnv("MONGODB_URI", "")
})
afterEach(() => vi.unstubAllEnvs())

test("Render uses the assigned port, public HTTPS origin and secure host-only cookies", async () => {
  const { config, cookieOptions } = await import("../src/constants.js")
  expect(config.HOST).toBe("0.0.0.0")
  expect(config.PORT).toBe(11122)
  expect(config.SERVE_FRONTEND).toBe(true)
  expect(config.CORS_ORIGIN).toBe("https://demo.onrender.com")
  expect(cookieOptions).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/" })
})

test("production refuses to launch a local database if the URI is missing", async () => {
  const { connectDatabase } = await import("../src/db/index.js")
  await expect(connectDatabase()).rejects.toThrow("MONGODB_URI")
})

test("the configured custom domain overrides the Render address", async () => {
  vi.stubEnv("CORS_ORIGIN", "https://chess.example.org/")
  const { config } = await import("../src/constants.js")
  expect(config.CORS_ORIGIN).toBe("https://chess.example.org")
})

test("Render refuses plaintext origins and development mode", async () => {
  vi.stubEnv("CORS_ORIGIN", "http://chess.example.org")
  await expect(import("../src/constants.js")).rejects.toThrow("HTTPS")
  vi.resetModules()
  vi.stubEnv("NODE_ENV", "development")
  await expect(import("../src/constants.js")).rejects.toThrow("NODE_ENV")
})

const handshake = {
  address: "192.0.2.10",
  headers: { "x-forwarded-for": "203.0.113.3, 198.51.100.5" },
}
test("socket rate limits use the nearest forwarded address on Render", async () => {
  const { clientAddress } = await import("../src/sockets/events.js")
  expect(clientAddress(handshake)).toBe("198.51.100.5")
  expect(clientAddress({ ...handshake, headers: { "x-forwarded-for": "unknown" } })).toBe(
    handshake.address
  )
})

test("development keeps loopback defaults and ignores untrusted forwarding headers", async () => {
  vi.stubEnv("NODE_ENV", "development")
  vi.stubEnv("RENDER", undefined)
  vi.stubEnv("PORT", undefined)
  const { config, cookieOptions } = await import("../src/constants.js")
  expect(config.HOST).toBe("127.0.0.1")
  expect(config.PORT).toBe(3000)
  expect(config.SERVE_FRONTEND).toBe(false)
  expect(config.CORS_ORIGIN).toBe("http://localhost:5173")
  expect(cookieOptions.secure).toBe(false)
  const { clientAddress } = await import("../src/sockets/events.js")
  expect(clientAddress(handshake)).toBe(handshake.address)
})

test("only a full Render commit hash can identify a live deployment", async () => {
  const revision = "a".repeat(40)
  vi.stubEnv("RENDER_GIT_COMMIT", revision)
  expect((await import("../src/constants.js")).config.REVISION).toBe(revision)
  vi.resetModules()
  vi.stubEnv("RENDER_GIT_COMMIT", "malformed")
  expect((await import("../src/constants.js")).config.REVISION).toBeUndefined()
})

test("a local proxy must be explicitly trusted and on loopback", async () => {
  vi.stubEnv("RENDER", undefined)
  vi.stubEnv("NODE_ENV", "test")
  vi.stubEnv("TRUST_LOCAL_PROXY", "true")
  const { clientAddress } = await import("../src/sockets/events.js")
  expect(clientAddress(handshake)).toBe(handshake.address)
  expect(clientAddress({ ...handshake, address: "::1" })).toBe("198.51.100.5")
  expect(clientAddress({ address: "127.0.0.1", headers: {} })).toBe("127.0.0.1")
})

test("invalid configuration reports the field without logging its value", async () => {
  vi.stubEnv("ACCESS_TOKEN_SECRET", "too-short")
  await expect(import("../src/constants.js")).rejects.toThrow(
    /^Check the server settings for ACCESS_TOKEN_SECRET$/
  )
})

import "dotenv/config"
import { z } from "zod"

// Render supplies the public service URL and port at runtime. A custom domain can
// override the public origin without trusting a request's Host header.
const render = process.env.RENDER === "true"
const result = z
  .object({
    HOST: z.string().optional(),
    TRUST_LOCAL_PROXY: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    SERVE_FRONTEND: z.enum(["true", "false"]).optional(),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    CORS_ORIGIN: z.url().optional(),
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default(render ? "production" : "development"),
    MONGODB_URI: z.string().trim().default(""),
    ACCESS_TOKEN_SECRET: z.string().min(32),
    REFRESH_TOKEN_SECRET: z.string().min(32),
    ACCESS_TOKEN_EXPIRY: z
      .string()
      .regex(/^\d+[smhd]$/)
      .default("15m"),
    REFRESH_TOKEN_EXPIRY: z
      .string()
      .regex(/^\d+[smhd]$/)
      .default("7d"),
    INITIAL_RATING: z.coerce.number().int().positive().default(1200),
    K_FACTOR: z.coerce.number().int().positive().default(32),
  })
  .safeParse(process.env)

if (!result.success) {
  const fields = result.error.issues.map((issue) => issue.path.join("."))
  throw Error("Check the server settings for " + fields.join(", "))
}
const env = result.data
if (env.ACCESS_TOKEN_SECRET === env.REFRESH_TOKEN_SECRET) throw Error("Use distinct signing keys")
export const production = env.NODE_ENV === "production"
if (render && !production) throw Error("Render requires NODE_ENV=production.")
const origin =
  env.CORS_ORIGIN || (render && process.env.RENDER_EXTERNAL_URL) || "http://localhost:5173"
const url = URL.parse(origin)
if (
  !url ||
  !["http:", "https:"].includes(url.protocol) ||
  url.username ||
  url.password ||
  url.pathname !== "/" ||
  url.search ||
  url.hash ||
  (production && url.protocol !== "https:")
) {
  throw Error("Set CORS_ORIGIN to the site origin only. Production requires HTTPS.")
}
// Only publish a Git revision supplied by the Render runtime.
const revision = render ? process.env.RENDER_GIT_COMMIT : undefined
export const config = {
  ...env,
  RENDER: render,
  REVISION: /^[0-9a-f]{40}$/i.test(revision) ? revision : undefined,
  HOST: render ? "0.0.0.0" : (env.HOST ?? (production ? "0.0.0.0" : "127.0.0.1")),
  SERVE_FRONTEND:
    render || (env.SERVE_FRONTEND === undefined ? production : env.SERVE_FRONTEND === "true"),
  CORS_ORIGIN: url.origin,
}
export const cookieOptions = { httpOnly: true, sameSite: "lax", secure: production, path: "/" }
export const v1 = "/api/v1"

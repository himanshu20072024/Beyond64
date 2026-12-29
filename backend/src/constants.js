import "dotenv/config"
import { z } from "zod"

const env = z
  .object({
    HOST: z.string().default("127.0.0.1"),
    TRUST_LOCAL_PROXY: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    SERVE_FRONTEND: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    CORS_ORIGIN: z.url().default("http://localhost:5173"),
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    MONGODB_URI: z.string().default(""),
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
  .parse(process.env)

if (env.ACCESS_TOKEN_SECRET === env.REFRESH_TOKEN_SECRET) throw Error("Use distinct signing keys")
export const config = env
export const production = env.NODE_ENV === "production"
if (production && !config.CORS_ORIGIN.startsWith("https://"))
  throw Error("Set CORS_ORIGIN to the public HTTPS origin.")
export const cookieOptions = { httpOnly: true, sameSite: "lax", secure: production, path: "/" }
export const v1 = "/api/v1"

import { fileURLToPath } from "node:url"
import { existsSync } from "node:fs"
import imports from "./routes/import.routes.js"
import games from "./routes/game.routes.js"
import rooms from "./routes/room.routes.js"
import express from "express"
import cookieParser from "cookie-parser"
import cors from "cors"
import helmet from "helmet"
import { rateLimit } from "express-rate-limit"
import { config, v1 } from "./constants.js"
import { handleError } from "./middlewares/error.middleware.js"
import users from "./routes/user.routes.js"
import { failure, success } from "./utils/ApiResponse.js"

export function createApp(store) {
  const app = express()
  app.locals.store = store
  // Render terminates TLS at its reverse proxy. Trust only the nearest hop.
  if (config.RENDER) app.set("trust proxy", 1)
  else if (config.TRUST_LOCAL_PROXY) app.set("trust proxy", "loopback")
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
          workerSrc: ["'self'"],
          connectSrc: ["'self'", config.CORS_ORIGIN.replace(/^http/, "ws")],
          upgradeInsecureRequests: config.NODE_ENV === "production" ? [] : null,
        },
      },
    })
  )
  if (config.SERVE_FRONTEND) {
    const dist = fileURLToPath(new URL("../../frontend/dist/", import.meta.url))
    if (!existsSync(dist + "index.html"))
      throw Error("Build the frontend before enabling static hosting.")
    app.use(express.static(dist))
    app.get(/^(?!\/(?:api|assets|engine|socket\.io)(?:\/|$)).*/, (req, res, next) => {
      if (!req.accepts("html") || req.path.includes(".")) return next()
      res.sendFile(dist + "index.html")
    })
  }
  app.use(cors({ origin: config.CORS_ORIGIN, credentials: true }))
  app.use(rateLimit({ windowMs: 60_000, limit: 240, message: failure("Slow down and retry.") }))
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store")
    const origin = req.get("origin")
    const healthProbe = req.method === "HEAD" && req.path === v1 + "/health"
    if ((origin || (req.method !== "GET" && !healthProbe)) && origin !== config.CORS_ORIGIN) {
      return res.status(403).json(failure("Untrusted origin."))
    }
    next()
  })
  app.use(cookieParser())
  app.use(v1 + "/imports", express.json({ limit: "128kb" }), imports)
  app.use(express.json({ limit: "24kb" }))
  app.use(v1 + "/games", games)
  app.use(v1 + "/rooms", rooms)
  app.get(v1 + "/health", (req, res) => {
    if (config.REVISION) res.set("X-Revision", config.REVISION)
    res.json(success({ status: "up" }))
  })
  app.use(v1 + "/users", users)
  app.use((req, res) => res.status(404).json(failure("Endpoint not found.")))
  app.use(handleError)
  return app
}

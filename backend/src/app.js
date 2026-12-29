import rooms from "./routes/room.routes.js"
import express from "express"
import cookieParser from "cookie-parser"
import cors from "cors"
import helmet from "helmet"
import { rateLimit } from "express-rate-limit"
import { config, v1 } from "./constants.js"
import { handleError } from "./middlewares/error.middleware.js"
import { guest } from "./services/session.service.js"
import { failure, success } from "./utils/ApiResponse.js"

export function createApp(store) {
  const app = express()
  app.locals.store = store
  app.use(helmet(), cors({ origin: config.CORS_ORIGIN, credentials: true }))
  app.use(rateLimit({ windowMs: 60_000, limit: 240, message: failure("Slow down and retry.") }))
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store")
    const origin = req.get("origin")
    if ((origin || req.method !== "GET") && origin !== config.CORS_ORIGIN) {
      return res.status(403).json(failure("Untrusted origin."))
    }
    next()
  })
  app.use(express.json({ limit: "24kb" }), cookieParser())
  app.use(v1 + "/rooms", rooms)
  app.get(v1 + "/health", (req, res) => res.json(success({ status: "up" })))
  app.get(v1 + "/users/session", (req, res) => res.json(success(guest(req.cookies.guest, res))))
  app.use((req, res) => res.status(404).json(failure("Endpoint not found.")))
  app.use(handleError)
  return app
}

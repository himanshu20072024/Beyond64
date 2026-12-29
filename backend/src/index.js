import { resultWriter } from "./services/history.service.js"
import { connectDatabase } from "./db/index.js"
import { once } from "node:events"
import http from "node:http"
import { pathToFileURL } from "node:url"
import { Server } from "socket.io"
import { createApp } from "./app.js"
import { createStore } from "./services/store.js"
import { connectSockets } from "./sockets/index.js"
import { config } from "./constants.js"

export function createServer() {
  const store = createStore()
  const app = createApp(store)
  const server = http.createServer(app)
  const io = new Server(server, {
    maxHttpBufferSize: 8192,
    cors: { origin: config.CORS_ORIGIN, credentials: true },
    allowRequest: (req, done) => done(null, req.headers.origin === config.CORS_ORIGIN),
  })
  app.locals.io = io
  connectSockets(io, store)
  return { server, app, io, store, close: () => new Promise((resolve) => io.close(resolve)) }
}

export async function start() {
  const closeDb = await connectDatabase()
  let runtime
  try {
    runtime = createServer()
    runtime.io.results = resultWriter(runtime.io)
    runtime.server.listen(config.PORT, config.HOST)
    await once(runtime.server, "listening")
    console.log(JSON.stringify({ event: "listening", port: config.PORT }))
  } catch (error) {
    await runtime?.close()
    await closeDb()
    throw error
  }
  async function shutdown() {
    process.off("SIGINT", shutdown)
    process.off("SIGTERM", shutdown)
    await runtime.close()
    await runtime.io.results.drain()
    await closeDb()
  }
  process.once("SIGINT", shutdown)
  process.once("SIGTERM", shutdown)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch((error) => {
    console.error(
      JSON.stringify({
        event: "startup_failed",
        type: error.name,
        code: error.code,
        hint: "Check the port, replica set, frontend build and environment.",
      })
    )
    process.exitCode = 1
  })
}

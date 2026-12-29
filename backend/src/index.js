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
    allowRequest: (req, done) => done(null, req.headers.origin === config.CORS_ORIGIN)
  })
  connectSockets(io, store)
  return { server, app, io, store, close: () => new Promise(resolve => io.close(resolve)) }
}

export async function start() {
  const runtime = createServer()
  runtime.server.listen(config.PORT, () => {
    console.log(JSON.stringify({ event: "listening", port: config.PORT }))
  })
  async function shutdown() {
    await runtime.close()
  }
  process.once("SIGINT", shutdown)
  process.once("SIGTERM", shutdown)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await start()

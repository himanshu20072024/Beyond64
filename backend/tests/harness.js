import { once } from "node:events"
import { io } from "socket.io-client"
import request from "supertest"
import { createServer } from "../src/index.js"
import { config, v1 } from "../src/constants.js"

export async function launch() {
  const runtime = createServer()
  const { server, app } = runtime
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  const url = "http://127.0.0.1:" + server.address().port
  const clients = []
  async function connect(cookie) {
    const socket = io(url, {
      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
      extraHeaders: { Cookie: cookie, Origin: config.CORS_ORIGIN },
    })
    clients.push(socket)
    await Promise.race([
      once(socket, "connect"),
      once(socket, "connect_error").then(([err]) => {
        throw err
      }),
    ])
    return socket
  }
  async function guest() {
    const res = await request(app)
      .get(v1 + "/users/session")
      .expect(200)
    const cookie = res.headers["set-cookie"][0].split(";")[0]
    return { ...res.body.data, cookie, socket: await connect(cookie) }
  }
  return {
    ...runtime,
    connect,
    guest,
    async stop() {
      clients.forEach((socket) => socket.disconnect())
      await runtime.close()
    },
  }
}

export const send = (client, event, payload = {}) =>
  client.socket.timeout(3000).emitWithAck(event, payload)

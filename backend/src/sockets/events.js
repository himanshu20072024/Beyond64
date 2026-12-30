import { isIP } from "node:net"
import { config } from "../constants.js"
import { z } from "zod"
import { ensure } from "../utils/ApiError.js"
import { failure, success } from "../utils/ApiResponse.js"
import { publicError } from "../middlewares/error.middleware.js"
import { parse } from "../middlewares/validation.middleware.js"

export const empty = z.strictObject({})

// Socket.IO upgrades bypass Express, so apply the same proxy boundary here.
export function clientAddress({ address, headers }) {
  const loopback = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address)
  if (!config.RENDER && !(config.TRUST_LOCAL_PROXY && loopback)) return address
  const forwarded = headers["x-forwarded-for"]?.split(",").at(-1).trim()
  return forwarded && isIP(forwarded) ? forwarded : address
}

export function register(socket, store) {
  const address = clientAddress(socket.handshake)
  return (event, schema, handle, limit = 120) => {
    socket.on(event, async (payload, ack) => {
      if (typeof ack !== "function") return
      try {
        ensure(!socket.data.exp || socket.data.exp * 1000 > Date.now(), 401, "Session expired.")
        const key = address + "/" + event
        let bucket = store.attempts.get(key)
        if (!bucket || bucket.until <= Date.now()) {
          bucket = { until: Date.now() + 60000, count: 0 }
          store.attempts.set(key, bucket)
        }
        ensure(++bucket.count <= limit, 429, "Too many attempts. Retry in a minute.")
        const data = await handle(parse(schema, payload))
        ack(success(data ?? null))
      } catch (error) {
        ack(failure(publicError(error).message))
      }
    })
  }
}

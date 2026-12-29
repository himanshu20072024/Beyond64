import { randomUUID } from "node:crypto"
import jwt from "jsonwebtoken"
import { config, cookieOptions } from "../constants.js"

export function guest(token, res) {
  if (token) {
    try {
      const { sub } = jwt.verify(token, config.ACCESS_TOKEN_SECRET, {
        audience: "guest",
        algorithms: ["HS256"],
      })
      return { id: sub, username: "Guest " + sub.slice(-5), guest: true }
    } catch {
      /* Only HTTP can issue a replacement cookie. */
    }
  }
  if (!res) return null
  const sub = "guest-" + randomUUID()
  const signed = jwt.sign({ sub }, config.ACCESS_TOKEN_SECRET, {
    expiresIn: "7d",
    audience: "guest",
  })
  res.cookie("guest", signed, { ...cookieOptions, maxAge: 604800000 })
  return guest(signed)
}

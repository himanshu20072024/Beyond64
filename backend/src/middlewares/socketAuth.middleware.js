import cookieParser from "cookie-parser"
import { guest } from "../services/session.service.js"
import { access } from "../services/auth.service.js"

export function socketAuth(socket, next) {
  cookieParser()(socket.request, {}, async () => {
    try {
      const cookies = socket.request.cookies
      const session = await access(cookies.access)
      const user = session?.user || (!cookies.refresh && guest(cookies.guest))
      if (!user) return next(Error("Session required"))
      socket.data = { user, sid: session?.sid, exp: session?.exp }
      next()
    } catch {
      next(Error("Session unavailable"))
    }
  })
}

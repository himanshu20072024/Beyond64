import cookieParser from "cookie-parser"
import { guest } from "../services/session.service.js"

export function socketAuth(socket, next) {
  cookieParser()(socket.request, {}, () => {
    const user = guest(socket.request.cookies.guest)
    if (!user) return next(Error("Session required"))
    socket.data.user = user
    next()
  })
}

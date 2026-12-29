import { current, view } from "../services/room.service.js"
import { guest } from "../services/session.service.js"
import { success } from "../utils/ApiResponse.js"

export function myRoom(req, res) {
  const identity = guest(req.cookies.guest)
  res.json(success(view(current(req.app.locals.store, identity?.id))))
}

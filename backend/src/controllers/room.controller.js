import { current, view } from "../services/room.service.js"
import { success } from "../utils/ApiResponse.js"

export function myRoom(req, res) {
  const identity = req.user
  res.json(success(view(current(req.app.locals.store, identity?.id))))
}

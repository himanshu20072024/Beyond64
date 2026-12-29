import { list } from "../services/matchmaking.service.js"
import { success } from "../utils/ApiResponse.js"

export function challenges(req, res) {
  res.json(success(list(req.app.locals.store, req.user.id)))
}

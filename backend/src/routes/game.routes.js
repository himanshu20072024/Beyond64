import { Router } from "express"
import { protect } from "../middlewares/auth.middleware.js"
import { history, detail, leaderboard } from "../controllers/game.controller.js"
import { challenges } from "../controllers/matchmaking.controller.js"

export default Router()
  .get("/challenges", protect, challenges)
  .get("/leaderboard", leaderboard)
  .get("/", protect, history)
  .get("/:id", protect, (req, res) => detail(req, res, false))
  .get("/:id/pgn", protect, (req, res) => detail(req, res, true))

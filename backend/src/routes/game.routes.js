import { Router } from "express"
import { protect } from "../middlewares/auth.middleware.js"
import { challenges } from "../controllers/matchmaking.controller.js"

export default Router().get("/challenges",protect,challenges)

import { identify } from "../middlewares/auth.middleware.js"
import { Router } from "express"
import { myRoom } from "../controllers/room.controller.js"

export default Router().get("/current", identify, myRoom)

import { Router } from "express"
import { rateLimit } from "express-rate-limit"
import { protect } from "../middlewares/auth.middleware.js"
import { failure } from "../utils/ApiResponse.js"
import * as imports from "../controllers/import.controller.js"

const limit = rateLimit({
  windowMs: 60000,
  limit: 40,
  message: failure("Too many imports. Please wait a minute."),
})

export default Router()
  .get("/chesscom/archives", limit, imports.months)
  .get("/chesscom", limit, imports.chesscom)
  .get("/lichess", limit, imports.lichess)
  .post("/preview", limit, imports.open)
  .use(protect)
  .post("/", limit, imports.save)
  .get("/", imports.library)
  .get("/:id", imports.get)
  .patch("/:id", imports.update)
  .delete("/:id", imports.remove)

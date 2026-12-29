import { Router } from "express"
import { z } from "zod"
import { rateLimit } from "express-rate-limit"
import { validate } from "../middlewares/validation.middleware.js"
import { identify, protect } from "../middlewares/auth.middleware.js"
import { failure } from "../utils/ApiResponse.js"
import * as user from "../controllers/user.controller.js"

const name = z.string().trim().min(1).max(48)
const password = z
  .string()
  .min(8)
  .refine((p) => Buffer.byteLength(p) <= 72, "Maximum 72 bytes.")
const signUp = z
  .strictObject({
    username: z
      .string()
      .trim()
      .regex(/^[a-z0-9_]{3,24}$/i, "Use 3–24 letters, numbers or underscores."),
    fullName: name,
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    password,
    confirmPassword: password,
  })
  .refine((v) => v.password === v.confirmPassword, "Passwords do not match.")
const signIn = z.strictObject({ identifier: z.string().trim().min(1).max(254), password })
const edit = z.strictObject({
  displayName: name,
  bio: z.string().trim().max(240),
  avatar: z.enum(["mint", "amber", "blue", "rose", "violet"]),
})
const limit = rateLimit({
  windowMs: 60000,
  limit: 15,
  message: failure("Too many sign-in attempts. Try again later."),
})

export default Router()
  .get("/session", identify, user.session)
  .post("/register", limit, validate(signUp), user.register)
  .post("/login", limit, validate(signIn), user.login)
  .post("/refresh", limit, user.refresh)
  .post("/logout", user.logout)
  .patch("/me", protect, validate(edit), user.edit)
  .get("/search", user.search)
  .get("/profile/:username", user.findUser)

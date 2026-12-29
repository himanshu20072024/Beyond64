import { access } from "../services/auth.service.js"
import { guest } from "../services/session.service.js"
import { ensure } from "../utils/ApiError.js"

export async function identify(req, res, next) {
  const session = await access(req.cookies.access)
  ensure(session || !req.cookies.refresh, 401, "Sign in again.")
  req.user = session?.user || guest(req.cookies.guest, res)
  next()
}

export async function protect(req, res, next) {
  const session = await access(req.cookies.access)
  ensure(session, 401, "Sign in to continue.")
  req.user = session.user
  next()
}

import { randomUUID } from "node:crypto"
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import { config, cookieOptions } from "../constants.js"
import { Session, User, profile } from "../models/user.model.js"
import { ensure } from "../utils/ApiError.js"

export async function register({ username, email, password, fullName }) {
  const hash = await bcrypt.hash(password, config.NODE_ENV === "test" ? 4 : 12)
  return User.create({
    username,
    key: username.toLowerCase(),
    email,
    password: hash,
    fullName,
    displayName: fullName,
  })
}

export async function login({ identifier, password }) {
  const key = identifier.toLowerCase()
  const user = await User.findOne(key.includes("@") ? { email: key } : { key }).select("+password")
  const valid = user && (await bcrypt.compare(password, user.password))
  ensure(valid, 401, "Incorrect username or password.")
  return user
}

function verify(value, type) {
  if (!value) return null
  try {
    const key = type === "access" ? config.ACCESS_TOKEN_SECRET : config.REFRESH_TOKEN_SECRET
    return jwt.verify(value, key, { audience: type, algorithms: ["HS256"] })
  } catch {
    return null
  }
}

function sign(type, claims, key, expiresIn) {
  const token = jwt.sign(claims, key, { audience: type, expiresIn })
  return { token, expires: new Date(jwt.decode(token).exp * 1000) }
}

export async function access(token) {
  const claims = verify(token, "access")
  if (!claims) return null
  const { sid, sub, exp } = claims
  if (!(await Session.exists({ _id: sid, userId: sub, expires: { $gt: new Date() } }))) return null
  const user = await User.findById(sub)
  return user && { user: profile(user), sid, exp }
}

export async function issue(res, user, previous) {
  const sub = String(user._id)
  const sid = previous?.sid || randomUUID()
  const nonce = randomUUID()
  const refresh = sign(
    "refresh",
    { sub, sid, nonce },
    config.REFRESH_TOKEN_SECRET,
    config.REFRESH_TOKEN_EXPIRY
  )
  const access = sign(
    "access",
    { sub, sid },
    config.ACCESS_TOKEN_SECRET,
    config.ACCESS_TOKEN_EXPIRY
  )
  const replacement = { nonce, expires: refresh.expires }
  if (previous) {
    // Compare and replace in the database so a token can only be used once.
    const result = await Session.updateOne(
      {
        _id: sid,
        userId: sub,
        nonce: previous.nonce,
        expires: { $gt: new Date() },
      },
      replacement
    )
    ensure(result.matchedCount, 401, "Session expired. Sign in again.")
  } else await Session.create({ _id: sid, userId: sub, ...replacement })
  for (const [name, value] of Object.entries({ access, refresh })) {
    res.cookie(name, value.token, { ...cookieOptions, expires: value.expires })
  }
  return profile(user)
}

export async function rotate(req, res) {
  const previous = verify(req.cookies.refresh, "refresh")
  const user = previous && (await User.findById(previous.sub))
  ensure(user, 401, "Session expired. Sign in again.")
  return issue(res, user, previous)
}

export async function revoke(req, res) {
  const claims = verify(req.cookies.access, "access") || verify(req.cookies.refresh, "refresh")
  if (claims) {
    await Session.deleteOne({ _id: claims.sid, userId: claims.sub })
    req.app.locals.io.in("session:" + claims.sid).disconnectSockets(true)
  }
  for (const name of ["access", "refresh"]) res.clearCookie(name, cookieOptions)
}

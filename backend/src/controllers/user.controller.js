import { success } from "../utils/ApiResponse.js"
import { ensure } from "../utils/ApiError.js"
import * as auth from "../services/auth.service.js"
import { User, profile } from "../models/user.model.js"

export const session = (req, res) => res.json(success(req.user))

export async function register(req, res) {
  const user = await auth.register(req.body)
  res.status(201).json(success(await auth.issue(res, user)))
}

export async function login(req, res) {
  const user = await auth.login(req.body)
  res.json(success(await auth.issue(res, user)))
}

export async function refresh(req, res) {
  res.json(success(await auth.rotate(req, res)))
}

export async function logout(req, res) {
  await auth.revoke(req, res)
  res.json(success(null))
}

export async function edit(req, res) {
  const user = await User.findByIdAndUpdate(req.user.id, req.body, { returnDocument: "after" })
  res.json(success(profile(user)))
}

function present(req, user) {
  return { ...profile(user), online: req.app.locals.store.online.has(String(user._id)) }
}

export async function findUser(req, res) {
  const user = await User.findOne({ key: req.params.username.toLowerCase() })
  ensure(user, 404, "No player found.")
  res.json(success(present(req, user)))
}

export async function search(req, res) {
  const key = req.query.q
  ensure(typeof key === "string" && /^[a-z0-9_]{1,24}$/i.test(key), 400, "Search by username.")
  const users = await User.find({ key: new RegExp("^" + key.toLowerCase()) })
    .sort({ key: 1 })
    .limit(10)
  res.json(success(users.map((user) => present(req, user))))
}

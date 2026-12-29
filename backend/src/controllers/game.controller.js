import { z } from "zod"
import { Game } from "../models/game.model.js"
import { User } from "../models/user.model.js"
import { ensure } from "../utils/ApiError.js"
import { success } from "../utils/ApiResponse.js"
import { parse } from "../middlewares/validation.middleware.js"

export async function history(req, res) {
  const page = parse(z.coerce.number().int().min(1).max(10000).default(1), req.query.page)
  const filter = { participants: req.user.id }
  const [games, total] = await Promise.all([
    Game.find(filter)
      .select("-moves -pgn -fen -participants")
      .sort({ ended: -1 })
      .skip((page - 1) * 10)
      .limit(10),
    Game.countDocuments(filter),
  ])
  res.json(success({ games, total, page }))
}

export async function detail(req, res, pgn) {
  const id = parse(z.uuid(), req.params.id)
  const game = await Game.findOne({ _id: id, participants: req.user.id })
  ensure(game, 404, "Game not found.")
  if (pgn) {
    res
      .attachment("beyond64-" + id + ".pgn")
      .type("application/x-chess-pgn")
      .send(game.pgn)
  } else res.json(success(game))
}

export async function leaderboard(req, res) {
  const category = parse(z.enum(["bullet", "blitz", "rapid"]).default("rapid"), req.query.category)
  const players = await User.find({ ["ratedGames." + category]: { $gt: 0 } })
    .sort({ ["ratings." + category]: -1, key: 1 })
    .select("username ratings stats avatar")
    .limit(100)
  res.json(success(players))
}

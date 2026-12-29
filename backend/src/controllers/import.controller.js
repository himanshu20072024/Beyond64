import { z } from "zod"
import { parse } from "../middlewares/validation.middleware.js"
import { success } from "../utils/ApiResponse.js"
import { ensure } from "../utils/ApiError.js"
import { ImportedGame } from "../models/importedGame.model.js"
import { inputSchema, month, username, preview, saveImport } from "../services/import.service.js"
import { archives, chessGames } from "../services/chesscom.service.js"
import { lichessGames } from "../services/lichess.service.js"
import { PAGE_SIZE } from "../services/provider.service.js"

const page = z.coerce.number().int().min(1).max(10000).default(1)
const date = z.iso.date().optional()
const chessQuery = z.strictObject({
  username,
  month,
  page,
  date,
  speed: z.enum(["bullet", "blitz", "rapid", "daily"]).optional(),
})
const lichessQuery = z.strictObject({
  username,
  date,
  until: z.coerce.number().int().positive().max(8640000000000000).optional(),
  speed: z
    .enum(["ultraBullet", "bullet", "blitz", "rapid", "classical", "correspondence"])
    .optional(),
})
const libraryQuery = z.strictObject({
  page,
  search: z.string().trim().max(80).optional(),
  favourite: z.literal("true").optional(),
  provider: z.enum(["chesscom", "lichess", "fen", "pgn"]).optional(),
  speed: z
    .enum(["ultraBullet", "bullet", "blitz", "rapid", "daily", "classical", "correspondence"])
    .optional(),
})
const patch = z.union([
  z.strictObject({ favourite: z.boolean() }),
  z.strictObject({
    review: z.strictObject({
      version: z.literal(1),
      depth: z.union([z.literal(8), z.literal(10), z.literal(12)]),
      scores: z
        .array(
          z.strictObject({
            cp: z.number().int().min(-1000).max(1000),
            best: z
              .string()
              .regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/)
              .optional(),
            mate: z.number().int().min(-999).max(999).optional(),
          })
        )
        .min(2)
        .max(601),
    }),
  }),
])
const ownerFilter = (req) => ({
  owner: req.user.id,
  _id: parse(z.string().regex(/^[a-f0-9]{24}$/), req.params.id),
})

export async function months(req, res) {
  const { username: name } = parse(z.strictObject({ username }), req.query)
  res.json(success(await archives(name)))
}
export async function chesscom(req, res) {
  res.json(success(await chessGames(parse(chessQuery, req.query))))
}
export async function lichess(req, res) {
  res.json(success(await lichessGames(parse(lichessQuery, req.query))))
}
export async function open(req, res) {
  res.json(success(await preview(parse(inputSchema, req.body))))
}

export async function save(req, res) {
  const result = await saveImport(req.user.id, parse(inputSchema, req.body))
  res.status(result.created ? 201 : 200).json(success(result))
}

export async function library(req, res) {
  const query = parse(libraryQuery, req.query)
  const filter = { owner: req.user.id }
  if (query.provider) filter.provider = query.provider
  if (query.speed) filter.speed = query.speed
  if (query.favourite) filter.favourite = true
  if (query.search) {
    const literal = new RegExp(RegExp.escape(query.search), "i")
    filter.$or = ["white", "black", "externalId", "date", "control"].map((k) => ({ [k]: literal }))
  }
  const [games, total] = await Promise.all([
    ImportedGame.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .select("-pgn -initial -review.scores -owner -fingerprint")
      .lean(),
    ImportedGame.countDocuments(filter),
  ])
  res.json(success({ games, total, more: query.page * PAGE_SIZE < total }))
}

export async function get(req, res) {
  const game = await ImportedGame.findOne(ownerFilter(req))
  ensure(game, 404, "Saved game not found.")
  res.json(success(game))
}

export async function update(req, res) {
  const filter = ownerFilter(req)
  const fields = parse(patch, req.body)
  if (fields.review) {
    const game = await ImportedGame.findOne(filter).select("moveCount")
    ensure(game, 404, "Saved game not found.")
    ensure(
      game.moveCount && fields.review.scores.length === game.moveCount + 1,
      422,
      "Review length must match the game."
    )
    fields.review.savedAt = new Date()
  }
  const game = await ImportedGame.findOneAndUpdate(
    filter,
    { $set: fields },
    { returnDocument: "after", runValidators: true }
  )
  ensure(game, 404, "Saved game not found.")
  res.json(success(game))
}

export async function remove(req, res) {
  const result = await ImportedGame.deleteOne(ownerFilter(req))
  ensure(result.deletedCount, 404, "Saved game not found.")
  res.json(success(null))
}

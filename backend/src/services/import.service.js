import { Chess } from "chess.js"
import { createHash } from "node:crypto"
import { z } from "zod"
import { ApiError, ensure } from "../utils/ApiError.js"
import { parse } from "../middlewares/validation.middleware.js"
import { chessGame, chesscomId } from "./chesscom.service.js"
import { lichessGame } from "./lichess.service.js"
import { complete, timeLabel } from "./provider.service.js"
import { ImportedGame } from "../models/importedGame.model.js"

export const username = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{2,40}$/, "Use a valid public username.")
export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose an archive month.")
const chessInput = z.strictObject({
  kind: z.literal("chesscom"),
  id: z.string().regex(/^\d{1,20}$/),
  pool: z.enum(["daily", "live"]).optional(),
  username,
  month,
})
const lichessInput = z.strictObject({
  kind: z.literal("lichess"),
  id: z.string().regex(/^[a-zA-Z0-9]{8}$/, "Use an eight-character Lichess ID."),
})
export const inputSchema = z.discriminatedUnion("kind", [
  chessInput,
  lichessInput,
  z.strictObject({
    kind: z.literal("url"),
    url: z.string().trim().max(512),
    username: username.optional(),
    month: month.optional(),
  }),
  z.strictObject({ kind: z.literal("pgn"), text: z.string().trim().min(1).max(100000) }),
  z.strictObject({ kind: z.literal("fen"), text: z.string().trim().min(1).max(160) }),
])

export function fromURL(input) {
  let url
  try {
    url = new URL(input.url)
  } catch {
    throw new ApiError(400, "Enter a public HTTPS game URL.")
  }
  ensure(
    url.protocol === "https:" && !url.username && !url.password && !url.port,
    400,
    "Only public HTTPS game URLs are supported."
  )
  if (["lichess.org", "www.lichess.org"].includes(url.hostname)) {
    const match = url.pathname.match(
      /^\/(?:game\/(?:export\/)?)?([a-zA-Z0-9]{8})(?:\/(?:white|black)|\.pgn)?\/?$/
    )
    if (match) return { kind: "lichess", id: match[1] }
  }
  if (["chess.com", "www.chess.com"].includes(url.hostname)) {
    const id = chesscomId(url.pathname)
    ensure(id, 400, "Use a Chess.com game/live or game/daily URL.")
    ensure(
      input.username && input.month,
      400,
      "Enter one player’s username and the month the game finished."
    )
    const pool = url.pathname.toLowerCase().split("/").includes("daily") ? "daily" : "live"
    return parse(chessInput, {
      kind: "chesscom",
      id,
      pool,
      username: input.username,
      month: input.month,
    })
  }
  throw new ApiError(400, "Use a public Chess.com or Lichess game link.")
}

function validateBoard(board, fields) {
  const [, , rights, target, halfmove, fullmove] = fields
  ensure(/^\d{1,6}$/.test(halfmove) && /^[1-9]\d{0,5}$/.test(fullmove), 422, "Invalid counters.")
  ensure(rights === "-" || /^K?Q?k?q?$/.test(rights), 422, "Invalid castling field.")
  const has = (square, type, color) =>
    board.get(square)?.type === type && board.get(square)?.color === color
  for (const right of rights === "-" ? "" : rights) {
    const color = right === right.toUpperCase() ? "w" : "b"
    const rank = color === "w" ? "1" : "8"
    const rook = right.toLowerCase() === "k" ? "h" : "a"
    ensure(
      has("e" + rank, "k", color) && has(rook + rank, "r", color),
      422,
      "Inconsistent castling rights."
    )
  }
  if (target !== "-") {
    const white = board.turn() === "w"
    const file = target[0]
    ensure(
      Number(halfmove) === 0 &&
        !board.get(target) &&
        !board.get(file + (white ? "7" : "2")) &&
        has(file + (white ? "5" : "4"), "p", white ? "b" : "w"),
      422,
      "Impossible en passant field."
    )
  }
  const pieces = board.board().flat().filter(Boolean)
  for (const colour of ["w", "b"]) {
    const side = pieces.filter((p) => p.color === colour)
    const king = side.find((p) => p.type === "k")
    ensure(
      king && side.length <= 16 && side.filter((p) => p.type === "p").length <= 8,
      422,
      "Invalid standard material."
    )
    ensure(
      board.turn() === colour || !board.isAttacked(king.square, board.turn()),
      422,
      "The side that just moved cannot be in check."
    )
  }
}

export function parseFen(text) {
  try {
    const fields = text.split(/\s+/)
    ensure(fields.length === 6, 422, "FEN requires six fields.")
    const board = new Chess(text)
    validateBoard(board, fields)
    return { provider: "fen", initial: board.fen(), white: "White", black: "Black", moveCount: 0 }
  } catch {
    throw new ApiError(422, "Enter a valid standard chess FEN with both kings and six fields.")
  }
}

const cleanTag = (value, fallback) =>
  !value || value === "?" ? fallback : value.trim().slice(0, 80)

export function parseGame(pgn) {
  ensure(Buffer.byteLength(pgn) <= 100000, 413, "Use a single PGN of at most 100 KB.")
  const headers = [...pgn.matchAll(/^[ \t]*\[(\w+)[ \t]+"(.*)"[ \t]*\][ \t]*$/gm)]
  const tags = new Set()
  for (const [, key, value] of headers) {
    ensure(
      !tags.has(key.toLowerCase()),
      422,
      "Import one game at a time without duplicate headers."
    )
    tags.add(key.toLowerCase())
    if (key.toLowerCase() === "variant")
      ensure(/^(standard|chess|normal)$/i.test(value), 422, "Only standard chess is supported.")
    if (key.toLowerCase() === "fen") {
      ensure(key === "FEN", 422, "Use a FEN header with SetUp.")
      parseFen(value)
    }
    if (key.toLowerCase() === "termination")
      ensure(
        !/unterminated|ongoing|in progress/i.test(value),
        422,
        "A game marked as ongoing cannot be imported."
      )
  }
  const main = pgn.replace(/\{[^}]*\}|;[^\r\n]*|^\[.*?\]$/gm, " ").trim()
  ensure(!main.endsWith("*"), 422, "A game marked as ongoing cannot be imported.")
  ensure(main.length <= 25000, 413, "The game contains too much notation.")
  const board = new Chess()
  try {
    board.loadPgn(pgn, { strict: true })
  } catch {
    throw new ApiError(422, "Could not replay this PGN. Check the headers and legal moves.")
  }
  const meta = board.getHeaders()
  ensure(
    !meta.FEN || meta.SetUp === "1" || meta.FEN === new Chess().fen(),
    422,
    "Custom starts require a SetUp header set to 1."
  )
  ensure(
    !meta.Variant || /^(standard|chess|normal)$/i.test(meta.Variant),
    422,
    "Only standard chess is supported."
  )
  const result = meta.Result
  const declared = headers.find(([_, key]) => key === "Result")?.[2]
  ensure(
    complete.test(result) && (!declared || declared === result),
    422,
    "Supply a completed game with a consistent 1-0, 0-1 or 1/2-1/2 result."
  )
  const moves = board.history()
  ensure(
    moves.length > 0 && moves.length <= 600 && !moves.includes("--"),
    422,
    "Import one game with 1–600 half-moves."
  )
  const start = meta.FEN ? parseFen(meta.FEN).initial : new Chess().fen()
  if (board.isCheckmate())
    ensure(
      result === (board.turn() === "w" ? "0-1" : "1-0"),
      422,
      "The result contradicts checkmate."
    )
  if (board.isStalemate() || board.isInsufficientMaterial())
    ensure(result === "1/2-1/2", 422, "The final position is drawn.")
  const date = z.iso
    .date()
    .safeParse((meta.EndDate || meta.UTCDate || meta.Date || "").replaceAll(".", "-"))
  const rating = (value) => (/^\d{1,5}$/.test(value) ? Number(value) : undefined)
  const control = meta.TimeControl || ""
  const [base, inc] = control.split("+").map(Number)
  const duration = base + (inc || 0) * 40
  const speed = control.includes("/")
    ? "daily"
    : !base
      ? undefined
      : duration < 180
        ? "bullet"
        : duration < 600
          ? "blitz"
          : duration < 1800
            ? "rapid"
            : "classical"
  // Store only a clean main line. Never render supplier HTML, arbitrary tags or comments.
  const replay = new Chess(start)
  try {
    for (const move of moves) replay.move(move, { strict: true })
  } catch {
    throw new ApiError(422, "Moves do not match the starting position.")
  }
  replay.setHeader("Result", result)
  const white = cleanTag(meta.White, "White"),
    black = cleanTag(meta.Black, "Black")
  replay.setHeader("White", white.replace(/["\\\r\n]/g, ""))
  replay.setHeader("Black", black.replace(/["\\\r\n]/g, ""))
  return {
    provider: "pgn",
    white,
    black,
    whiteRating: rating(meta.WhiteElo),
    blackRating: rating(meta.BlackElo),
    date: date.success ? date.data : undefined,
    result,
    speed,
    control: timeLabel(control),
    initial: start,
    pgn: replay.pgn(),
    moveCount: moves.length,
  }
}

export async function preview(input) {
  const source = input.kind === "url" ? fromURL(input) : input
  if (source.kind === "fen") return parseFen(source.text)
  if (source.kind === "pgn") return parseGame(source.text)
  const remote = source.kind === "lichess" ? await lichessGame(source.id) : await chessGame(source)
  const { pgn, id, ...metadata } = remote
  const game = parseGame(pgn)
  return { ...game, ...metadata, provider: source.kind, externalId: id }
}

export function fingerprint(game) {
  const moves = game.pgn?.split(/\r?\n\r?\n/).at(-1) || ""
  const key = [
    game.initial,
    moves,
    game.white.toLowerCase(),
    game.black.toLowerCase(),
    game.date || "",
  ]
  return createHash("sha256").update(JSON.stringify(key)).digest("hex")
}

export async function saveImport(owner, source) {
  const game = await preview(source)
  const filter = { owner, fingerprint: fingerprint(game) }
  try {
    const saved = await ImportedGame.findOneAndUpdate(
      filter,
      { $setOnInsert: game },
      {
        upsert: true,
        returnDocument: "after",
        includeResultMetadata: true,
        runValidators: true,
      }
    )
    return { created: !saved.lastErrorObject.updatedExisting, game: saved.value }
  } catch (error) {
    if (error.code !== 11000) throw error
    const existing = await ImportedGame.findOne(filter)
    if (!existing) throw error
    return { created: false, game: existing }
  }
}

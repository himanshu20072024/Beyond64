import { test, beforeAll, afterAll, expect } from "vitest"
import { connectDatabase } from "../src/db/index.js"
import { User } from "../src/models/user.model.js"
import { Game } from "../src/models/game.model.js"
import { finish, play, startGame } from "../src/services/game.service.js"
import { persist, record } from "../src/services/history.service.js"
import { register } from "../src/services/auth.service.js"
import { credentials } from "./users.js"
import { config } from "../src/constants.js"
import { Chess } from "chess.js"

let close, room
beforeAll(async () => {
  close = await connectDatabase({ test: true })
  const w = await register(credentials("PlayedWhite"))
  const b = await register(credentials("PlayedBlack"))
  room = {
    seats: { w, b },
    control: { minutes: 10, increment: 0 },
    mode: "standard",
    type: "public",
    rated: true,
  }
}, 120000)
afterAll(async () => close?.(), 30000)

test("two deliveries of a result update both accounts exactly once and PGN reproduces final FEN", async () => {
  startGame(room)
  play(room, "w", { from: "e2", to: "e4" }, performance.now())
  finish(room, "w", "Resignation")
  const data = record(room)
  const first = await persist(data)
  const second = await persist(data)
  expect(first.changes.w).toBe(Math.round(config.K_FACTOR / 2))
  expect(second.users).toHaveLength(0)
  const white = await User.findById(room.seats.w.id)
  expect(white.stats.games).toBe(1)
  expect(white.ratings.rapid).toBe(config.INITIAL_RATING + first.changes.w)
  expect(white.ratings.bullet).toBe(config.INITIAL_RATING)
  const game = await Game.findById(data._id)
  const chess = new Chess()
  chess.loadPgn(game.pgn)
  expect(chess.fen()).toBe(data.fen)
})
test("assisted rooms and direct challenges are unrated", async () => {
  for (const options of [
    { mode: "assisted", type: "private" },
    { mode: "standard", type: "direct" },
  ]) {
    Object.assign(room, options)
    startGame(room)
    finish(room, "b", "Resignation")
    const saved = await persist(record(room))
    expect(saved.changes).toEqual({ w: 0, b: 0 })
  }
})

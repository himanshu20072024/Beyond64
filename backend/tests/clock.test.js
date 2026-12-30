import { test, expect } from "vitest"
import { Chess } from "chess.js"
import { newClock, remaining, switchClock, canMate } from "../src/services/clock.service.js"
import { startGame, expire, act, play } from "../src/services/game.service.js"

test("elapsed time and increments are applied exactly once on a successful move", () => {
  const clock = newClock({ minutes: 1, increment: 2 }, 100)
  expect(remaining(clock, 900)).toEqual({ w: 59200, b: 60000 })
  switchClock(clock, 2100)
  expect(remaining(clock, 3700)).toEqual({ w: 60000, b: 58400 })
})
test("timeout precedes late moves even between timer checks", () => {
  const room = {
    seats: { w: { username: "A" }, b: { username: "B" } },
    control: { minutes: 1, increment: 0 },
  }
  startGame(room)
  room.game.clock.since -= 61000
  act(room, "w", { id: room.game.id, version: 0, action: "move", move: { from: "e2", to: "e4" } })
  expect(room.game.result).toMatchObject({ winner: "b", reason: "Timeout" })
  expect(room.game.moves).toHaveLength(0)
  expect(expire(room)).toBe(false)
})
test("flag fall is a draw without mating material", () => {
  const room = {
    seats: { w: { username: "A" }, b: { username: "B" } },
    control: { minutes: 1, increment: 0 },
  }
  startGame(room)
  room.game.chess = new Chess("7k/8/8/8/8/8/7P/K7 w - - 0 1")
  expect(canMate(room.game.chess, "b")).toBe(false)
  room.game.clock.since -= 61000
  expect(expire(room)).toBe(true)
  expect(room.game.result.winner).toBeNull()
})

test.each([
  [false, 26, 26],
  [true, 0, 100],
  [true, 45, 100],
  [true, 100, 100],
  [true, 230, 230],
])("premove %s with %i ms elapsed costs %i ms before increment", (premove, elapsed, cost) => {
  const clock = newClock({ minutes: 1, increment: 2 }, 1000)
  expect(switchClock(clock, 1000 + elapsed, premove)).toBe(true)
  expect(remaining(clock, 1030 + elapsed)).toEqual({ w: 62000 - cost, b: 59970 })
})

test.each([50, 100])("premove cannot borrow an increment with %i ms left", (balance) => {
  const room = {
    seats: { w: { username: "A" }, b: { username: "B" } },
    control: { minutes: 1, increment: 2 },
  }
  startGame(room)
  const { clock, chess } = room.game
  clock.w = balance
  const fen = chess.fen()
  expect(() => play(room, "w", { from: "e2", to: "e5" }, clock.since, true)).toThrow("Illegal")
  expect(clock.w).toBe(balance)
  play(room, "w", { from: "e2", to: "e4" }, clock.since, true)
  expect(room.game.result).toMatchObject({ winner: "b", reason: "Timeout" })
  expect(clock).toMatchObject({ w: 0, b: 60000, active: null })
  expect(chess.fen()).toBe(fen)
  expect(chess.history()).toEqual([])
  expect(room.game.moves).toEqual([])
})

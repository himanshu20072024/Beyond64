import { test, expect } from "vitest"
import { Chess } from "chess.js"
import { newClock, remaining, switchClock, canMate } from "../src/services/clock.service.js"
import { startGame, expire, act } from "../src/services/game.service.js"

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

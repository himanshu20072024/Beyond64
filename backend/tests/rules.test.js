import { test, expect } from "vitest"
import { Chess } from "chess.js"
import { startGame, act } from "../src/services/game.service.js"

function position(fen) {
  const room = {
    seats: { w: { username: "White" }, b: { username: "Black" } },
    control: { minutes: 1, increment: 0 },
  }
  startGame(room)
  room.game.chess = new Chess(fen)
  return room
}

function move(room, from, to, promotion) {
  const { id, version, chess } = room.game
  act(room, chess.turn(), { id, version, action: "move", move: { from, to, promotion } })
}

test("castling moves the rook and records SAN", () => {
  const room = position("4k3/8/8/8/8/8/8/4K2R w K - 0 1")
  move(room, "e1", "g1")
  expect(room.game.chess.get("f1").type).toBe("r")
  expect(room.game.moves[0].san).toBe("O-O")
})
test("en passant removes the passed pawn", () => {
  const room = position("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2")
  move(room, "e5", "d6")
  expect(room.game.chess.get("d5")).toBeUndefined()
  expect(room.game.moves[0].captured).toBe("p")
})
test("promotion requires a piece and an underpromotion may draw", () => {
  const room = position("7k/P7/8/8/8/8/8/7K w - - 0 1")
  expect(() => move(room, "a7", "a8")).toThrow()
  move(room, "a7", "a8", "n")
  expect(room.game.result.reason).toBe("Insufficient material")
})
test("stalemate differs from checkmate", () => {
  const room = position("k7/2Q5/2K5/8/8/8/8/8 w - - 0 1")
  move(room, "c7", "b6")
  expect(room.game.result.reason).toBe("Stalemate")
})
test("fifty moves without a pawn move or capture", () => {
  const room = position("4k3/8/8/8/8/8/8/4K2R w - - 99 51")
  move(room, "h1", "h2")
  expect(room.game.result.reason).toBe("Fifty-move rule")
})

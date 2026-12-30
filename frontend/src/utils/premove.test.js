import { expect, test } from "vitest"
import { Chess } from "chess.js"
import { project, legalPremove } from "./premove"

function plan(chess, side, ...moves) {
  return project(
    chess,
    side,
    moves.map(([from, to, promotion]) => ({ move: { from, to, promotion } }))
  )
}

test("forecast consecutive moves and castling without mutating the game", () => {
  const chess = new Chess()
  const before = chess.fen()
  const moves = [
    ["e7", "e5"],
    ["g8", "f6"],
    ["f8", "c5"],
  ]
  expect(plan(chess, "b").targets("e8")).toHaveLength(0)
  expect(plan(chess, "b", ...moves).targets("e8")).toContainEqual({ to: "g8", promotion: false })
  const projected = plan(chess, "b", ...moves, ["e8", "g8"])
  expect(projected.pieces.get("f8").type).toBe("r")
  expect(projected.pieces.has("h8")).toBe(false)
  expect(projected.targets("f8").map((m) => m.to)).toContain("e8")
  expect(projected.targets("g1")).toHaveLength(0)
  expect(chess.fen()).toBe(before)
})

test("projected underpromotions can move again, and execution requires an exact choice", () => {
  const chess = new Chess("1r5k/P7/8/8/8/8/8/7K w - - 0 1")
  const p = plan(chess, "w", ["a7", "b8", "n"])
  expect(p.targets("b8").map((m) => m.to)).toContain("c6")
  expect(p.targets("b8").map((m) => m.to)).not.toContain("c8")
  expect(legalPremove(chess.fen(), "w", { from: "a7", to: "b8" })).toBe(false)
  for (const promotion of ["q", "n", "r", "b"])
    expect(legalPremove(chess.fen(), "w", { from: "a7", to: "b8", promotion })).toBe(true)
})

test("pawn diagonals are speculative until the reply creates a legal capture", () => {
  const chess = new Chess()
  for (const san of ["e4", "a6", "e5"]) chess.move(san)
  const move = { from: "e5", to: "d6" }
  expect(
    plan(chess, "w")
      .targets("e5")
      .map((m) => m.to)
  ).toContain("d6")
  expect(legalPremove(chess.fen(), "w", move)).toBe(false)
  for (const [reply, legal] of [
    ["d5", true],
    ["d6", true],
    ["b6", false],
  ]) {
    chess.move(reply)
    expect(legalPremove(chess.fen(), "w", move)).toBe(legal)
    chess.undo()
  }
})

test("current checks, pins, missing pieces and attacked castling paths invalidate plans", () => {
  const check = "4r2k/8/8/8/8/8/P7/4K3 w - - 0 1"
  expect(legalPremove(check, "w", { from: "a2", to: "a4" })).toBe(false)
  expect(legalPremove(check, "w", { from: "e1", to: "d1" })).toBe(true)
  expect(legalPremove(check, "w", { from: "b2", to: "b4" })).toBe(false)
  expect(legalPremove("4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1", "w", { from: "e2", to: "d2" })).toBe(
    false
  )
  expect(legalPremove("5r1k/8/8/8/8/8/8/4K2R w K - 0 1", "w", { from: "e1", to: "g1" })).toBe(false)
})

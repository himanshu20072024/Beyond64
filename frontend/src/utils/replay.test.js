import { expect, test } from "vitest"
import { Chess } from "chess.js"
import { fromPGN, extend, position } from "./replay"

test("PGN replay and branching preserve the initial position", () => {
  const line = fromPGN("1. e4 e5 2. Nf3")
  expect(position(line, 0)).toBe(new Chess().fen())
  const next = extend(line, 1, { from: "c7", to: "c5" })
  expect(next.moves.map((m) => m.san)).toEqual(["e4", "c5"])
  expect(line.moves).toHaveLength(3)
})

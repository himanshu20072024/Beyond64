import { test, expect } from "vitest"
import { Chess } from "chess.js"
import { captureText, material } from "./material"
import { replaySnapshot, position, sequence } from "./replay"

test("reconnects and historical captures derive from immutable snapshots", () => {
  const chess = new Chess()
  const moves = ["e4", "d5", "exd5", "Qxd5", "Nc3", "Qe5+", "Be2", "Qxe2+"].map((san) => {
    const { from, to, color, captured } = chess.move(san)
    return Object.freeze({ from, to, san, color, captured })
  })
  const first = replaySnapshot(moves.slice(0, 3))
  const line = replaySnapshot(moves, first)
  expect(line.moves[2]).toBe(first.moves[2])
  expect(first.moves).toHaveLength(3)
  expect(replaySnapshot(moves)).toEqual(line)
  expect(replaySnapshot(moves, line)).toBe(line)
  expect(position(line, 8)).toBe(chess.fen())
  const at = (i) => material(position(line, i), line.moves, i)
  expect(at(2).w).toEqual({ counts: {}, lead: 0 })
  expect(at(3).w).toEqual({ counts: { p: 1 }, lead: 1 })
  expect(at(4).b).toEqual({ counts: { p: 1 }, lead: 0 })
  expect(at(8).b).toEqual({ counts: { p: 1, b: 1 }, lead: 3 })
  expect(captureText(line.moves[7])).toBe("Black Queen captured White Bishop on e2.")
})

test("en passant describes both squares, with counts grouped by captured type", () => {
  const chess = new Chess()
  for (const san of ["e4", "a6", "e5", "d5", "exd6", "Nf6", "dxc7"]) chess.move(san)
  const line = sequence(chess)
  expect(captureText(line.moves[4])).toBe(
    "White Pawn captured Black Pawn on d5 (en passant to d6)."
  )
  expect(material(chess.fen(), line.moves, 7).w).toEqual({ counts: { p: 2 }, lead: 2 })
})

test("material uses the selected FEN for missing pieces, promotion and recapture", () => {
  const chess = new Chess("1r5k/P7/8/8/8/8/8/7K w - - 0 1")
  expect(material(chess.fen(), [], 0).b.lead).toBe(4)
  chess.move("a8=Q+")
  chess.move("Rxa8")
  const line = sequence(chess)
  expect(material(position(line, 1), line.moves, 1).w.lead).toBe(4)
  expect(material(position(line, 2), line.moves, 2).b).toEqual({ counts: { q: 1 }, lead: 5 })
})

import { expect, test } from "vitest"
import { Chess } from "chess.js"
import { sequence, position } from "../../utils/replay"
import { transition } from "./motion"

function step(fen, san, flipped = false) {
  const chess = new Chess(fen)
  chess.move(san)
  const line = sequence(chess)
  return [
    { fen: position(line, 0), flipped },
    { fen: position(line, 1), last: line.moves[0], flipped },
  ]
}

test("only a new position travels, with the inverse offset on a flipped board", () => {
  const [a, b] = step(undefined, "e4")
  expect(transition(a, b).e4.travel).toBe("translate(0cqw, 25cqw)")
  expect(transition(b, a).e2.travel).toBe("translate(0cqw, -25cqw)")
  expect(transition(...step(undefined, "e4", true)).e4.travel).toBe("translate(0cqw, -25cqw)")
  expect(transition(b, { ...b })).toEqual({})
  expect(transition(b, { ...b, flipped: true })).toEqual({})
  expect(transition(a, b, { fen: a.fen, from: "e2", to: "e4" })).toEqual({})
})

test.each([
  ["w", "O-O", "e1", "g1", "h1", "f1"],
  ["b", "O-O-O", "e8", "c8", "a8", "d8"],
])(
  "castling animates both pieces for %s, including after a drag",
  (side, san, king, to, rook, end) => {
    const [a, b] = step("r3k2r/8/8/8/8/8/8/R3K2R " + side + " KQkq - 0 1", san)
    expect(Object.keys(transition(a, b))).toEqual([to, end])
    expect(Object.keys(transition(b, a))).toEqual([king, rook])
    expect(Object.keys(transition(a, b, { fen: a.fen, from: king, to }))).toEqual([end])
  }
)

test("en passant fades and restores the pawn on the bypassed square", () => {
  const [a, b] = step("7k/8/8/3pP3/8/8/8/K7 w - d6 0 2", "exd6")
  expect(transition(a, b).d5.ghost).toEqual({ type: "p", color: "b" })
  expect(transition(b, a).d5.appear).toBe(true)
  expect(transition(b, a).e5.travel).toBeDefined()
})

test("capture promotion moves a pawn, fades the rook and reverses the underpromotion", () => {
  const [a, b] = step("1r5k/P7/8/8/8/8/8/7K w - - 0 1", "axb8=N")
  expect(transition(a, b).b8).toMatchObject({ promote: "w", ghost: { type: "r", color: "b" } })
  expect(transition(b, a).b8).toEqual({ appear: true, ghost: { type: "n", color: "w" } })
  expect(transition(b, a).a7.travel).toBeDefined()
})

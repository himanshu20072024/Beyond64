import { expect, test } from "vitest"
import { parseScore, scoreLabel, whiteShare, terminalScore } from "./evaluation"
import { fromPGN } from "./replay"

test.each([
  ["cp 150", "w", "+1.5"],
  ["cp 230", "b", "-2.3"],
  ["cp -40", "b", "+0.4"],
  ["cp 0", "b", "0.0"],
  ["mate -3", "b", "M3"],
  ["mate 5", "b", "-M5"],
  ["mate 0", "w", "Checkmate"],
])("formats %s with %s to play from White's perspective", (text, side, label) => {
  expect(scoreLabel(parseScore("info depth 12 score " + text, side))).toBe(label)
})

test("the nonlinear split is symmetric, bounded and reserves full coverage for checkmate", () => {
  const share = (cp) => whiteShare({ cp })
  expect(share(0)).toBe(50)
  expect(share(150)).toBeGreaterThan(50)
  expect(share(-150)).toBeCloseTo(100 - share(150))
  expect(share(2000) - share(1900)).toBeLessThan(share(100) - share(0))
  expect(share(10000)).toBeLessThan(100)
  expect(whiteShare(parseScore("score mate 0", "b"))).toBe(100)
  expect(whiteShare(parseScore("score mate 0", "w"))).toBe(0)
})

test.each([
  ["7k/5K2/6Q1/8/8/8/8/8 b - - 0 1", "Stalemate"],
  ["7k/8/8/8/8/8/8/K7 w - - 0 1", "Insufficient material"],
  ["7k/8/8/8/8/8/8/K3R3 w - - 100 55", "Fifty-move rule"],
])("terminal draw for %s", (initial, draw) => {
  expect(terminalScore({ initial, moves: [] }, 0)).toEqual({ cp: 0, draw })
})

test("only the selected replay prefix can be drawn or checkmated", () => {
  const repeated = fromPGN("1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 1/2-1/2")
  expect(terminalScore(repeated, 4)).toBeNull()
  expect(terminalScore(repeated, 8).draw).toBe("Threefold repetition")
  const agreed = fromPGN("1. e4 e5 1/2-1/2")
  expect(terminalScore(agreed, 1)).toBeNull()
  expect(terminalScore(agreed, 2)).toEqual({ cp: 0, draw: "Draw" })
  const mate = fromPGN("1. f3 e5 2. g4 Qh4# 0-1")
  expect(terminalScore(mate, 3)).toBeNull()
  expect(terminalScore(mate, 4)).toEqual({ cp: -1000, mate: 0 })
})

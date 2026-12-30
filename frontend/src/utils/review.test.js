import { test, expect } from "vitest"
import { classify, readScore, summarize } from "./review"
import { fromPGN } from "./replay"

test("uses the FEN side on a game starting with Black", () => {
  const line = fromPGN('[SetUp "1"]\n[FEN "7k/8/8/8/8/8/p7/7K b - - 0 17"]\n\n17... a1=Q+ 0-1')
  const report = summarize(line, [{ cp: -300 }, { cp: -250 }])
  expect(report.w).toBeNull()
  expect(report.b.loss).toBe("50.0")
  expect(report.moves[0].label).toBe("Inaccuracy")
})

test("converts side-relative scores, bounds mates and excludes incomplete search bounds", () => {
  expect(readScore("info score cp 98", "b")).toEqual({ cp: -98 })
  expect(readScore("info score mate -2", "b")).toEqual({ cp: 1000, mate: 2 })
  expect(readScore("info score cp 3456", "w")).toEqual({ cp: 1000 })
  expect(readScore("info score cp 100 lowerbound", "w")).toBeNull()
})

test("estimates mover loss, classification thresholds and independent accuracies", () => {
  expect([0, 49, 50, 100, 200].map(classify)).toEqual([
    "Good",
    "Good",
    "Inaccuracy",
    "Mistake",
    "Blunder",
  ])
  const line = fromPGN("1. e4 c5 2. Nf3 1-0")
  const report = summarize(
    line,
    [100, 0, 200, 240].map((cp) => ({ cp }))
  )
  expect(report.moves.map((m) => m.loss)).toEqual([100, 200, 0])
  expect(report.w).toEqual({ loss: "50.0", accuracy: "75.7" })
  expect(report.b).toEqual({ loss: "200.0", accuracy: "26.4" })
})

test("a sacrifice needs an accepted deficit and a clear engine gap", () => {
  const line = fromPGN("1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. Bxf7+ *")
  const before = { cp: 80, best: "c4f7", lines: [{ cp: 80 }, { cp: -120 }] }
  const after = { cp: 70, best: "e8f7", lines: [{ pv: ["e8f7", "f3g5"] }] }
  const label = () =>
    summarize(line, [...Array(6).fill({ cp: 0 }), before, after]).moves.at(-1).label
  expect(label()).toBe("Brilliant")
  after.best = "e8e7"
  expect(label()).toBe("Great")
  before.lines[1].cp = 70
  expect(label()).toBe("Best")
})

test("missed mate and opening prefixes depend on move history and side", () => {
  const line = fromPGN("1. e4 e5 2. f3 *")
  const report = summarize(line, [{ cp: 0 }, { cp: 0 }, { cp: 1000, mate: 2 }, { cp: -100 }])
  expect(report.moves.map((m) => m.label)).toEqual(["Book", "Blunder", "Miss"])
})

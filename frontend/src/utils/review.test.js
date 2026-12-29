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

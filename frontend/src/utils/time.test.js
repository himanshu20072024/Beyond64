import { test, expect } from "vitest"
import { category, presets, parseTime } from "./time"

test("all supported time controls are categorized", () => {
  expect(presets.map(category)).toEqual([
    "Bullet",
    "Bullet",
    "Blitz",
    "Blitz",
    "Blitz",
    "Blitz",
    "Rapid",
    "Rapid",
    "Rapid",
  ])
  expect(parseTime("15+10")).toEqual({ minutes: 15, increment: 10 })
})

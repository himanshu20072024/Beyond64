import { test, expect } from "vitest"
import { elo } from "../src/services/rating.service.js"

test("Elo is zero sum, rewards upsets, and leaves an equal draw unchanged", () => {
  expect(elo(1200, 1200, "w", 32)).toEqual({ w: 16, b: -16 })
  expect(elo(1000, 1800, "w", 32).w).toBeGreaterThan(16)
  expect(elo(1200, 1200, null, 32)).toEqual({ w: 0, b: 0 })
  const delta = elo(1400, 1000, null, 24)
  expect(delta.w + delta.b).toBe(0)
  expect(delta.w).toBeLessThan(0)
})

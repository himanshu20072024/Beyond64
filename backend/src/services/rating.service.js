import { config } from "../constants.js"

export function elo(white, black, winner, k = config.K_FACTOR) {
  const expected = 1 / (1 + 10 ** ((black - white) / 400))
  const actual = winner === null ? 0.5 : winner === "w" ? 1 : 0
  const delta = Math.round(k * (actual - expected)) || 0
  return { w: delta, b: -delta || 0 }
}

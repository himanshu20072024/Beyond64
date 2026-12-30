export function newClock(control, now = performance.now()) {
  const base = control.minutes * 60000
  return { w: base, b: base, increment: control.increment * 1000, active: "w", since: now }
}

export function remaining(clock, now = performance.now(), minimum = 0) {
  const { w, b, active, since } = clock
  const left = { w, b }
  if (active) left[active] = Math.max(0, left[active] - Math.max(minimum, now - since))
  return left
}

export function switchClock(clock, now, premove = false) {
  const { active } = clock
  // Elapsed time already includes network and processing latency.
  clock[active] = remaining(clock, now, premove ? 100 : 0)[active]
  if (!clock[active]) return false
  clock[active] += clock.increment
  clock.active = active === "w" ? "b" : "w"
  clock.since = now
  return true
}

export function stopClock(clock) {
  Object.assign(clock, remaining(clock), { active: null })
}

// A lone minor can sometimes mate with assistance from the losing side's pieces.
export function canMate(chess, side) {
  const pieces = chess
    .board()
    .flat()
    .filter((p) => p && p.type !== "k")
  const own = pieces.filter((p) => p.color === side)
  if (!own.length || chess.isInsufficientMaterial()) return false
  if (own.some((p) => "prq".includes(p.type))) return true
  if (own.some((p) => p.type === "n"))
    return own.length > 1 || pieces.some((p) => p.color !== side && p.type !== "q")
  if (pieces.some((p) => "pn".includes(p.type))) return true
  return (
    new Set(pieces.filter((p) => p.type === "b").map((p) => chess.squareColor(p.square))).size > 1
  )
}

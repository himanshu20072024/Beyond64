import { Chess } from "chess.js"
import { position } from "./replay"

export function classify(loss) {
  if (loss >= 200) return "Blunder"
  if (loss >= 100) return "Mistake"
  if (loss >= 50) return "Inaccuracy"
  return "Good"
}

export const grades = {
  Brilliant: ["!!", "#42ded0"],
  Great: ["!", "#79caff"],
  Book: ["▤", "#d6ad89"],
  Best: ["★", "#9ee573"],
  Excellent: ["♦", "#63cf99"],
  Good: ["✓", "#b4c8a0"],
  Inaccuracy: ["?!", "#ffd469"],
  Mistake: ["?", "#ffab61"],
  Miss: ["×", "#ff879f"],
  Blunder: ["??", "#ff6965"],
}
const book = [
  "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O",
  "e4 e5 Nf3 Nc6 Bc4 Bc5",
  "e4 c5 Nf3 d6 d4 cxd4 Nxd4",
  "e4 c5 Nf3 Nc6",
  "e4 e6 d4 d5",
  "e4 c6 d4 d5",
  "d4 d5 c4 e6",
  "d4 d5 c4 dxc4",
  "d4 Nf6 c4 g6 Nc3 Bg7",
  "d4 Nf6 c4 e6 Nc3 Bb4",
  "c4 e5",
  "Nf3 d5",
].map((line) => line.split(" "))
const values = { p: 1, n: 3, b: 3, r: 5, q: 9 }
const chance = (cp) => 1 / (1 + Math.exp(-cp / 260))
export const display = (s) =>
  s.mate === 0
    ? "Checkmate"
    : s.mate
      ? "M" + s.mate
      : (s.cp > 0 ? "+" : "") + (s.cp / 100).toFixed(2)

function grade(move, fen, before, after, sign, loss, opening) {
  const a = chance(sign * before.cp),
    b = chance(sign * after.cp)
  const drop = Math.max(0, a - b)
  const exact =
    before.best === move.from + move.to + (move.san.match(/=([QRBN])/)?.[1].toLowerCase() || "")
  if (opening && loss < 50 && !before.mate) return "Book"
  if (exact) {
    const second = before.lines?.[1]
    if (second && loss <= 25 && a - chance(sign * second.cp) >= 0.12 && b >= 0.43) {
      // Require the engine's principal reply to accept a real material deficit.
      const chess = new Chess(fen)
      const played = chess.move(move.san)
      if (
        after.best?.slice(2, 4) === move.to &&
        values[played.piece] >= 3 &&
        !played.promotion &&
        a < 0.92 &&
        b >= 0.49
      ) {
        const reply = chess.move(after.best)
        const recapture = after.lines?.[0]?.pv[1]
        const recovered = recapture ? values[chess.move(recapture).captured] || 0 : 0
        if (values[reply.captured] - (values[played.captured] || 0) - recovered >= 2)
          return "Brilliant"
      }
      return "Great"
    }
    return "Best"
  }
  if (
    (before.mate * sign > 0 && !(after.mate * sign > 0) && after.mate !== 0) ||
    (a >= 0.72 &&
      b < 0.57 &&
      drop >= 0.2 &&
      before.lines?.[1] &&
      a - chance(sign * before.lines[1].cp) >= 0.12)
  )
    return "Miss"
  if (after.mate === 0) return "Best"
  if (drop >= 0.26) return "Blunder"
  if (drop >= 0.13) return "Mistake"
  if (loss >= 50 && drop < 0.025) return "Good"
  if (loss <= 15) return "Excellent"
  return classify(loss)
}

export function summarize(line, scores) {
  const players = { w: [], b: [] }
  let openings = line.initial === new Chess().fen() ? book : []
  const moves = line.moves.map((move, index) => {
    const side = position(line, index).split(" ")[1]
    const before = scores[index],
      after = scores[index + 1]
    const loss = Math.max(0, (before.cp - after.cp) * (side === "w" ? 1 : -1))
    openings = openings.filter((seq) => seq[index] === move.san)
    const sign = side === "w" ? 1 : -1
    const label = grade(move, position(line, index), before, after, sign, loss, openings.length)
    const swing = (chance(sign * after.cp) - chance(sign * before.cp)) * 100
    players[side].push(loss)
    return {
      ...move,
      side,
      loss,
      best: before.best,
      label,
      swing,
      icon: grades[label][0],
      color: grades[label][1],
    }
  })
  function average(losses) {
    if (!losses.length) return null
    const mean = (fn) => losses.reduce((sum, x) => sum + fn(x), 0) / losses.length
    return {
      loss: mean((x) => x).toFixed(1),
      accuracy: mean((x) => 100 * Math.exp(-x / 150)).toFixed(1),
    }
  }
  return { moves, w: average(players.w), b: average(players.b) }
}

// UCI scores are relative to the current side. Graphs always use White's perspective.
export function readScore(text, side) {
  const match = text.match(/\bscore (cp|mate) (-?\d+)/)
  if (!match || /upperbound|lowerbound/.test(text)) return null
  const value = Number(match[2]) * (side === "w" ? 1 : -1)
  if (match[1] === "mate") return { cp: Math.sign(value) * 1000, mate: value }
  return { cp: Math.min(1000, Math.max(-1000, value)) }
}

const memory = new Map()
function cacheKey(line, depth, multi) {
  return JSON.stringify([line.initial, line.moves.map((m) => m.san), depth, multi])
}
export function cached(line, depth = 8, multi = 2) {
  const key = cacheKey(line, depth, multi)
  if (memory.has(key)) return memory.get(key)
  try {
    const entry = JSON.parse(sessionStorage.getItem("b64:sf19:v2"))
    if (entry?.key === key) return entry.result
  } catch {
    /* Storage may be disabled. */
  }
}
function remember(key, result) {
  memory.set(key, result)
  if (memory.size > 10) memory.delete(memory.keys().next().value)
  try {
    sessionStorage.setItem("b64:sf19:v2", JSON.stringify({ key, result }))
  } catch {
    /* Keep the in-memory copy. */
  }
}

export function startReview(line, depth, { progress, complete, fail }, multi = 2) {
  const hit = cached(line, depth, multi)
  if (hit) {
    complete(hit)
    return () => {}
  }
  let worker
  try {
    worker = new Worker("/engine/stockfish-19-lite-single.js")
  } catch {
    fail("Stockfish cannot start in this browser.")
    return () => {}
  }
  const scores = [],
    history = []
  const current = new Chess(line.initial)
  let lines,
    timer,
    closed = false
  function stop() {
    closed = true
    clearTimeout(timer)
    worker.terminate()
  }
  function error() {
    if (closed) return
    stop()
    fail("The review stopped. Try again at a lower depth.")
  }
  function watchdog() {
    clearTimeout(timer)
    timer = setTimeout(error, 60000)
  }
  function next() {
    if (closed) return
    if (scores.length === line.moves.length + 1) {
      stop()
      const result = { version: 1, depth, multi, scores }
      remember(cacheKey(line, depth, multi), result)
      complete(result)
      return
    }
    watchdog()
    if (scores.length) {
      const m = current.move(line.moves[scores.length - 1].san)
      history.push(m.from + m.to + (m.promotion || ""))
    }
    if (current.isGameOver()) {
      scores.push(
        current.isCheckmate() ? { cp: current.turn() === "w" ? -1000 : 1000, mate: 0 } : { cp: 0 }
      )
      progress(scores.length)
      next()
      return
    }
    lines = []
    worker.postMessage(
      "position fen " + line.initial + (history.length ? " moves " + history.join(" ") : "")
    )
    worker.postMessage("go depth " + depth)
  }
  worker.onerror = error
  worker.onmessage = ({ data }) => {
    if (closed) return
    if (data === "uciok") {
      worker.postMessage("setoption name Hash value 16")
      worker.postMessage("setoption name MultiPV value " + multi)
      worker.postMessage("isready")
    } else if (data === "readyok") next()
    else if (data.startsWith("info ") && lines) {
      const score = readScore(data, current.turn())
      const pv = data.split(" pv ")[1]?.trim().split(/\s+/).slice(0, 8)
      const rank = Number(data.match(/multipv (\d+)/)?.[1] || 1)
      if (score && pv) lines[rank - 1] = { ...score, pv }
    } else if (data.startsWith("bestmove")) {
      const best = data.split(" ")[1]
      if (!lines[0] || lines[0].pv[0] !== best) return error()
      const { pv, ...score } = lines[0]
      scores.push({ ...score, best, lines })
      progress(scores.length)
      next()
    }
  }
  watchdog()
  worker.postMessage("uci")
  return stop
}

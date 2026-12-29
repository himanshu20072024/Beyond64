import { Chess } from "chess.js"
import { position } from "./replay"

export function classify(loss) {
  if (loss >= 200) return "Blunder"
  if (loss >= 100) return "Mistake"
  if (loss >= 50) return "Inaccuracy"
  return "Good"
}

export function summarize(line, scores) {
  const players = { w: [], b: [] }
  const moves = line.moves.map((move, index) => {
    const side = position(line, index).split(" ")[1]
    const before = scores[index],
      after = scores[index + 1]
    const loss = Math.max(0, (before.cp - after.cp) * (side === "w" ? 1 : -1))
    players[side].push(loss)
    return { ...move, side, loss, best: before.best, label: classify(loss) }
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

export function startReview(line, depth, { progress, complete, fail }) {
  let worker
  try {
    worker = new Worker("/engine/stockfish-19-lite-single.js")
  } catch {
    fail("Stockfish cannot start in this browser.")
    return () => {}
  }
  const scores = []
  let current,
    score,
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
      complete({ version: 1, depth, scores })
      return
    }
    watchdog()
    const fen = position(line, scores.length)
    current = new Chess(fen)
    if (current.isGameOver()) {
      const cp = current.isCheckmate() ? (current.turn() === "w" ? -1000 : 1000) : 0
      scores.push({ cp })
      progress(scores.length)
      next()
      return
    }
    score = null
    worker.postMessage("position fen " + fen)
    worker.postMessage("go depth " + depth)
  }
  worker.onerror = error
  worker.onmessage = ({ data }) => {
    if (closed) return
    if (data === "uciok") {
      worker.postMessage("setoption name Hash value 16")
      worker.postMessage("isready")
    } else if (data === "readyok") next()
    else if (data.startsWith("info ") && current) {
      score = readScore(data, current.turn()) || score
    } else if (data.startsWith("bestmove")) {
      const best = data.split(" ")[1]
      if (!score || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(best)) return error()
      scores.push({ ...score, best })
      progress(scores.length)
      next()
    }
  }
  watchdog()
  worker.postMessage("uci")
  return stop
}

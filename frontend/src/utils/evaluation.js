import { Chess } from "chess.js"
import { position } from "./replay"

// UCI reports the side to move. Keep a single White-relative convention.
export function parseScore(text, side) {
  const match = text.match(/\bscore (cp|mate) (-?\d+)/)
  if (!match || /upperbound|lowerbound/.test(text)) return null
  const sign = side === "w" ? 1 : -1
  const value = Number(match[2]) * sign
  if (match[1] === "cp") return { cp: value }
  return { cp: (Math.sign(value) || -sign) * 1000, mate: value }
}

export function scoreLabel(score, digits = 1) {
  if (!score) return "…"
  if (score.mate === 0) return "Checkmate"
  if (score.mate) return (score.mate < 0 ? "-M" : "M") + Math.abs(score.mate)
  const cp = Math.abs(score.cp)
  const magnitude = (digits === 1 ? Math.round(cp / 10) / 10 : cp / 100).toFixed(digits)
  return (Number(magnitude) ? (score.cp > 0 ? "+" : "-") : "") + magnitude
}

export function whiteShare(score) {
  if (!score) return 50
  if (score.mate === 0) return score.cp > 0 ? 100 : 0
  if (score.mate) return score.mate > 0 ? 98 : 2
  return 50 + 48 * Math.tanh(score.cp / 500)
}

// FEN alone cannot establish threefold repetition. Only consider the selected
// prefix and compare piece placement, turn, castling and en passant rights.
function repeated(line, index, fen) {
  const key = (value) => value.split(" ", 4).join(" ")
  const target = key(fen)
  const start = Math.max(0, index - Number(fen.split(" ")[4]))
  let count = 1
  for (let i = index - 2; i >= start; i -= 2) {
    if (key(position(line, i)) === target && ++count === 3) return true
  }
  return false
}

export function terminalScore(line, index, result = line.result) {
  const fen = position(line, index)
  const chess = new Chess(fen)
  if (chess.isCheckmate()) return { cp: chess.turn() === "w" ? -1000 : 1000, mate: 0 }
  if (chess.isStalemate()) return { cp: 0, draw: "Stalemate" }
  if (chess.isInsufficientMaterial()) return { cp: 0, draw: "Insufficient material" }
  if (chess.isDrawByFiftyMoves()) return { cp: 0, draw: "Fifty-move rule" }
  if (repeated(line, index, fen)) return { cp: 0, draw: "Threefold repetition" }
  if (index === line.moves.length && result === "1/2-1/2") return { cp: 0, draw: "Draw" }
  return null
}

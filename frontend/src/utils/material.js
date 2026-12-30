import { Chess } from "chess.js"

const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
export const pieces = { p: "Pawn", n: "Knight", b: "Bishop", r: "Rook", q: "Queen", k: "King" }
export const sideName = (side) => (side === "w" ? "White" : "Black")

export function captureText(move) {
  if (!move?.captured) return ""
  const victim = move.side === "w" ? "Black" : "White"
  const where =
    move.captureSquare === move.to
      ? move.to
      : move.captureSquare + " (en passant to " + move.to + ")"
  return `${sideName(move.side)} ${pieces[move.piece]} captured ${victim} ${pieces[move.captured]} on ${where}.`
}

export function material(fen, moves, index) {
  const counts = { w: {}, b: {} }
  for (let i = 0; i < index; i++) {
    const { side, captured } = moves[i]
    if (captured) counts[side][captured] = (counts[side][captured] || 0) + 1
  }
  // Starting FENs and promoted pieces make the capture list alone insufficient.
  let balance = 0
  for (const piece of new Chess(fen).board().flat()) {
    if (piece) balance += values[piece.type] * (piece.color === "w" ? 1 : -1)
  }
  return {
    w: { counts: counts.w, lead: Math.max(0, balance) },
    b: { counts: counts.b, lead: Math.max(0, -balance) },
  }
}

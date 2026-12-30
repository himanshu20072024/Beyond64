import { Chess } from "chess.js"

export const options = {
  enabled: "Enable Premoves",
  multiple: "Allow Multiple Premoves",
  queen: "Auto Queen Promotion",
  highlights: "Show Premove Highlights",
}

export function preferences() {
  return Object.fromEntries(
    Object.keys(options).map((key) => [key, localStorage.getItem("premove-" + key) !== "off"])
  )
}

// A projection is only for picking squares. Never feed it into the live board,
// the clock, history, or the rules engine. Opponent replies are still unknown.
export function project(chess, side, queue) {
  const pieces = new Map(
    chess
      .board()
      .flat()
      .filter(Boolean)
      .map((p) => [p.square, p])
  )
  const rank = side === "w" ? "1" : "8"
  const rights = chess.getCastlingRights(side)
  for (const {
    move: { from, to, promotion },
  } of queue) {
    const piece = pieces.get(from)
    if (piece?.color !== side) continue
    if (piece.type === "k") {
      rights.k = rights.q = false
      if (from === "e" + rank && ["g" + rank, "c" + rank].includes(to)) {
        const short = to[0] === "g"
        const rook = (short ? "h" : "a") + rank
        pieces.set((short ? "f" : "d") + rank, pieces.get(rook))
        pieces.delete(rook)
      }
    }
    if (from === "h" + rank) rights.k = false
    if (from === "a" + rank) rights.q = false
    pieces.delete(from)
    pieces.set(to, { ...piece, type: promotion ?? piece.type })
  }

  function targets(from) {
    const piece = pieces.get(from)
    if (piece?.color !== side) return []
    const moves = []
    const file = from.charCodeAt(0)
    const row = Number(from[1])
    function add(dx, dy) {
      if (file + dx < 97 || file + dx > 104 || row + dy < 1 || row + dy > 8) return false
      const to = String.fromCharCode(file + dx) + (row + dy)
      const target = pieces.get(to)
      // A friendly piece under attack may be replaced by the opponent
      // before our turn. Allow a recapture, never a move through that piece.
      if (
        target?.color === side &&
        (target.type === "k" || (piece.type === "p" && !dx) || !chess.isAttacked(to, chess.turn()))
      )
        return false
      moves.push({ to, promotion: piece.type === "p" && (row + dy === 1 || row + dy === 8) })
      return !target
    }

    if (piece.type === "p") {
      const step = side === "w" ? 1 : -1
      // A diagonal can become a capture (including en passant) next turn.
      add(-1, step)
      add(1, step)
      if (add(0, step) && row === (side === "w" ? 2 : 7)) add(0, 2 * step)
    } else if (piece.type === "n") {
      for (const x of [-2, -1, 1, 2])
        for (const y of [-2, -1, 1, 2]) if (Math.abs(x * y) === 2) add(x, y)
    } else {
      for (const dx of [-1, 0, 1])
        for (const dy of [-1, 0, 1]) {
          if (!dx && !dy) continue
          if (piece.type === "b" && (!dx || !dy)) continue
          if (piece.type === "r" && dx && dy) continue
          for (let n = 1; n <= 7; n++) {
            if (!add(n * dx, n * dy) || piece.type === "k") break
          }
        }
      if (piece.type === "k" && from === "e" + rank) {
        if (rights.k && !pieces.has("f" + rank) && !pieces.has("g" + rank)) add(2, 0)
        if (
          rights.q &&
          !pieces.has("b" + rank) &&
          !pieces.has("c" + rank) &&
          !pieces.has("d" + rank)
        )
          add(-2, 0)
      }
    }
    return moves
  }
  return { pieces, targets }
}

// Re-evaluate only the head, using the authoritative post-reply position.
export function legalPremove(fen, side, move) {
  const chess = new Chess(fen)
  return (
    chess.turn() === side &&
    chess
      .moves({ square: move.from, verbose: true })
      .some((m) => m.to === move.to && m.promotion === move.promotion)
  )
}

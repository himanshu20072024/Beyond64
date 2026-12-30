// A frame is tied to the displayed FEN, never to a socket version or a clock tick.
export const speeds = { Off: 0, Fast: 110, Normal: 200, Slow: 360 }

export function animationSpeed() {
  const speed = localStorage.getItem("piece-speed")
  return Object.hasOwn(speeds, speed) ? speed : "Normal"
}

export function offset(from, to, flipped) {
  const unit = flipped ? -12.5 : 12.5
  const x = (from.charCodeAt(0) - to.charCodeAt(0)) * unit
  const y = (Number(to[1]) - Number(from[1])) * unit
  return `translate(${x}cqw, ${y}cqw)`
}

export function transition(previous, next, dropped) {
  const effects = {}
  if (previous.flipped !== next.flipped || previous.fen === next.fen) return effects
  const back = previous.last?.before === next.fen
  const move = back ? previous.last : next.last
  if (
    !move ||
    move.before !== (back ? next : previous).fen ||
    move.after !== (back ? previous : next).fen
  ) {
    // Distant jumps have no single legal trajectory. Crossfade only the changed squares.
    for (const [i, piece] of next.squares.entries()) {
      const old = previous.squares[i]
      if (old?.color === piece?.color && old?.type === piece?.type) continue
      effects[(piece || old).square] = { appear: !!piece, ghost: old }
    }
    return effects
  }

  const { from, to, promotion, captured, piece, captureSquare } = move
  const side = move.side || move.color
  function slide(a, b) {
    const start = back ? b : a
    const end = back ? a : b
    effects[end] = { travel: offset(start, end, next.flipped) }
  }
  const dragged =
    !back && dropped?.fen === previous.fen && dropped.from === from && dropped.to === to
  if (!dragged) slide(from, to)
  if (piece === "k" && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) {
    const short = to[0] === "g"
    slide((short ? "h" : "a") + from[1], (short ? "f" : "d") + from[1])
  }
  if (captured) {
    const square = captureSquare || (move.isEnPassant?.() ? to[0] + from[1] : to)
    if (back) effects[square] = { appear: true }
    else {
      effects[square] ??= {}
      effects[square].ghost = { type: captured, color: side === "w" ? "b" : "w" }
    }
  }
  if (promotion) {
    // Move a pawn all the way to the last rank, then reveal the chosen piece.
    if (back) {
      effects[to] ??= {}
      effects[to].ghost = { type: promotion, color: side }
    } else {
      effects[to] ??= {}
      effects[to].promote = side
    }
  }
  return effects
}

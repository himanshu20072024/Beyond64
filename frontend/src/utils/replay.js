import { Chess, DEFAULT_POSITION } from "chess.js"

function record(move) {
  const { from, to, san, before, after, color, piece, captured, promotion } = move
  const captureSquare = captured && (move.isEnPassant() ? to[0] + from[1] : to)
  return { from, to, san, before, after, side: color, piece, captured, promotion, captureSquare }
}

export function sequence(chess) {
  const moves = chess.history({ verbose: true })
  return {
    initial: moves[0]?.before || chess.fen(),
    moves: moves.map(record),
  }
}

export function fromPGN(pgn) {
  const chess = new Chess()
  chess.loadPgn(pgn)
  if (!chess.history().length && !pgn.includes("[FEN ") && !pgn.includes("[Result "))
    throw Error("No moves found")
  return { ...sequence(chess), result: chess.getHeaders().Result }
}

export function extend(line, index, move) {
  const chess = new Chess(position(line, index))
  return { initial: line.initial, moves: [...line.moves.slice(0, index), record(chess.move(move))] }
}

export function position(line, index) {
  return index > 0 ? line.moves[index - 1].after : line.initial
}

// Reuse the confirmed prefix between snapshots. A new tab can rebuild the same
// timeline entirely from the server's coordinates, including underpromotions.
export function replaySnapshot(moves, previous = { initial: DEFAULT_POSITION, moves: [] }) {
  let start = 0
  while (start < moves.length && previous.moves[start]?.san === moves[start].san) start++
  if (start === moves.length && start === previous.moves.length) return previous
  const chess = new Chess(position(previous, start))
  const steps = previous.moves.slice(0, start)
  for (let i = start; i < moves.length; i++) steps.push(record(chess.move(moves[i])))
  return { initial: previous.initial, moves: steps }
}

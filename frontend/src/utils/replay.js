import { Chess } from "chess.js"

export function sequence(chess) {
  const moves = chess.history({ verbose: true })
  return {
    initial: moves[0]?.before || chess.fen(),
    moves: moves.map(({ from, to, san, after }) => ({ from, to, san, after })),
  }
}

export function fromPGN(pgn) {
  const chess = new Chess()
  chess.loadPgn(pgn)
  if (!chess.history().length && !pgn.includes("[FEN ") && !pgn.includes("[Result "))
    throw Error("No moves found")
  return sequence(chess)
}

export function extend(line, index, move) {
  const chess = new Chess(position(line, index))
  const { from, to, san, after } = chess.move(move)
  return { initial: line.initial, moves: [...line.moves.slice(0, index), { from, to, san, after }] }
}

export function position(line, index) {
  return index > 0 ? line.moves[index - 1].after : line.initial
}

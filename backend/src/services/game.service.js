import { Chess } from "chess.js"
import { randomUUID } from "node:crypto"
import { ApiError, ensure } from "../utils/ApiError.js"

export function startGame(room) {
  const chess = new Chess()
  chess.setHeader("White", room.seats.w.username)
  chess.setHeader("Black", room.seats.b.username)
  chess.setHeader("Event", "Beyond64 " + room.type)
  chess.setHeader("Date", new Date().toISOString().slice(0,10).replaceAll("-", "."))
  chess.setHeader("TimeControl", room.control.minutes * 60 + "+" + room.control.increment)
  room.game = {
    id: randomUUID(), chess, moves: [], version: 0, started: Date.now(),
    result: null, draw: null, rematch: null
  }
}

export function snapshot(game) {
  if (!game) return null
  const { id, chess, moves, version, result, draw, rematch } = game
  return { id, fen: chess.fen(), turn: chess.turn(), moves, version, result, draw, rematch }
}

export function finish(room, winner, reason) {
  const game = room.game
  if (game.result) return
  const score = winner === "w" ? "1-0" : winner === "b" ? "0-1" : "1/2-1/2"
  game.chess.setHeader("Result", score)
  game.draw = null
  game.result = { winner, score, reason, ended: Date.now() }
  game.version++
}

export function play(room, side, input) {
  const game = room.game
  const { chess } = game
  ensure(chess.turn() === side, 409, "Wait for your turn.")
  let move
  try { move = chess.move(input) }
  catch { throw new ApiError(400, "Illegal move.") }
  const { from, to, san, captured, promotion, color } = move
  game.moves.push({ from, to, san, captured, promotion, color })
  if (game.draw && game.draw !== side) game.draw = null
  if (chess.isCheckmate()) finish(room, side, "Checkmate")
  else if (chess.isStalemate()) finish(room, null, "Stalemate")
  else if (chess.isInsufficientMaterial()) finish(room, null, "Insufficient material")
  else if (chess.isThreefoldRepetition()) finish(room, null, "Threefold repetition")
  else if (chess.isDrawByFiftyMoves()) finish(room, null, "Fifty-move rule")
}

export function act(room, side, input) {
  const game = room.game
  ensure(game && game.id === input.id && game.version === input.version, 409, "Position changed. Try again.")
  ensure(side, 403, "Only seated players can act.")
  const { action } = input
  if (action === "rematch") {
    ensure(!room.departed && game.result && game.rematch !== side, 409, "Rematch unavailable.")
    if (game.rematch) {
      room.seats = { w: room.seats.b, b: room.seats.w }
      startGame(room)
      return
    }
    game.rematch = side
  } else {
    ensure(!game.result, 409, "Game already over.")
    if (action === "move") play(room, side, input.move)
    else if (action === "resign") finish(room, side === "w" ? "b" : "w", "Resignation")
    else if (action === "offer") {
      ensure(!game.draw, 409, "A draw is already pending.")
      game.draw = side
    } else {
      ensure(game.draw && game.draw !== side, 409, "No draw offer to answer.")
      if (action === "accept") finish(room, null, "Draw by agreement")
      else game.draw = null
    }
  }
  game.version++
}

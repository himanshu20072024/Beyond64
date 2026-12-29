import mongoose from "mongoose"
import { User, profile } from "../models/user.model.js"
import { Game } from "../models/game.model.js"
import { speed } from "../models/challenge.model.js"
import { elo } from "./rating.service.js"

export function record(room) {
  const { game, control, mode, type, seats } = room
  const { winner, score, reason, ended } = game.result
  const player = ({ id, username }) => ({ id, username })
  return {
    _id: game.id,
    players: { w: player(seats.w), b: player(seats.b) },
    participants: [seats.w.id, seats.b.id],
    rated:
      room.rated && mode === "standard" && type === "public" && !seats.w.guest && !seats.b.guest,
    type,
    mode,
    category: speed(control),
    control,
    moves: game.moves,
    pgn: game.chess.pgn(),
    fen: game.chess.fen(),
    winner,
    score,
    reason,
    started: game.started,
    ended,
  }
}

export async function persist(data) {
  return mongoose.connection.transaction(async (session) => {
    const previous = await Game.findById(data._id).session(session)
    if (previous) return { changes: previous.changes, users: [] }
    const players = {}
    for (const side of ["w", "b"]) {
      const { id } = data.players[side]
      if (!id.startsWith("guest-")) {
        players[side] = await User.findById(id).session(session)
        if (!players[side]) throw Error("Player no longer exists")
      }
    }
    const { category, winner } = data
    const changes = data.rated
      ? elo(players.w.ratings[category], players.b.ratings[category], winner)
      : { w: 0, b: 0 }
    await Game.create([{ ...data, changes }], { session })
    for (const [side, user] of Object.entries(players)) {
      user.stats.games++
      user.stats[!winner ? "draws" : winner === side ? "wins" : "losses"]++
      if (data.rated) user.ratedGames[category]++
      user.ratings[category] += changes[side]
      await user.save({ session })
    }
    return { changes, users: Object.values(players).map(profile) }
  })
}

// Capture the record synchronously. A rematch can change the live seats during the transaction.
export function resultWriter(io) {
  const pending = new Set()
  async function save(data, room, game) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const { changes, users } = await persist(data)
        game.result.changes = changes
        for (const user of users) {
          for (const socket of await io.in(user.id).fetchSockets())
            socket.data.user.ratings = user.ratings
          io.to(user.id).emit("account:state", user)
        }
        io.to(room.id).emit("game:saved", { id: game.id, changes })
        return
      } catch (error) {
        console.error(
          JSON.stringify({ event: "save_failed", game: data._id, attempt, type: error.name })
        )
        if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 1000))
      }
    }
    io.to(room.id).emit("game:unsaved", data._id)
  }
  return {
    enqueue(room) {
      const { game } = room
      if (!game?.result || game.queued) return
      game.queued = true
      const writing = save(record(room), room, game)
      pending.add(writing)
      writing.finally(() => pending.delete(writing))
    },
    drain: () => Promise.allSettled(pending),
  }
}

import { challenge, respond, list } from "../services/matchmaking.service.js"
import { challengeAction, challengeInput } from "../models/challenge.model.js"
import { publish } from "./room.socket.js"

export function notifyPlayers(io, store) {
  for (const id of store.online.keys()) {
    if (!id.startsWith("guest-")) io.to(id).emit("challenges", list(store, id))
  }
}

export function expireChallenges(io, store) {
  const now = Date.now()
  let changed = false
  for (const [id, c] of store.challenges) {
    if (c.expires <= now) {
      store.challenges.delete(id)
      changed = true
    }
  }
  for (const [id, until] of store.cooldowns) if (until <= now) store.cooldowns.delete(id)
  if (changed) notifyPlayers(io, store)
}

export function matchmakingEvents({ on, user, io, store }) {
  if (!user.guest) io.to(user.id).emit("challenges", list(store, user.id))
  on(
    "challenge:create",
    challengeInput,
    (input) => {
      const id = challenge(store, user, input)
      notifyPlayers(io, store)
      return id
    },
    30
  )
  on("challenge:respond", challengeAction, (input) => {
    const room = respond(store, user, input)
    if (room) publish(io, room)
    notifyPlayers(io, store)
    return room?.id
  })
}

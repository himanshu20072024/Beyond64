import { randomUUID } from "node:crypto"
import { ensure } from "../utils/ApiError.js"
import { ensureFree, reserve, takeSeat } from "./room.service.js"
import { timeControl, speed } from "../models/challenge.model.js"

export function removeChallenges(store, id) {
  for (const [key, c] of store.challenges) {
    if (c.owner.id === id || c.target === id) store.challenges.delete(key)
  }
}

function eligible(store, id) {
  return store.online.has(id) && !id.startsWith("guest-") && !store.membership.has(id)
}

export function challenge(store, owner, input, now = Date.now()) {
  ensure(eligible(store, owner.id), 403, "Sign in and leave your current room first.")
  const { target, time } = input
  ensure(
    !target || (target !== owner.id && eligible(store, target)),
    409,
    "That player is unavailable."
  )
  ensure(
    ![...store.challenges.values()].some((c) => c.owner.id === owner.id),
    409,
    "Cancel your current challenge first."
  )
  ensure(
    (store.cooldowns.get(owner.id) || 0) <= now,
    429,
    "Please wait before sending another challenge."
  )
  const id = randomUUID()
  const control = timeControl(time)
  store.cooldowns.set(owner.id, now + 10000)
  store.challenges.set(id, {
    id,
    owner,
    target,
    time,
    control,
    colour: target ? input.colour : "random",
    rated: !target,
    category: speed(control),
    expires: now + 60000,
    declined: new Set(),
  })
  return id
}

export function list(store, id) {
  if (!eligible(store, id)) return []
  return [...store.challenges.values()]
    .filter(
      (c) =>
        c.expires > Date.now() &&
        !c.declined.has(id) &&
        (!c.target || c.target === id || c.owner.id === id)
    )
    .map((c) => ({
      id: c.id,
      time: c.time,
      rated: c.rated,
      colour: c.colour,
      category: c.category,
      remaining: c.expires - Date.now(),
      mine: c.owner.id === id,
      username: c.owner.username,
      rating: c.owner.ratings[c.category],
    }))
}

export function respond(store, user, { id, action }) {
  const c = store.challenges.get(id)
  ensure(c && c.expires > Date.now(), 409, "That challenge is no longer available.")
  if (action === "cancel") {
    ensure(c.owner.id === user.id, 403, "Only the challenger can cancel.")
    store.challenges.delete(id)
    return
  }
  ensure(
    c.owner.id !== user.id &&
      !user.guest &&
      !c.declined.has(user.id) &&
      (!c.target || c.target === user.id),
    403,
    "You cannot answer this challenge."
  )
  if (action === "decline") {
    if (c.target) store.challenges.delete(id)
    else c.declined.add(user.id)
    return
  }
  ensure(eligible(store, c.owner.id) && eligible(store, user.id), 409, "Player unavailable.")
  // Single-process critical section. No asynchronous work between inspection and reservation.
  ensureFree(store, user.id)
  removeChallenges(store, c.owner.id)
  removeChallenges(store, user.id)
  const room = reserve(store, c.owner, {
    name: c.rated ? "Rated game" : "Friendly game",
    control: c.control,
    mode: "standard",
    colour: c.colour,
    type: c.rated ? "public" : "direct",
    rated: c.rated,
  })
  takeSeat(store, room, user, "random")
  return room
}

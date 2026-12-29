import { removeChallenges } from "../services/matchmaking.service.js"
import { createInput, joinInput } from "../models/room.model.js"
import {
  createRoom,
  joinRoom,
  view,
  current,
  members,
  removeMember,
  seat,
  opposite,
} from "../services/room.service.js"
import { finish, expire } from "../services/game.service.js"
import { empty } from "./events.js"

export function publish(io, room) {
  io.results?.enqueue(room)
  for (const id of members(room)) io.in(id).socketsJoin(room.id)
  io.to(room.id).emit("room:state", view(room))
}

export function leave(io, store, room, id) {
  const side = seat(room, id)
  if (side && room.game && !room.game.result) {
    if (!expire(room))
      finish(room, opposite(side), room.offline.has(id) ? "Disconnection" : "Player left")
  }
  for (const member of removeMember(store, room, id)) {
    io.in(member).socketsLeave(room.id)
    io.to(member).emit("room:state", null)
  }
  if (store.rooms.has(room.id)) publish(io, room)
  store.notify()
}

export function roomEvents({ on, user, io, store }) {
  const room = current(store, user.id)
  if (room) {
    room.offline.delete(user.id)
    publish(io, room)
  } else io.to(user.id).emit("room:state", null)
  on(
    "room:create",
    createInput,
    async (input) => {
      const room = await createRoom(store, user, input)
      removeChallenges(store, user.id)
      publish(io, room)
      store.notify()
      return room.id
    },
    10
  )
  on(
    "room:join",
    joinInput,
    async (input) => {
      const room = await joinRoom(store, user, input)
      removeChallenges(store, user.id)
      publish(io, room)
      store.notify()
      return room.id
    },
    15
  )
  on("room:leave", empty, () => {
    const room = current(store, user.id)
    if (room) leave(io, store, room, user.id)
  })
}

export function sweep(io, store) {
  const now = Date.now()
  for (const [key, bucket] of store.attempts) if (bucket.until <= now) store.attempts.delete(key)
  for (const room of store.rooms.values()) {
    if (expire(room)) publish(io, room)
    for (const [id, at] of room.offline) {
      if (now - at > 90000) leave(io, store, room, id)
    }
    if (room.game?.result && now - room.game.result.ended > 600000) {
      for (const id of members(room))
        if (store.membership.get(id) === room.id) leave(io, store, room, id)
    }
    if (store.rooms.has(room.id) && !room.game && now - room.created > 1800000) {
      leave(io, store, room, room.creator)
    }
  }
}

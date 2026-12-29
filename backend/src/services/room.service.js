import { randomInt } from "node:crypto"
import { snapshot, startGame } from "./game.service.js"
import bcrypt from "bcrypt"
import { ensure } from "../utils/ApiError.js"
import { generateRoomId } from "../utils/generateRoomId.js"
import { newRoom } from "../models/room.model.js"
import { config } from "../constants.js"

export const opposite = (colour) => (colour === "w" ? "b" : "w")
export const seat = (room, id) => ["w", "b"].find((c) => room.seats[c]?.id === id)
export const members = (room) =>
  [
    ...Object.values(room.seats)
      .filter(Boolean)
      .map((p) => p.id),
    ...room.spectators,
  ].filter((id) => id !== room.departed)
export const current = (store, id) => store.rooms.get(store.membership.get(id))

export function view(room) {
  if (!room) return null
  const { id, name, creator, control, mode, type, rated, seats, spectators, offline } = room
  const player = (p) =>
    p && {
      id: p.id,
      username: p.username,
      online: !offline.has(p.id),
      ratings: p.ratings,
      avatar: p.avatar,
    }
  return {
    id,
    name,
    creator,
    control,
    mode,
    type,
    rated,
    seats: { w: player(seats.w), b: player(seats.b) },
    game: snapshot(room.game),
    departed: room.departed,
    spectators: [...spectators].filter((id) => !offline.has(id)).length,
  }
}

export function ensureFree(store, id) {
  ensure(!store.membership.has(id), 409, "Leave your current room first.")
}

// All reservations happen synchronously after the last asynchronous hash check.
export function reserve(store, user, options, hashes) {
  ensureFree(store, user.id)
  ensure(store.online.has(user.id), 409, "Reconnect first.")
  const colour = options.colour === "random" ? ["w", "b"][randomInt(2)] : options.colour
  const id = generateRoomId(store.rooms)
  const room = newRoom({ ...options, id, owner: user, colour, hashes })
  store.rooms.set(id, room)
  store.membership.set(user.id, id)
  return room
}

export async function createRoom(store, user, input) {
  ensureFree(store, user.id)
  const cost = config.NODE_ENV === "test" ? 4 : 11
  const hashes = await Promise.all(
    [input.playerPassword, input.spectatorPassword].map((p) => bcrypt.hash(p, cost))
  )
  return reserve(store, user, input, hashes)
}

export function takeSeat(store, room, user, colour) {
  ensureFree(store, user.id)
  const available = room.seats.w ? "b" : "w"
  ensure(!room.seats[available], 409, "Both seats are taken.")
  ensure(
    colour === "random" || colour === available,
    409,
    "That colour is taken. Choose the other colour."
  )
  room.seats[available] = user
  startGame(room)
  store.membership.set(user.id, room.id)
}

export async function joinRoom(store, user, input) {
  ensureFree(store, user.id)
  const room = store.rooms.get(input.id)
  ensure(room?.hashes, 404, "Private room unavailable.")
  const [play, watch] = await Promise.all(
    room.hashes.map((hash) => bcrypt.compare(input.password, hash))
  )
  ensure(play || watch, 403, "Incorrect room password.")
  ensure(
    store.rooms.get(room.id) === room && store.online.has(user.id),
    409,
    "Room or connection closed."
  )
  ensureFree(store, user.id)
  ensure(!room.game?.result, 409, "This game has ended.")
  if (play) {
    ensure(
      room.mode !== "assisted" || input.consent,
      409,
      "This match uses engine assistance. Confirm to join."
    )
    takeSeat(store, room, user, input.colour)
  } else {
    room.spectators.add(user.id)
    store.membership.set(user.id, room.id)
  }
  return room
}

export function removeMember(store, room, id) {
  if (room.game && seat(room, id) && !room.departed) {
    room.departed = id
    store.membership.delete(id)
    room.offline.delete(id)
    return [id]
  }
  const removed = seat(room, id) ? members(room) : [id]
  if (seat(room, id)) store.rooms.delete(room.id)
  else room.spectators.delete(id)
  for (const member of removed) {
    store.membership.delete(member)
    room.offline.delete(member)
  }
  return removed
}

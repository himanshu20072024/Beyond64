import { test, expect, beforeEach, afterEach } from "vitest"
import { launch, send } from "./harness.js"
import { create, join } from "./rooms.js"

let site, white, black, room
beforeEach(async () => {
  site = await launch()
  white = await site.guest()
  black = await site.guest()
  const id = await create(white)
  await join(black, id)
  room = site.store.rooms.get(id)
})
afterEach(() => site.stop())

function command(user, action, move, version = room.game.version) {
  return send(user, "game:act", { action, id: room.game.id, version, move })
}
const move = (user, from, to, version) => command(user, "move", { from, to }, version)

test("out-of-turn, illegal, duplicate and spectator moves are rejected", async () => {
  const guest = await site.guest()
  await join(guest, room.id, "watch123")
  expect((await move(guest, "e2", "e4")).ok).toBe(false)
  expect((await command(guest, "resign")).ok).toBe(false)
  expect((await move(black, "e7", "e6")).ok).toBe(false)
  expect((await move(white, "e2", "e5")).ok).toBe(false)
  expect((await move(white, "e2", "e4")).ok).toBe(true)
  expect((await move(white, "e2", "e4", 0)).ok).toBe(false)
  expect((await move(black, "e7", "e6", 0)).ok).toBe(false)
  expect(room.game.moves).toHaveLength(1)
})

test("checkmate, no duplicate result, then a fresh rematch with colours swapped", async () => {
  await move(white, "f2", "f3")
  await move(black, "e7", "e5")
  await move(white, "g2", "g4")
  await move(black, "d8", "h4")
  expect(room.game.result).toMatchObject({ winner: "b", reason: "Checkmate" })
  expect((await command(black, "resign")).ok).toBe(false)
  const id = room.game.id
  await command(white, "rematch")
  await command(black, "rematch")
  expect(room.game.id).not.toBe(id)
  expect(room.seats.w.id).toBe(black.id)
})
test("draw offers may be declined or accepted only by the opponent", async () => {
  await command(black, "offer")
  expect((await command(black, "accept")).ok).toBe(false)
  await command(white, "decline")
  await command(white, "offer")
  await command(black, "accept")
  expect(room.game.result.winner).toBeNull()
})
test("resignation does not affect another active game", async () => {
  const a = await site.guest(),
    b = await site.guest()
  const other = await create(a)
  await join(b, other)
  await move(white, "g1", "f3")
  await command(black, "resign")
  expect(room.game.result.winner).toBe("w")
  expect(site.store.rooms.get(other).game).toMatchObject({ moves: [], result: null })
})
test("server retains repetition history after a browser reconnect", async () => {
  for (let i = 0; i < 2; i++) {
    await move(white, "g1", "f3")
    await move(black, "g8", "f6")
    white.socket.disconnect()
    white.socket = await site.connect(white.cookie)
    await move(white, "f3", "g1")
    await move(black, "f6", "g8")
  }
  expect(room.game.result.reason).toBe("Threefold repetition")
})

test("premove requests use the same seat, turn, legality and revision checks exactly once", async () => {
  const guest = await site.guest()
  await join(guest, room.id, "watch123")
  const input = {
    action: "move",
    id: room.game.id,
    version: 1,
    move: { from: "e7", to: "e5" },
    premove: true,
  }
  const request = (player, extra) => send(player, "game:act", { ...input, ...extra })
  expect((await request(black, { version: 0 })).ok).toBe(false)
  await move(white, "f2", "f3")
  expect((await request(guest)).ok).toBe(false)
  expect((await request(black, { premove: 0 })).ok).toBe(false)
  expect((await request(black, { move: { from: "e7", to: "e4" } })).ok).toBe(false)
  const replies = await Promise.all([request(black), request(black)])
  expect(replies.filter((r) => r.ok)).toHaveLength(1)
  expect(room.game.moves).toHaveLength(2)
  expect(room.game.moves[1]).not.toHaveProperty("premove")
  await move(white, "g2", "g4")
  expect((await request(black, { version: 3, move: { from: "d8", to: "h4" } })).ok).toBe(true)
  expect(room.game.result).toMatchObject({ winner: "b", reason: "Checkmate" })
  expect(
    (await request(white, { version: room.game.version, move: { from: "a2", to: "a3" } })).ok
  ).toBe(false)
})

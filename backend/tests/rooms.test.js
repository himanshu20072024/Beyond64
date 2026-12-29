import { test, expect, beforeEach, afterEach } from "vitest"
import { launch, send } from "./harness.js"
import { create, join } from "./rooms.js"
import { view } from "../src/services/room.service.js"
import { sweep } from "../src/sockets/room.socket.js"

let site, host, id
beforeEach(async () => {
  site = await launch()
  host = await site.guest()
  id = await create(host)
})
afterEach(async () => site.stop())

test("private lobby only publishes safe fields and rejects reused credentials", async () => {
  const room = site.store.rooms.get(id)
  expect(room.hashes[0]).toMatch(/^\$2/)
  expect(JSON.stringify(view(room))).not.toMatch(/hash|password|play123|watch123/i)
  expect(view(room).seats.w.id).toBe(host.id)
  expect((await join(host, id)).ok).toBe(false)
  const other = await site.guest()
  expect((await join(other, id, "wrong")).error).toMatch(/Incorrect/)
  expect((await join(other, id, "play123", "w")).error).toMatch(/taken/)
})
test("concurrent players compete for one seat, spectators can still watch", async () => {
  const [a, b, c] = await Promise.all([site.guest(), site.guest(), site.guest()])
  const replies = await Promise.all([join(a, id), join(b, id)])
  expect(replies.filter((r) => r.ok)).toHaveLength(1)
  expect((await join(c, id)).ok).toBe(false)
  expect((await join(c, id, "watch123")).ok).toBe(true)
  expect(view(site.store.rooms.get(id)).spectators).toBe(1)
  await send(c, "room:leave")
  expect(view(site.store.rooms.get(id)).spectators).toBe(0)
})
test("last tab disconnect has a grace period and the same guest can reconnect", async () => {
  const room = site.store.rooms.get(id)
  host.socket.disconnect()
  await expect.poll(() => room.offline.size).toBe(1)
  const tab = await site.connect(host.cookie)
  expect(room.offline.size).toBe(0)
  expect(room.seats.w.id).toBe(host.id)
  tab.disconnect()
  await expect.poll(() => room.offline.size).toBe(1)
  room.offline.set(host.id, Date.now() - 91000)
  sweep(site.io, site.store)
  expect(site.store.rooms.size).toBe(0)
})
test("an equal pair of passwords and repeated room attempts are rejected", async () => {
  const client = await site.guest()
  await expect(create(client, { spectatorPassword: "play123" })).rejects.toThrow(/different/)
  for (let i = 0; i < 15; i++) expect((await join(client, id, "incorrect")).ok).toBe(false)
  expect((await join(client, id)).error).toMatch(/Too many/)
})

test("leaving a finished game cannot trap a player in their old spectator list", async () => {
  const challenger = await site.guest()
  await join(challenger, id)
  await send(challenger, "room:leave")
  expect((await join(challenger, id, "watch123")).ok).toBe(false)
  expect(site.store.membership.has(challenger.id)).toBe(false)
  const next = await create(challenger)
  await send(host, "room:leave")
  expect(site.store.membership.get(challenger.id)).toBe(next)
})

test("engine assistance needs consent from each player", async () => {
  const other = await site.guest()
  const room = await create(other, { mode: "assisted", consent: true })
  const next = await site.guest()
  expect((await join(next, room)).ok).toBe(false)
  expect((await join(next, room, "play123", "random", true)).ok).toBe(true)
})

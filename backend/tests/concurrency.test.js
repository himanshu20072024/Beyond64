import { test, expect } from "vitest"
import { launch, send } from "./harness.js"
import { connectDatabase } from "../src/db/index.js"
import { account } from "./users.js"

test("three signed-in browsers race to accept, with no duplicate pairing", async () => {
  const close = await connectDatabase({ test: true })
  const site = await launch()
  try {
    const host = await account(site, "Creator")
    const first = await account(site, "First")
    const second = await account(site, "Second")
    const { data: id } = await send(host, "challenge:create", { time: "5+3", colour: "random" })
    const accept = (user) => send(user, "challenge:respond", { id, action: "accept" })
    const results = await Promise.all([accept(first), accept(second)])
    expect(results.filter((result) => result.ok)).toHaveLength(1)
    expect((await accept(first)).ok).toBe(false)
    expect(site.store.rooms.size).toBe(1)
    const room = [...site.store.rooms.values()][0]
    const players = [room.seats.w.id, room.seats.b.id]
    expect(players).toContain(host.id)
    expect(players).toContain(results[0].ok ? first.id : second.id)
    expect(room.rated).toBe(true)
    expect(site.store.membership.size).toBe(2)
    expect(site.store.challenges.size).toBe(0)
  } finally {
    await site.stop()
    await close()
  }
}, 120000)

import { test, expect } from "vitest"
import { challenge, respond, list, removeChallenges } from "../src/services/matchmaking.service.js"
import { createStore } from "../src/services/store.js"

function lobby() {
  const store = createStore()
  const users = ["alpha", "beta", "gamma"].map((id) => ({
    id,
    username: id,
    ratings: { rapid: 1200 },
  }))
  for (const user of users) store.online.set(user.id, new Set())
  const create = (target) => challenge(store, users[0], { time: "10+0", colour: "b", target })
  return { store, users, create }
}

test("guest, self and duplicate acceptance fail and exactly one challenger is seated", async () => {
  const {
    store,
    users: [a, b, c],
    create,
  } = lobby()
  const input = { id: create(), action: "accept" }
  expect(() => respond(store, a, input)).toThrow()
  expect(() => respond(store, { ...b, guest: true }, input)).toThrow()
  const attempts = await Promise.allSettled([b, c].map(async (user) => respond(store, user, input)))
  expect(attempts.filter((r) => r.status === "fulfilled")).toHaveLength(1)
  expect(store.rooms.size).toBe(1)
  expect(store.membership.size).toBe(2)
  expect(store.challenges.size).toBe(0)
  expect(() => respond(store, b, input)).toThrow()
  expect(() => challenge(store, b, { time: "10+0" })).toThrow()
})

test("direct challenges go only to the named player and respect the requested colour", () => {
  const {
    store,
    users: [a, b, c],
    create,
  } = lobby()
  const id = create(b.id)
  expect(list(store, c.id)).toHaveLength(0)
  expect(() => respond(store, c, { id, action: "accept" })).toThrow()
  const room = respond(store, b, { id, action: "accept" })
  expect(room.seats.b.id).toBe(a.id)
  expect(room.rated).toBe(false)
})

test("declining a public challenge leaves it available, disconnection clears it", () => {
  const {
    store,
    users: [a, b, c],
    create,
  } = lobby()
  const id = create()
  respond(store, b, { id, action: "decline" })
  expect(list(store, b.id)).toHaveLength(0)
  expect(list(store, c.id)).toHaveLength(1)
  removeChallenges(store, a.id)
  expect(list(store, c.id)).toHaveLength(0)
})

test("expiry and cancellation prevent acceptance and immediate reposts", () => {
  const {
    store,
    users: [a, b],
    create,
  } = lobby()
  const id = create()
  store.challenges.get(id).expires = Date.now() - 1
  expect(() => respond(store, b, { id, action: "accept" })).toThrow()
  store.challenges.get(id).expires = Date.now() + 1000
  respond(store, a, { id, action: "cancel" })
  expect(() => respond(store, b, { id, action: "accept" })).toThrow()
  expect(() => create()).toThrow()
})

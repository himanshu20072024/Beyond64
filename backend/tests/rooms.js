import { send } from "./harness.js"

export async function create(host, overrides = {}) {
  const response = await send(host, "room:create", {
    name: "Test room",
    playerPassword: "play123",
    spectatorPassword: "watch123",
    colour: "w",
    control: { minutes: 3, increment: 2 },
    mode: "standard",
    consent: false,
    ...overrides,
  })
  if (!response.ok) throw Error(response.error)
  return response.data
}

export const join = (client, id, password = "play123", colour = "random", consent = false) =>
  send(client, "room:join", { id, password, colour, consent })

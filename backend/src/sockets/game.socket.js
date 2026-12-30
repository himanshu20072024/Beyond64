import { z } from "zod"
import { current, seat } from "../services/room.service.js"
import { act } from "../services/game.service.js"
import { ensure } from "../utils/ApiError.js"
import { publish } from "./room.socket.js"

const square = z.string().regex(/^[a-h][1-8]$/)
const revision = { id: z.uuid(), version: z.number().int().nonnegative() }
const input = z.union([
  z.strictObject({
    ...revision,
    action: z.literal("move"),
    premove: z.boolean().optional(),
    move: z.strictObject({
      from: square,
      to: square,
      promotion: z.enum(["q", "b", "r", "n"]).optional(),
    }),
  }),
  z.strictObject({
    ...revision,
    action: z.enum(["offer", "accept", "decline", "resign", "rematch"]),
  }),
])

export function gameEvents({ on, user, io, store }) {
  on(
    "game:act",
    input,
    (command) => {
      const room = current(store, user.id)
      ensure(room, 403, "Join a game first.")
      act(room, seat(room, user.id), command)
      publish(io, room)
    },
    360
  )
}

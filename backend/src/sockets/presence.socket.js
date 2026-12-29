import { z } from "zod"

const watch = z.strictObject({ ids: z.array(z.string().regex(/^[0-9a-f]{24}$/)).max(10) })

// Only send individual transitions to tabs currently displaying those accounts.
export function presenceEvents(socket, { on, store }) {
  let watched = new Set()
  on(
    "presence:watch",
    watch,
    ({ ids }) => {
      const next = new Set(ids)
      for (const id of watched) if (!next.has(id)) socket.leave("watch:" + id)
      for (const id of next) if (!watched.has(id)) socket.join("watch:" + id)
      watched = next
      return Object.fromEntries(ids.map((id) => [id, store.online.has(id)]))
    },
    240
  )
}

export function publishPresence(io, user, online) {
  if (!user.guest) io.to("watch:" + user.id).emit("presence:change", { id: user.id, online })
}

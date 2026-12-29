import { z } from "zod"

export const colour = z.enum(["w", "b", "random"])
export const control = z.strictObject({
  minutes: z.number().int().min(1).max(180),
  increment: z.number().int().min(0).max(60),
})
const password = z
  .string()
  .min(4)
  .max(64)
  .refine(
    (value) => Buffer.byteLength(value) <= 72 && Boolean(value.trim()),
    "Use 4–72 bytes of non-blank text."
  )
export const createInput = z
  .strictObject({
    name: z.string().trim().min(2).max(48),
    playerPassword: password,
    spectatorPassword: password,
    colour,
    control,
    mode: z.enum(["standard", "assisted"]),
    consent: z.boolean(),
  })
  .refine((data) => data.playerPassword !== data.spectatorPassword, "Use two different passwords.")
  .refine((data) => data.mode !== "assisted" || data.consent, "Confirm engine assistance first.")

export const joinInput = z.strictObject({
  id: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/, "Enter a room ID like ABCD-2345."),
  password,
  colour,
  consent: z.boolean(),
})

export function newRoom({
  id,
  name,
  owner,
  colour,
  control,
  mode,
  hashes,
  type = "private",
  rated = false,
}) {
  return {
    id,
    name,
    creator: owner.id,
    control,
    mode,
    hashes,
    type,
    rated,
    seats: { w: null, b: null, [colour]: owner },
    spectators: new Set(),
    offline: new Map(),
    game: null,
    created: Date.now(),
  }
}

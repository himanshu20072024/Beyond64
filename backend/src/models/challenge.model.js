import { z } from "zod"
import { colour } from "./room.model.js"

export const presets = ["1+0", "2+1", "3+0", "3+2", "5+0", "5+3", "10+0", "15+10", "30+0"]
export const challengeInput = z.strictObject({
  time: z.enum(presets),
  colour,
  target: z
    .string()
    .regex(/^[0-9a-f]{24}$/)
    .optional(),
})
export const challengeAction = z.strictObject({
  id: z.uuid(),
  action: z.enum(["accept", "decline", "cancel"]),
})
export function timeControl(value) {
  const [minutes, increment] = value.split("+").map(Number)
  return { minutes, increment }
}
export function speed(control) {
  const seconds = control.minutes * 60 + control.increment * 40
  return seconds < 180 ? "bullet" : seconds < 600 ? "blitz" : "rapid"
}

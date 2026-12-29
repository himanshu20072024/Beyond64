import { randomInt } from "node:crypto"

const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
export function generateRoomId(rooms) {
  let id
  do {
    const part = () => Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join("")
    id = part() + "-" + part()
  } while (rooms.has(id))
  return id
}

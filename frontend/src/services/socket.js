import { io } from "socket.io-client"

export const socket = io(
  import.meta.env.PROD
    ? location.origin
    : import.meta.env.VITE_SOCKET_URL || "http://localhost:3000",
  {
    autoConnect: false,
    withCredentials: true,
    transports: ["websocket"],
  }
)

export async function send(event, payload = {}) {
  if (!socket.connected) throw Error("Waiting for the server. Try again shortly.")
  const result = await socket.timeout(8000).emitWithAck(event, payload)
  if (!result.ok) throw Error(result.error)
  return result.data
}

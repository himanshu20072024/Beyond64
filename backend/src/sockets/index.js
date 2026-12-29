import { presenceEvents, publishPresence } from "./presence.socket.js"
import { removeChallenges } from "../services/matchmaking.service.js"
import { matchmakingEvents, notifyPlayers, expireChallenges } from "./matchmaking.socket.js"
import { gameEvents } from "./game.socket.js"
import { register } from "./events.js"
import { roomEvents, publish, sweep } from "./room.socket.js"
import { current } from "../services/room.service.js"
import { socketAuth } from "../middlewares/socketAuth.middleware.js"

export function connectSockets(io, store) {
  const timer = setInterval(() => {
    sweep(io, store)
    expireChallenges(io, store)
  }, 250)
  store.notify = () => notifyPlayers(io, store)
  io.httpServer.once("close", () => clearInterval(timer))
  io.use(socketAuth)
  io.on("connection", (socket) => {
    const { user, sid, exp } = socket.data
    if (sid) {
      socket.join("session:" + sid)
      const timeout = setTimeout(
        () => {
          socket.emit("session:expired")
          socket.disconnect(true)
        },
        Math.min(2147483647, Math.max(0, exp * 1000 - Date.now()))
      )
      socket.once("disconnect", () => clearTimeout(timeout))
    }
    const tabs = store.online.get(user.id) || new Set()
    tabs.add(socket.id)
    store.online.set(user.id, tabs)
    socket.join(user.id)
    io.emit("presence", store.online.size)
    if (tabs.size === 1) publishPresence(io, user, true)

    const context = { on: register(socket, store), user, io, store }
    presenceEvents(socket, context)
    roomEvents(context)
    gameEvents(context)
    matchmakingEvents(context)
    socket.on("disconnect", () => {
      tabs.delete(socket.id)
      if (tabs.size) return
      store.online.delete(user.id)
      publishPresence(io, user, false)
      if (!user.guest) {
        removeChallenges(store, user.id)
        store.notify()
      }
      const room = current(store, user.id)
      if (room) {
        room.offline.set(user.id, Date.now())
        publish(io, room)
      }
      io.emit("presence", store.online.size)
    })
  })
}

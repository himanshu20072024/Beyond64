import { socketAuth } from "../middlewares/socketAuth.middleware.js"

export function connectSockets(io, store) {
  io.use(socketAuth)
  io.on("connection", socket => {
    const { user } = socket.data
    const tabs = store.online.get(user.id) || new Set()
    tabs.add(socket.id)
    store.online.set(user.id, tabs)
    socket.join(user.id)
    io.emit("presence", store.online.size)

    socket.on("disconnect", () => {
      tabs.delete(socket.id)
      if (tabs.size) return
      store.online.delete(user.id)
      io.emit("presence", store.online.size)
    })
  })
}

import { useEffect, useState } from "react"
import { socket, send } from "../services/socket"

// Search and profile are separate routes, so each tab needs one watch list.
export default function usePresence(players) {
  const [online, setOnline] = useState({})
  const key = players?.map((player) => player.id).join(",")
  useEffect(() => {
    if (!key) return
    const ids = key.split(",")
    let watching = true
    function change({ id, online }) {
      if (ids.includes(id)) setOnline((state) => ({ ...state, [id]: online }))
    }
    function subscribe() {
      send("presence:watch", { ids })
        .then((snapshot) => {
          if (watching) setOnline(snapshot)
        })
        .catch(() => {
          if (watching) setOnline({})
        })
    }
    socket.on("presence:change", change)
    socket.on("connect", subscribe)
    if (socket.connected) subscribe()
    return () => {
      watching = false
      socket.off("presence:change", change)
      socket.off("connect", subscribe)
      if (socket.connected) send("presence:watch", { ids: [] }).catch(() => {})
    }
  }, [key])
  return (player) => online[player.id] ?? player.online
}

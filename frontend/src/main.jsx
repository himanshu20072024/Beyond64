import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { BrowserRouter } from "react-router-dom"
import { store, update } from "./store"
import { session, message } from "./services/api"
import { socket } from "./services/socket"
import App from "./App"
import "@fontsource-variable/manrope"
import "@fontsource-variable/dm-sans"
import "./style.css"
import "./home.css"

document.documentElement.dataset.board = localStorage.getItem("board") || "pine"
document.documentElement.dataset.coordinates = localStorage.getItem("coordinates") || "on"
const set = (payload) => store.dispatch(update(payload))
async function connect() {
  try {
    const user = await session()
    if (store.getState().user?.id !== user.id) set({ room: null, challenges: [] })
    set({ user, error: "" })
    socket.connect()
  } catch (error) {
    set({ error: message(error) })
  }
}

socket.on("account:state", (user) => set({ user }))
socket.on("game:saved", ({ id, changes }) => {
  const { room } = store.getState()
  if (room?.game?.id === id)
    set({ room: { ...room, game: { ...room.game, result: { ...room.game.result, changes } } } })
})
socket.on("game:unsaved", () =>
  window.dispatchEvent(new CustomEvent("notice", { detail: "Game could not be saved." }))
)
socket.on("challenges", (items) =>
  set({ challenges: items.map((c) => ({ ...c, until: Date.now() + c.remaining })) })
)
socket.on("room:state", (room) =>
  set({ ready: true, room: room && { ...room, received: performance.now() } })
)
socket.on("presence", (online) => set({ online, error: "" }))
socket.on("disconnect", () => set({ online: null, ready: false }))
socket.on("session:expired", () => setTimeout(connect, 100))
socket.on("connect_error", (error) => {
  if (error.message === "Session required") setTimeout(connect, 500)
  else set({ error: message(error) })
})
window.addEventListener("storage", (e) => {
  if (e.key === "session-change") location.reload()
})
connect()

createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </Provider>
)

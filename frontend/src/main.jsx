import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { BrowserRouter } from "react-router-dom"
import { store, update } from "./store"
import { api, message } from "./services/api"
import { socket } from "./services/socket"
import App from "./App"
import "@fontsource-variable/manrope"
import "@fontsource-variable/dm-sans"
import "./style.css"

const set = payload => store.dispatch(update(payload))
socket.on("room:state", room => set({ room:room && { ...room, received:performance.now() } }))
socket.on("presence", online => set({ online, error: "" }))
socket.on("disconnect", () => set({ online: null }))
socket.on("connect_error", error => set({ error: message(error) }))
api.get("/users/session").then(({ data }) => {
  set({ user: data.data })
  socket.connect()
}).catch(error => set({ error: message(error) }))

createRoot(document.getElementById("root")).render(
  <Provider store={store}><BrowserRouter><App /></BrowserRouter></Provider>
)

import { useSelector } from "react-redux"

export default function App() {
  const online = useSelector(state => state.online)
  const error = useSelector(state => state.error)
  return <main className="grid min-h-screen place-content-center text-center">
    <img src="/knight.svg" alt="" className="mx-auto w-16" />
    <h1>Beyond<span>64</span></h1>
    <p>Every square. Endless possibilities.</p>
    <p role="status">{error || (online === null ? "Connecting…" : online + " online")}</p>
  </main>
}

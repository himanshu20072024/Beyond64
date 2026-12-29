import { useState } from "react"
import { Link } from "react-router-dom"
import { useSelector } from "react-redux"
import { ChevronRight, Download } from "lucide-react"
import { api, message } from "../services/api"
import { toast } from "../components/Common"
import useApi from "../hooks/useApi"

export async function download(id) {
  try {
    const { data } = await api.get("/games/" + id + "/pgn", { responseType: "blob" })
    saveFile(data, id)
  } catch (error) {
    toast(message(error))
  }
}

export function saveFile(blob, id) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = "beyond64-" + id + ".pgn"
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export default function History({ recent = false }) {
  const [page, setPage] = useState(1)
  const user = useSelector((s) => s.user)
  const { data, error } = useApi(user && !user.guest ? "/games?page=" + page : null)
  if (user?.guest)
    return (
      <Link className="accent" to="/login">
        Log in for match history
      </Link>
    )
  return (
    <section className={recent ? "stack" : "panel stack"}>
      <h2>{recent ? "Recent matches" : "Match history"}</h2>
      {!data && <p>{error || "Loading matches…"}</p>}
      {data && !data.games.length && <p>Your completed games will appear here.</p>}
      {data?.games.slice(0, recent ? 3 : 10).map((game) => {
        const side = game.players.w.id === user.id ? "w" : "b"
        const opponent = game.players[side === "w" ? "b" : "w"]
        const delta = game.changes[side]
        return (
          <div key={game._id} className="tile row flex-wrap">
            <Link className="grow" to={"/analysis/" + game._id}>
              <b>
                {!game.winner ? "Draw" : game.winner === side ? "Won" : "Lost"} vs{" "}
                {opponent.username}
              </b>
              <p>
                {game.score} · {game.reason} · {new Date(game.ended).toLocaleDateString()}
              </p>
              <small className="capitalize">
                {game.category} {game.control.minutes}+{game.control.increment} ·{" "}
                {game.mode === "assisted"
                  ? "Engine assisted"
                  : game.rated
                    ? "Rated " + (delta > 0 ? "+" : "") + delta
                    : "Unrated"}
              </small>
            </Link>
            <button className="icon" title="Download PGN" onClick={() => download(game._id)}>
              <Download />
            </button>
            <Link title="Replay" to={"/analysis/" + game._id}>
              <ChevronRight />
            </Link>
          </div>
        )
      })}
      {!recent && data?.total > 10 && (
        <div className="row justify-between">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>
            {page} / {Math.ceil(data.total / 10)}
          </span>
          <button disabled={page * 10 >= data.total} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </section>
  )
}

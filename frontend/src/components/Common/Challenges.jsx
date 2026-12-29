import { useEffect, useState } from "react"
import { useSelector } from "react-redux"
import { Link, useLocation } from "react-router-dom"
import { send } from "../../services/socket"
import { toast } from "./index"

export function Challenge({ item }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  async function respond(action) {
    try {
      await send("challenge:respond", { action, id: item.id })
    } catch (error) {
      toast(error.message)
    }
  }
  return (
    <div className="tile challenge">
      <div className="row justify-between">
        <b>{item.mine ? "Waiting for a player" : item.username + " · " + item.rating}</b>
        <small>{Math.max(0, Math.ceil((item.until - now) / 1000))}s</small>
      </div>
      <p className="capitalize">
        {item.category} {item.time} · {item.rated ? "Rated" : "Friendly"}{" "}
        {item.colour !== "random" &&
          "· Challenger plays " + (item.colour === "w" ? "White" : "Black")}
      </p>
      {item.mine ? (
        <button className="small" onClick={() => respond("cancel")}>
          Cancel challenge
        </button>
      ) : (
        <div className="pair">
          <button className="small primary" onClick={() => respond("accept")}>
            Accept
          </button>
          <button className="small" onClick={() => respond("decline")}>
            Decline
          </button>
        </div>
      )}
    </div>
  )
}

export function Notifications() {
  const challenges = useSelector((state) => state.challenges)
  const path = useLocation().pathname
  if (!challenges.length || ["/play", "/friends"].includes(path)) return null
  return (
    <div className="inbox" aria-live="polite">
      <Challenge item={challenges.find((item) => !item.rated) || challenges[0]} />
      {challenges.length > 1 && (
        <Link to="/play" className="secondary small">
          View all ({challenges.length})
        </Link>
      )}
    </div>
  )
}

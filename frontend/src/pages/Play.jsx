import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { useSelector } from "react-redux"
import { Swords, UserRoundPlus } from "lucide-react"
import { Form, Colours } from "../components/Common"
import { send } from "../services/socket"
import { presets } from "../utils/time"
import TimePicker from "../components/Common/TimePicker"
import { Challenge } from "../components/Common/Challenges"
import usePresence from "../hooks/usePresence"
import useApi from "../hooks/useApi"

export default function Play({ direct = false }) {
  const [params] = useSearchParams()
  const [time, setTime] = useState(
    presets.includes(params.get("time")) ? params.get("time") : "10+0"
  )
  const user = useSelector((state) => state.user)
  const challenges = useSelector((state) => state.challenges)
  const room = useSelector((state) => state.room)
  const [query, search] = useState(params.get("user") || "")
  const [target, choose] = useState(null)
  const { data, error } = useApi(
    direct && query ? "/users/search?q=" + encodeURIComponent(query) : null
  )
  const players = data?.filter((p) => p.id !== user?.id)
  const isOnline = usePresence(players)
  if (room)
    return (
      <Link className="primary" to="/rooms">
        Return to room
      </Link>
    )
  if (!user) return <p>Connecting…</p>
  const title = direct ? "Challenge a friend" : "Play online"
  if (user.guest)
    return (
      <section className="panel stack">
        <h1>{title}</h1>
        <p>Sign in to challenge players. You can also play as a guest in a private room.</p>
        <Link
          className="primary"
          to="/login"
          onClick={() => {
            sessionStorage.setItem("afterLogin", direct ? "/friends" : "/play")
            sessionStorage.setItem("time", time)
          }}
        >
          Log in
        </Link>
        <Link className="secondary" to="/rooms">
          Private rooms
        </Link>
      </section>
    )
  function submit({ colour }) {
    if (direct && (!target || !isOnline(target))) throw Error("Select an online player first.")
    return send("challenge:create", { time, colour: colour || "random", target: target?.id })
  }
  return (
    <section className="panel stack">
      <div className="eyebrow">
        {direct ? <UserRoundPlus /> : <Swords />}
        {direct ? "Friendly · Unrated" : "Public · Rated"}
      </div>
      <h1>{title}</h1>
      {challenges.map((item) => (
        <Challenge item={item} key={item.id} />
      ))}
      {!challenges.some((item) => item.mine) && (
        <Form submit={submit} label={direct ? "Send challenge" : "Create challenge"}>
          {direct && (
            <>
              <label>
                Find a player
                <input
                  value={query}
                  placeholder="Search by username"
                  onChange={(e) => {
                    search(e.target.value)
                    choose(null)
                  }}
                />
              </label>
              {error && <p role="alert">{error}</p>}
              {players?.length === 0 && <p>No other players found.</p>}
              {players?.map((p) => (
                <div key={p.id} className="row justify-between">
                  <Link to={"/profile/" + p.username}>{p.username}</Link>
                  <button
                    type="button"
                    className="small"
                    disabled={!isOnline(p)}
                    aria-pressed={target?.id === p.id}
                    onClick={() => choose(p)}
                  >
                    {isOnline(p) ? (target?.id === p.id ? "Selected" : "Select") : "Offline"}
                  </button>
                </div>
              ))}
              <Colours />
            </>
          )}
          <TimePicker value={time} onChange={setTime} />
        </Form>
      )}
      {!direct && (
        <p>The first player to accept starts the game. Challenges expire after one minute.</p>
      )}
    </section>
  )
}

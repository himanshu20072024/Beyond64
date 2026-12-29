import { useState } from "react"
import { Link } from "react-router-dom"
import { Trophy } from "lucide-react"
import useApi from "../hooks/useApi"
import { Avatar } from "./Profile"

export default function Leaderboard() {
  const [category, setCategory] = useState("rapid")
  const { data, error } = useApi("/games/leaderboard?category=" + category)
  return (
    <section className="panel stack">
      <div className="eyebrow">
        <Trophy />
        Top players
      </div>
      <h1>Leaderboard</h1>
      <div className="grid grid-cols-3 gap-2">
        {["bullet", "blitz", "rapid"].map((key) => (
          <button
            key={key}
            className="capitalize"
            aria-pressed={category === key}
            onClick={() => setCategory(key)}
          >
            {key}
          </button>
        ))}
      </div>
      {!data && <p>{error || "Loading players…"}</p>}
      {data?.length === 0 && <p>Finish a rated game in this category to join the leaderboard.</p>}
      {data?.map((user, i) => (
        <Link key={user._id} className="tile row" to={"/profile/" + user.username}>
          <small>{i + 1}</small>
          <Avatar user={user} />
          <b>{user.username}</b>
          <span className="accent ml-auto">{user.ratings[category]}</span>
        </Link>
      ))}
    </section>
  )
}

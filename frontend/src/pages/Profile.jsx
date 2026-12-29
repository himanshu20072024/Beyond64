import History from "./History"
import { useState } from "react"
import { useParams, Link } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import { update } from "../store"
import { api } from "../services/api"
import usePresence from "../hooks/usePresence"
import useApi from "../hooks/useApi"
import { Field, Form, toast } from "../components/Common"

const colours = {
  mint: "#62daa9",
  amber: "#f3c37c",
  blue: "#80c6f7",
  rose: "#f2a4ac",
  violet: "#c8adfc",
}
export function Avatar({ user }) {
  return (
    <span className="avatar" style={{ background: colours[user.avatar] }}>
      {user.username.slice(0, 2).toUpperCase()}
    </span>
  )
}
export function Stats({ user }) {
  return (
    <div className="pair">
      {["games", "wins", "draws", "losses"].map((key) => (
        <div className="tile capitalize row justify-between" key={key}>
          {key}
          <b>{user.stats[key]}</b>
        </div>
      ))}
    </div>
  )
}
export default function Profile() {
  const { username } = useParams()
  const current = useSelector((s) => s.user)
  const other = useApi(username ? "/users/profile/" + encodeURIComponent(username) : null)
  const player = username ? other.data : current
  const isOnline = usePresence(other.data ? [other.data] : null)
  const [editing, setEditing] = useState(false)
  const dispatch = useDispatch()
  if (!player) return <p>{other.error || "Loading player…"}</p>
  if (player.guest)
    return (
      <Link to="/login" className="accent">
        Log in to see your profile
      </Link>
    )
  async function save(values) {
    const { data } = await api.patch("/users/me", values)
    dispatch(update({ user: data.data }))
    setEditing(false)
    toast("Profile updated")
  }
  return (
    <section className="panel stack">
      <div className="row">
        <Avatar user={player} />
        <div>
          <h2>{player.displayName}</h2>
          <p>
            @{player.username} · {username && !isOnline(player) ? "Offline" : "Online"}
          </p>
        </div>
      </div>
      {editing ? (
        <Form label="Save changes" submit={save}>
          <Field
            name="displayName"
            label="Display name"
            maxLength={48}
            defaultValue={player.displayName}
          />
          <label>
            Avatar colour
            <select name="avatar" defaultValue={player.avatar}>
              {Object.keys(colours).map((key) => (
                <option key={key}>{key}</option>
              ))}
            </select>
          </label>
          <label>
            Bio
            <textarea rows={3} name="bio" maxLength={240} defaultValue={player.bio} />
          </label>
        </Form>
      ) : (
        <>
          {player.bio && <p>{player.bio}</p>}
          <p>Joined {new Date(player.createdAt).toLocaleDateString()}</p>
          <div className="row flex-wrap justify-between">
            {Object.entries(player.ratings).map(([key, value]) => (
              <div key={key} className="capitalize">
                <p>{key}</p>
                <h2>{value}</h2>
              </div>
            ))}
          </div>
          <Stats user={player} />
          {!username && <History recent />}
        </>
      )}
      {username && current?.id !== player.id && isOnline(player) && (
        <Link className="primary" to={"/friends?user=" + player.username}>
          Challenge player
        </Link>
      )}
      {!username && (
        <button onClick={() => setEditing(!editing)}>{editing ? "Cancel" : "Edit profile"}</button>
      )}
    </section>
  )
}

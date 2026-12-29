import { Copy, Eye, Crown } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { toast } from "../Common"
import { send } from "../../services/socket"

export function RoomHeader({ room }) {
  const navigate = useNavigate()
  async function leave() {
    if (!confirm("Leave this room? Players forfeit any game still in progress.")) return
    try {
      await send("room:leave")
      navigate("/rooms")
    } catch (error) {
      toast(error.message)
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(room.id)
      toast("Room ID copied")
    } catch {
      toast("Select the room ID to copy it manually.")
    }
  }
  return (
    <div className="row flex-wrap">
      <h2>{room.name}</h2>
      <button className="small" onClick={copy} title="Copy room ID">
        {room.id}
        <Copy size={15} />
      </button>
      <span className="row">
        <Eye size={16} />
        {room.spectators}
      </span>
      <button className="small ml-auto" onClick={leave}>
        Leave room
      </button>
    </div>
  )
}

export function Lobby({ room }) {
  return (
    <section className="panel stack">
      <RoomHeader room={room} />
      <p>
        {room.control.minutes} + {room.control.increment} ·{" "}
        {room.mode === "assisted" ? "Engine assisted" : "Standard"} · Unrated
      </p>
      {["w", "b"].map((colour) => {
        const player = room.seats[colour]
        return (
          <div className="tile row" key={colour}>
            <b>{colour === "w" ? "White" : "Black"}</b>
            {player?.username || "Open seat"}
            {player?.id === room.creator && <Crown aria-label="Creator" size={18} />}
            {player && !player.online && "Reconnecting…"}
          </div>
        )
      })}
      <p>
        {room.seats.w && room.seats.b
          ? "Both players are here."
          : "Waiting for an opponent… Share the room ID and player password privately."}
      </p>
    </section>
  )
}

import { Crown } from "lucide-react"
import Piece from "../../assets/Piece"

const value = { p: 1, n: 3, b: 3, r: 5, q: 9 }
export default function PlayerCard({ side, room, me, children }) {
  const player = room.seats[side]
  const captures = room.game.moves.filter((move) => move.captured)
  const lead = room.game.moves.reduce((total, move) => {
    const captured = value[move.captured] || 0
    const promoted = move.promotion ? value[move.promotion] - value.p : 0
    return total + (captured + promoted) * (side === move.color ? 1 : -1)
  }, 0)
  return (
    <div className="player row flex-wrap">
      <b>
        {player.username}
        {me === side && " (you)"}
      </b>
      {room.creator === player.id && <Crown aria-label="Creator" />}
      {(!player.online || room.departed === player.id) && <small>Offline</small>}
      <div className="captures">
        {captures
          .filter((m) => m.color === side)
          .map((m, i) => (
            <Piece key={i} type={m.captured} color={side === "w" ? "b" : "w"} />
          ))}
      </div>
      {lead > 0 && <small>+{lead}</small>}
      {children}
    </div>
  )
}

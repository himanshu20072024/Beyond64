import { Crown } from "lucide-react"
import Piece from "../../assets/Piece"
import { pieces, sideName } from "../../utils/material"
import "./player.css"

export function Captures({ side, material }) {
  const { counts, lead } = material[side]
  const victim = side === "w" ? "b" : "w"
  return (
    <div className="captures" role="group" aria-label={sideName(side) + " captures"}>
      {Object.keys(pieces).map((type) => {
        const n = counts[type]
        if (!n) return null
        const label = n + " " + sideName(victim) + " " + pieces[type] + (n > 1 ? "s" : "")
        return (
          <span className="captured-group" key={type} role="img" aria-label={label} title={label}>
            <Piece type={type} color={victim} />
            {n > 1 && <b>×{n}</b>}
          </span>
        )
      })}
      {lead > 0 && <strong aria-label={sideName(side) + " leads by " + lead}>+{lead}</strong>}
    </div>
  )
}

export default function PlayerCard({ side, room, me, material, children }) {
  const player = room.seats[side]
  return (
    <div className="player" data-side={side}>
      <div className="player-info">
        <div className="player-name">
          <span className="side-stone" aria-label={sideName(side)} />
          <b title={player.username}>
            {player.username}
            {me === side && " (you)"}
          </b>
          {room.creator === player.id && <Crown aria-label="Creator" />}
          {(!player.online || room.departed === player.id) && <small>Offline</small>}
        </div>
        <Captures side={side} material={material} />
      </div>
      {children}
    </div>
  )
}

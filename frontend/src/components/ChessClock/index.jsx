import { useEffect, useState } from "react"

export default function ChessClock({ room, side }) {
  const { turn, clocks, result } = room.game
  const active = turn === side && !result
  const [now, setNow] = useState(performance.now())
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setNow(performance.now()), 100)
    return () => clearInterval(timer)
  }, [active])
  const ms = Math.max(0, clocks[side] - (active ? Math.max(0, now - room.received) : 0))
  const seconds = Math.ceil(ms / 1000)
  const low = ms < 10000
  return (
    <time
      className={`ml-auto rounded-lg px-3 py-1 font-mono text-xl font-bold tabular-nums ${
        low ? "bg-red-950 text-red-300" : active ? "bg-emerald-300 text-emerald-950" : "bg-zinc-800"
      }`}
    >
      {low
        ? (ms / 1000).toFixed(1)
        : Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")}
    </time>
  )
}

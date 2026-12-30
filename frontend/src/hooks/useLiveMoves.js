import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { toast } from "../components/Common"
import { send, socket } from "../services/socket"
import { legalPremove, preferences } from "../utils/premove"

export default function useLiveMoves(game, me, active) {
  const { id, version, fen, turn, moves } = game
  // Each entry belongs to one specific future turn. Draw offers may change
  // the version without advancing the ply. Rematches mount a fresh Game.
  const ply = moves.length
  const [prefs, configure] = useState(preferences)
  const [queue, setQueue] = useState([])
  const pending = useRef(null)
  const enabled = active && me && prefs.enabled
  const planning = enabled && me !== turn
  const limit = prefs.multiple ? 5 : 1
  const cancel = () => setQueue([])

  useEffect(() => {
    function reset() {
      pending.current = null
      setQueue([])
    }
    function settings(event) {
      if (event.key && !event.key.startsWith("premove-")) return
      configure(preferences())
      setQueue([])
    }
    function escape(event) {
      if (event.key === "Escape") setQueue([])
    }
    socket.on("disconnect", reset)
    window.addEventListener("keydown", escape)
    window.addEventListener("storage", settings)
    return () => {
      socket.off("disconnect", reset)
      window.removeEventListener("keydown", escape)
      window.removeEventListener("storage", settings)
      pending.current = null
    }
  }, [])

  // One request per turn, even if offers or presence updates publish another
  // snapshot before the move is acknowledged. Only a new ply unlocks it.
  async function submit(move, premove) {
    if (!active || me !== turn || pending.current) return false
    const request = { ply, move }
    pending.current = request
    try {
      await send("game:act", { id, version, action: "move", move, premove })
    } catch (error) {
      if (pending.current === request) {
        pending.current = null
        cancel()
        toast(error.message)
      }
      return false
    }
  }

  useLayoutEffect(() => {
    const request = pending.current
    if (request && ply > request.ply) pending.current = null
    const head = queue[0]
    if (!head) return
    if (!enabled) return cancel()
    if (ply > head.ply) {
      // A move from another tab or a skipped position invalidates our plan.
      const actual = moves[head.ply]
      if (
        request?.move !== head.move ||
        actual?.from !== head.move.from ||
        actual.to !== head.move.to ||
        actual.promotion !== head.move.promotion
      )
        return cancel()
      setQueue(queue.slice(1))
      return
    }
    if (ply !== head.ply || pending.current) return
    if (!legalPremove(fen, me, head.move)) {
      cancel()
      toast("Premoves cleared. " + head.move.from + "–" + head.move.to + " is no longer legal.")
      return
    }
    submit(head.move, true)
  })

  function enqueue(move) {
    setQueue((old) =>
      old.length >= limit ? old : [...old, { ply: ply + 1 + old.length * 2, move }]
    )
  }

  return {
    onMove: planning
      ? queue.length < limit
        ? enqueue
        : null
      : active && me === turn && !queue.length
        ? submit
        : null,
    plan: planning ? { side: me, queue, limit, highlights: prefs.highlights } : null,
    autoQueen: prefs.queen,
    cancel,
  }
}

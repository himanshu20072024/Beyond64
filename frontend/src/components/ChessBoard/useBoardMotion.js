import { useLayoutEffect, useRef, useState } from "react"
import { animationSpeed, speeds, transition } from "./motion"

export default function useBoardMotion(frame) {
  const previous = useRef(null)
  const dropped = useRef(null)
  const [effects, setEffects] = useState({})
  const [duration] = useState(() => speeds[animationSpeed()])

  useLayoutEffect(() => {
    const old = previous.current
    previous.current = frame
    if (!old || (old.fen === frame.fen && old.flipped === frame.flipped)) return
    const enabled = duration && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    setEffects(enabled ? transition(old, frame, dropped.current) : {})
    dropped.current = null
  })

  // Only the temporary paint layers need cleanup. Never wait to accept more moves.
  useLayoutEffect(() => {
    if (!Object.keys(effects).length) return
    const timer = setTimeout(() => setEffects({}), duration + 40)
    return () => clearTimeout(timer)
  }, [effects, duration])

  return { effects, dropped, duration }
}

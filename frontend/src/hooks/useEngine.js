import { useEffect, useMemo, useRef, useState } from "react"
import { parseScore, terminalScore } from "../utils/evaluation"
import { position } from "../utils/replay"

// One UCI session per active board. Stockfish's bestmove ends the current
// search even after stop. Drain it before sending the latest requested FEN.
function session(update, hintsOnly) {
  const worker = new Worker("/engine/stockfish-19-lite-single.js")
  const cache = new Map()
  let ready = false,
    active,
    next

  function pump() {
    if (!ready || active || !next) return
    active = next
    next = null
    worker.postMessage("position fen " + active.fen)
    worker.postMessage("go depth " + active.depth)
  }

  function close() {
    worker.onmessage = worker.onerror = null
    worker.terminate()
  }

  worker.onerror = () => {
    close()
    update({ error: "Engine unavailable. Reload the page to retry." })
  }
  worker.onmessage = ({ data }) => {
    if (data === "uciok") worker.postMessage("isready")
    else if (data === "readyok") {
      ready = true
      pump()
    } else if (active && data.startsWith("bestmove")) {
      if (!active.stopping) {
        const best = data.match(/^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)/)?.[1]
        const result = { ...active, best, done: true }
        cache.set(active.key, result)
        if (cache.size > 64) cache.delete(cache.keys().next().value)
        update(result)
      }
      active = null
      pump()
    } else if (!hintsOnly && active && !active.stopping && data.startsWith("info ")) {
      const score = parseScore(data, active.fen.split(" ")[1])
      if (score) {
        active = { ...active, score }
        update(active)
      }
    }
  }
  worker.postMessage("uci")
  return {
    close,
    search(fen, depth) {
      const key = depth + " " + fen
      if (active && !active.stopping) {
        if (active.key === key) return
        active = { ...active, stopping: true }
        worker.postMessage("stop")
      }
      const cached = cache.get(key)
      next = fen && !cached ? { fen, depth, key } : null
      if (cached) update(cached)
      pump()
    },
  }
}

export default function useEngine(line, index, { enabled, hintsOnly = false, result }) {
  const [depth, setDepth] = useState(12)
  const [evaluation, update] = useState({})
  const worker = useRef(null)
  const end = useMemo(
    () => (hintsOnly ? null : terminalScore(line, index, result)),
    [line, index, result, hintsOnly]
  )
  const fen = end ? null : position(line, index)
  useEffect(() => {
    return () => {
      worker.current?.close()
      worker.current = null
    }
  }, [enabled, hintsOnly])
  useEffect(() => {
    if (!enabled) return
    try {
      if (fen) worker.current ??= session(update, hintsOnly)
      worker.current?.search(fen, depth)
    } catch {
      update({ error: "Stockfish cannot start in this browser." })
    }
  }, [enabled, hintsOnly, fen, depth])
  const current = evaluation.fen === fen && evaluation.depth === depth
  return {
    depth,
    setDepth,
    ...(!end && enabled && (current || evaluation.error) ? evaluation : {}),
    ...(end ? { score: end, done: true } : {}),
  }
}

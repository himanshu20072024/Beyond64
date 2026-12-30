import { useEffect, useState } from "react"

export default function useEngine(fen, depth) {
  const [evaluation, set] = useState({})
  useEffect(() => {
    if (!fen) return
    // Cancel obsolete work before requesting another position. No stale bestmove can leak through.
    const worker = new Worker("/engine/stockfish-19-lite-single.js")
    const sign = fen.split(" ")[1] === "w" ? 1 : -1
    let result = { fen, depth }
    worker.onerror = () => {
      worker.terminate()
      set({ ...result, error: "Engine unavailable. Reload the page to retry." })
    }
    worker.onmessage = ({ data }) => {
      if (data === "uciok") worker.postMessage("isready")
      if (data === "readyok") {
        worker.postMessage("position fen " + fen)
        worker.postMessage("go depth " + depth)
      }
      const score = data.match(/score (cp|mate) (-?\d+)/)
      if (score) {
        const value = sign * Number(score[2])
        const mate = score[1] === "mate"
        result = {
          fen,
          depth,
          score: mate ? Math.sign(value) * 20 : value / 100,
          label: mate ? "Mate " + value : (value > 0 ? "+" : "") + (value / 100).toFixed(2),
        }
        set(result)
      }
      if (data.startsWith("bestmove")) {
        worker.terminate()
        const best = data.match(/^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)/)?.[1]
        set({ ...result, best, done: true })
      }
    }
    worker.postMessage("uci")
    return () => worker.terminate()
  }, [fen, depth])
  return evaluation.fen === fen && evaluation.depth === depth ? evaluation : {}
}

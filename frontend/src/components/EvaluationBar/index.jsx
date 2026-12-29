import { useEffect, useState } from "react"
import useEngine from "../../hooks/useEngine"

export default function EvaluationBar({ fen, suggest }) {
  const [depth, setDepth] = useState(12)
  const { score, label, best, error, done } = useEngine(fen, depth)
  const percent = 50 + 48 * Math.tanh((score || 0) / 5)
  useEffect(() => {
    suggest(best || null)
  }, [best, suggest, fen])
  if (!fen) return null
  if (error) return <p role="alert">{error}</p>
  return (
    <section className="grid gap-3">
      <div className="row justify-between">
        <b>Stockfish 19</b>
        <label className="row whitespace-nowrap">
          Depth
          <select
            style={{ width: "auto", paddingBlock: 6 }}
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
          >
            {[8, 10, 12, 14, 16, 18].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="row">
        <div
          role="meter"
          aria-label="White evaluation"
          aria-valuenow={Math.round(percent)}
          className="h-3 grow overflow-hidden rounded bg-black"
        >
          <div className="h-full bg-amber-50 transition-all" style={{ width: percent + "%" }} />
        </div>
        <b>{label ?? (done ? "Game over" : "…")}</b>
      </div>
      <button disabled={!best} onClick={() => suggest((old) => (old ? null : best))}>
        {best ? "Best move · " + best : done ? "No legal moves" : "Evaluating…"}
      </button>
      <small>
        <a href="/stockfish.txt" target="_blank" rel="noreferrer">
          Engine notice
        </a>{" "}
        · <a href="/engine/Copying.txt">GPLv3</a> ·{" "}
        <a href="https://github.com/nmrugg/stockfish.js/tree/v19.0.2">Source</a>
      </small>
    </section>
  )
}

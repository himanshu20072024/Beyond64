import { useEffect } from "react"

export default function EnginePanel({ engine, suggest }) {
  const { depth, setDepth, score, best, error, done } = engine
  useEffect(() => {
    suggest(best || null)
  }, [best, suggest])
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
      <button disabled={!best} onClick={() => suggest((old) => (old ? null : best))}>
        {best
          ? "Best move · " + best
          : done
            ? score?.draw || (score?.mate === 0 ? "Checkmate" : "No legal moves")
            : "Evaluating…"}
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

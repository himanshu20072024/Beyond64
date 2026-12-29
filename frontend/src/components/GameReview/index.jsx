import { useEffect, useMemo, useRef, useState } from "react"
import { ChartSpline, CircleStop } from "lucide-react"
import { startReview, summarize } from "../../utils/review"
import "./review.css"

function Graph({ scores, index, go, reviewDepth }) {
  const last = scores.length - 1
  const x = (i) => (i / last) * 1000
  const y = (cp) => 90 - 86 * Math.tanh(cp / 420)
  const path = scores.map(({ cp }, i) => x(i) + "," + y(cp)).join(" ")
  const value = scores[index].cp
  return (
    <div className="eval-graph">
      <div className="row justify-between">
        <small>White advantage · Review depth {reviewDepth}</small>
        <b>
          {value > 0 ? "+" : ""}
          {(value / 100).toFixed(2)}
        </b>
      </div>
      <div className="chart">
        <svg aria-hidden="true" viewBox="0 0 1000 180" preserveAspectRatio="none">
          <polygon points={"0,180 " + path + " 1000,180"} fill="#edeada" opacity=".85" />
          <path d="M0 90H1000" stroke="#637476" strokeWidth="2" strokeDasharray="9 7" />
          <polyline fill="none" stroke="#10a67b" strokeWidth="4" points={path} />
          <path d={`M${x(index)} 0V180`} stroke="#ef994e" strokeWidth="6" />
        </svg>
        <input
          type="range"
          min="0"
          max={last}
          value={index}
          aria-label="Evaluation graph"
          aria-valuetext={`Ply ${index}, ${value} centipawns`}
          onChange={(e) => go(Number(e.target.value))}
        />
      </div>
      <small>Black advantage · Select a point to replay</small>
    </div>
  )
}

export default function GameReview({
  line,
  index,
  go,
  review,
  onComplete,
  running,
  setRunning,
  busy,
}) {
  const [depth, setDepth] = useState(review?.depth || 8)
  const [count, setCount] = useState(0)
  const [error, setError] = useState("")
  const stop = useRef(null)
  const stats = useMemo(() => review && summarize(line, review.scores), [line, review])
  const current = stats?.moves[index - 1]
  useEffect(() => () => stop.current?.(), [])
  function run() {
    setError("")
    setCount(0)
    setRunning(true)
    stop.current = startReview(line, depth, {
      progress: setCount,
      complete: (data) => {
        setRunning(false)
        onComplete(data)
      },
      fail: (text) => {
        setRunning(false)
        setError(text)
      },
    })
  }
  function cancel() {
    stop.current?.()
    setRunning(false)
  }
  return (
    <section className="review stack">
      <div className="row justify-between flex-wrap">
        <h3>Game review</h3>
        {running ? (
          <button className="small" onClick={cancel}>
            <CircleStop />
            Cancel review
          </button>
        ) : (
          <div className="row">
            <select
              aria-label="Review depth"
              value={depth}
              onChange={(e) => setDepth(Number(e.target.value))}
            >
              {[8, 10, 12].map((n) => (
                <option key={n} value={n}>
                  Depth {n}
                </option>
              ))}
            </select>
            <button className="primary small" disabled={busy} onClick={run}>
              <ChartSpline />
              {review ? "Reanalyze" : "Run review"}
            </button>
          </div>
        )}
      </div>
      {running && (
        <div>
          <p>
            Reviewing {count} of {line.moves.length + 1} positions
          </p>
          <progress value={count} max={line.moves.length + 1} />
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {stats && (
        <>
          <div className="review-scores">
            {["w", "b"].map((side) => (
              <div key={side}>
                <small>{side === "w" ? "White" : "Black"} accuracy</small>
                <h2>{stats[side] ? stats[side].accuracy + "%" : "—"}</h2>
                <small>{stats[side]?.loss || "—"} avg. cp loss</small>
              </div>
            ))}
          </div>
          <Graph reviewDepth={review.depth} scores={review.scores} index={index} go={go} />
          {current && (
            <div className="review-current" data-label={current.label}>
              <b>
                {current.san} · {current.label}
              </b>{" "}
              · {current.loss} cp lost
              {current.best && <p>Suggested before this move · {current.best}</p>}
            </div>
          )}
          <div className="issues">
            {stats.moves.map(
              (move, i) =>
                ["Mistake", "Blunder"].includes(move.label) && (
                  <button
                    key={i}
                    className="small"
                    data-label={move.label}
                    onClick={() => go(i + 1)}
                  >
                    {i + 1} · {move.san} · {move.label} (−{move.loss} cp)
                  </button>
                )
            )}
            {!stats.moves.some((m) => m.loss >= 100) && (
              <p>No mistakes or blunders at this depth.</p>
            )}
          </div>
          <details>
            <summary>How these estimates work · Depth {review.depth}</summary>
            <p>
              Beyond64 estimates accuracy from the average of 100 × exp(−loss / 150) per move. Loss
              is the drop in evaluation from the mover’s perspective, with improvements counted as
              zero loss. Scores are bounded at ±1,000 centipawns. At 50, 100 and 200 cp lost, moves
              are marked as inaccuracies, mistakes and blunders. Results vary by depth.
            </p>
          </details>
        </>
      )}
    </section>
  )
}

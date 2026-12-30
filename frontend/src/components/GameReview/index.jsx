import { useEffect, useRef, useState } from "react"
import { ChartSpline, CircleStop } from "lucide-react"
import { startReview, grades, display } from "../../utils/review"
import { Chess } from "chess.js"
import { position } from "../../utils/replay"
import "./review.css"

function Graph({ scores, index, go, reviewDepth }) {
  const last = scores.length - 1
  const x = (i) => (i / last) * 1000
  const y = (cp) => 90 - 86 * Math.tanh(cp / 420)
  const path = scores.map(({ cp }, i) => x(i) + "," + y(cp)).join(" ")
  return (
    <div className="eval-graph">
      <div className="row justify-between">
        <small>White advantage · Review depth {reviewDepth}</small>
        <b>{display(scores[index])}</b>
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
          aria-valuetext={`Ply ${index}, ${display(scores[index])}`}
          onChange={(e) => go(Number(e.target.value))}
        />
      </div>
      <small>Black advantage · Select a point to replay</small>
    </div>
  )
}

function Explanation({ current, before, after, fen }) {
  const reasons = {
    Brilliant:
      "The best reply takes material, but the sacrifice preserves your chances. Other moves score substantially worse.",
    Great:
      "The next engine choice gives up at least 12 percentage points of estimated winning chances.",
    Book: "This move follows a recognized opening sequence.",
    Best:
      after.mate === 0
        ? "Checkmate. There is no legal escape."
        : "Stockfish’s first choice at this depth.",
    Excellent: "Within 15 centipawns of the previous evaluation.",
    Good: "Only a small change in practical winning chances.",
    Inaccuracy: "A more precise continuation was available.",
    Mistake: "The alternative below keeps a stronger position.",
    Miss: before.mate
      ? "A forced mate was available before this move."
      : "This misses a narrow opportunity to keep a winning edge.",
    Blunder: "This move gives up a substantial part of the position’s value.",
  }
  return (
    <div className="review-note" style={{ borderColor: current.color }}>
      <b style={{ color: current.color }}>
        {current.san} · {current.label} {current.icon}
      </b>
      <p>
        White evaluation {display(before)} → {display(after)} · {current.loss} cp lost
      </p>
      <p>
        {reasons[current.label]} {current.side === "w" ? "White" : "Black"} chances{" "}
        {current.swing > 0 ? "+" : ""}
        {current.swing.toFixed(1)} pp.
      </p>
      {before.best && <strong>Best before move · {before.best}</strong>}
      {after.lines && after.best && current.loss >= 50 && (
        <small>Watch for the reply {new Chess(current.after).move(after.best).san}.</small>
      )}
      {before.lines?.map(({ pv, ...score }, i) => {
        const chess = new Chess(fen)
        return (
          <p key={i}>
            {display(score)} · {pv.map((move) => chess.move(move).san).join(" ")}
          </p>
        )
      })}
    </div>
  )
}

export default function GameReview({
  stats,
  names,
  auto,
  line,
  index,
  go,
  review,
  onComplete,
  running,
  setRunning,
  setPartial,
  busy,
}) {
  const [depth, setDepth] = useState(review?.depth || 8)
  const [count, setCount] = useState(0)
  const [error, setError] = useState("")
  const stop = useRef(null)
  const [multi, setMulti] = useState(review?.multi || 2)
  const current = stats?.moves[index - 1]
  useEffect(() => {
    if (auto && !review) run()
    return () => stop.current?.()
  }, [line])
  function run() {
    setError("")
    setCount(0)
    setPartial([])
    setRunning(true)
    stop.current = startReview(
      line,
      depth,
      {
        progress: (n, score) => {
          setCount(n)
          setPartial((previous) => [...previous, score])
        },
        complete: (data) => {
          setRunning(false)
          onComplete(data)
        },
        fail: (text) => {
          setRunning(false)
          setError(text)
        },
      },
      multi
    )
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
            <select
              aria-label="MultiPV"
              value={multi}
              onChange={(e) => setMulti(Number(e.target.value))}
            >
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n} PV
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
          {current && (
            <Explanation
              current={current}
              before={review.scores[index - 1]}
              after={review.scores[index]}
              fen={position(line, index - 1)}
            />
          )}
          <Graph reviewDepth={review.depth} scores={review.scores} index={index} go={go} />
          <div className="issues" aria-label="Important moments">
            {stats.moves.map(
              (move, i) =>
                ["Brilliant", "Great", "Miss", "Mistake", "Blunder"].includes(move.label) && (
                  <button
                    key={i}
                    className="small"
                    aria-label={move.san + " · " + move.label}
                    style={{ color: move.color }}
                    onClick={() => go(i + 1)}
                  >
                    {i + 1} · {move.san} {move.icon} {move.label}
                  </button>
                )
            )}
          </div>
          <div className="review-scores">
            {["w", "b"].map((side, i) => (
              <div key={side}>
                <div className="review-person">
                  <span className={"avatar-" + side}>
                    {names[i]?.[0]?.toUpperCase() || (i ? "B" : "W")}
                  </span>
                  {names[i]}
                </div>
                <small>{i ? "Black" : "White"} accuracy</small>
                <h2>{stats[side] ? stats[side].accuracy + "%" : "—"}</h2>
                <small>{stats[side]?.loss || "—"} avg. cp loss</small>
              </div>
            ))}
          </div>
          <details open={!index}>
            <summary>Move breakdown</summary>
            {Object.entries(grades).map(([label, [icon, color]]) => (
              <div className="grade-row" key={label} style={{ color }}>
                <b>{stats.moves.filter((m) => m.side === "w" && m.label === label).length}</b>
                <span>
                  {icon} {label}
                </span>
                <b>{stats.moves.filter((m) => m.side === "b" && m.label === label).length}</b>
              </div>
            ))}
          </details>
          <button
            className="primary"
            onClick={() => {
              go(1)
              document.querySelector(".analysis-board")?.scrollIntoView({ block: "start" })
            }}
          >
            Start Review
          </button>
          <details>
            <summary>How these estimates work · Depth {review.depth}</summary>
            <p>
              Beyond64 estimates accuracy from the average of 100 × exp(−loss / 150) per move. Loss
              is the drop in evaluation from the mover’s perspective, with improvements counted as
              zero loss. Scores are bounded at ±1,000 centipawns. Estimated winning chances use 1 /
              (1 + exp(−cp / 260)). Changes are in percentage points. Labels consider opening lines,
              the best alternatives, mate and material. Results vary by depth and MultiPV.
            </p>
          </details>
        </>
      )}
    </section>
  )
}

import { scoreLabel, whiteShare } from "../../utils/evaluation"
import "./evaluation.css"

export default function EvaluationBar({ score, flipped, error }) {
  const white = whiteShare(score)
  const blackAhead = white < 50
  const top = flipped ? !blackAhead : blackAhead
  const label = error ? "—" : scoreLabel(score)
  const description =
    error ||
    (!score
      ? "Evaluating"
      : score.mate === 0
        ? "Checkmate · " + (blackAhead ? "Black" : "White") + " wins"
        : score.draw
          ? score.draw + " · 0.0"
          : label)
  return (
    <div
      role="meter"
      aria-label="White evaluation"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(white)}
      aria-valuetext={description}
      aria-busy={!score && !error}
      title={description}
      className="evaluation-meter"
      data-flipped={!!flipped}
    >
      <div className="evaluation-white" style={{ transform: "scaleY(" + white / 100 + ")" }} />
      <b className={blackAhead ? "black-ahead" : undefined} data-top={top}>
        {label}
      </b>
    </div>
  )
}

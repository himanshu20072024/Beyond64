import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ListOrdered } from "lucide-react"
import { captureText, sideName } from "../../utils/material"
import useMoveNavigation from "../../hooks/useMoveNavigation"
import MoveHistory from "./index"
import "./live.css"

export default function LiveHistory({ moves, index, go, browsing, arrivals, finished }) {
  const total = moves.length
  const current = moves[index - 1]
  useMoveNavigation(index, total, go)
  const actions = [
    ["First position", 0, ChevronsLeft],
    ["Previous move", index - 1, ChevronLeft],
    ["Next move", index + 1, ChevronRight],
    ["Latest move", total, ChevronsRight],
  ]
  return (
    <section className="live-history" aria-label="Move history">
      <div className="history-heading">
        <h3>
          <ListOrdered />
          <span aria-live="polite">
            {arrivals > 0 ? (
              <b>
                {arrivals} new {arrivals === 1 ? "move" : "moves"}
              </b>
            ) : (
              "Move history"
            )}
          </span>
        </h3>
        {browsing ? (
          <button className="primary small" onClick={() => go(total)}>
            {finished ? "Final position" : "Return to Live"}
          </button>
        ) : (
          <span className="live-indicator">{finished ? "Final" : "Live"}</span>
        )}
      </div>
      <div className="move-columns">
        <span>#</span>
        <span>White</span>
        <span>Black</span>
      </div>
      <MoveHistory moves={moves} index={index} go={go} />
      <div className="history-controls">
        {actions.map(([name, target, Icon], i) => (
          <button
            key={name}
            title={name}
            aria-label={name}
            disabled={i < 2 ? index === 0 : index === total}
            onClick={() => go(target)}
          >
            <Icon />
          </button>
        ))}
        <span>
          {index} / {total}
        </span>
      </div>
      <div className="move-detail" aria-live="polite">
        {captureText(current) ||
          (current ? sideName(current.side) + " played " + current.san : "Starting position")}
      </div>
    </section>
  )
}

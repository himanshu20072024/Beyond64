import { Chess } from "chess.js"
import { useEffect, useMemo, useRef, useState } from "react"
import { project } from "../../utils/premove"
import Piece from "../../assets/Piece"
import { Modal } from "../Common"
import useBoardMotion from "./useBoardMotion"
import { offset } from "./motion"
import "./board.css"

const names = { p: "pawn", n: "knight", b: "bishop", r: "rook", k: "king", q: "queen" }
const files = "abcdefgh"

export default function ChessBoard({
  fen,
  flipped,
  last,
  grade,
  onMove,
  arrow,
  plan,
  onCancel,
  autoQueen = false,
}) {
  const chess = useMemo(() => new Chess(fen), [fen])
  const side = plan?.side ?? chess.turn()
  const queue = plan?.queue
  const projection = useMemo(() => queue && project(chess, side, queue), [chess, side, queue])
  const pieceAt = (square) => (projection ? projection.pieces.get(square) : chess.get(square))
  const targets = (square) =>
    projection ? projection.targets(square) : chess.moves({ square, verbose: true })
  const [selection, select] = useState(null)
  const [focus, setFocus] = useState("e2")
  const [promotion, promote] = useState(null)
  const drag = useRef(null)
  useEffect(() => {
    if (!onMove || projection !== drag.current?.projection || drag.current?.fen !== fen) {
      drag.current?.icon?.removeAttribute("style")
      if (!drag.current?.suppress) drag.current = null
    }
    if (!onMove) {
      select(null)
      promote(null)
    }
  }, [!!onMove, projection, fen])
  const selected =
    onMove && selection?.fen === fen && selection.projection === projection
      ? selection.square
      : null
  const moves = selected ? targets(selected) : []
  const squares = chess.board().flat()
  if (flipped) squares.reverse()
  const { effects, dropped, duration } = useBoardMotion({ fen, flipped, last, squares })
  const indexOf = (sq) => {
    const i = files.indexOf(sq[0]) + (8 - Number(sq[1])) * 8
    return flipped ? 63 - i : i
  }
  function navigate(event, i) {
    const { key, currentTarget } = event
    if (key === "Escape") select(null)
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[key]
    if (!delta) return
    event.preventDefault()
    if ((i % 8 === 0 && delta === -1) || (i % 8 === 7 && delta === 1)) return
    currentTarget.parentElement.querySelectorAll("[data-square]")[i + delta]?.focus()
  }
  function choose(square) {
    if (!onMove) return
    const piece = pieceAt(square)
    if (piece?.color === side && !moves.some((m) => m.to === square)) {
      select(selected === square ? null : { square, fen, projection })
      return
    }
    if (selected) complete(selected, square)
  }
  async function submit(move, icon) {
    // Queueing never moves a real piece or suppresses its eventual animation.
    if (projection) return onMove(move)
    // A drag already travelled with the pointer. Hold the drop while awaiting
    // the authoritative position, then animate only secondary effects.
    if (icon) {
      dropped.current = { ...move, fen }
      icon.style.transform = offset(move.to, move.from, flipped)
      icon.style.zIndex = 4
    }
    try {
      const accepted = await onMove(move)
      if (accepted === false) dropped.current = null
    } finally {
      icon?.removeAttribute("style")
    }
  }
  function complete(from, to, icon) {
    select(null)
    const move = targets(from).find((m) => m.to === to)
    if (!move || !onMove) return
    if (move.promotion && autoQueen) submit({ from, to, promotion: "q" }, icon)
    else if (move.promotion) promote({ from, to, fen, icon, projection })
    else submit({ from, to }, icon)
  }
  function down(event, square) {
    if (!onMove || event.button !== 0 || pieceAt(square)?.color !== side) return
    const icon = event.currentTarget.querySelector(".planned-piece > svg, :scope > svg")
    drag.current = { square, x: event.clientX, y: event.clientY, fen, projection, icon }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function motion(event) {
    const origin = drag.current
    if (!onMove || !origin || origin.fen !== fen || origin.projection !== projection) return
    const dx = event.clientX - origin.x,
      dy = event.clientY - origin.y
    if (Math.hypot(dx, dy) < 5 && !origin.active) return
    if (!origin.active) select({ square: origin.square, fen, projection })
    origin.active = true
    const { icon } = origin
    if (!icon) return
    icon.style.transform = `translate(${dx}px, ${dy}px) scale(1.08)`
    icon.style.zIndex = 4
  }
  function up(event, cancel = false) {
    const origin = drag.current
    drag.current = null
    if (!origin?.active) return
    const { icon } = origin
    icon?.removeAttribute("style")
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-square]")
    if (!cancel && origin.fen === fen && origin.projection === projection && target)
      complete(origin.square, target.dataset.square, icon)
    else select(null)
    // Browsers dispatch click after a captured pointer is released.
    drag.current = { suppress: true }
    setTimeout(() => {
      if (drag.current?.suppress) drag.current = null
    }, 0)
  }
  const point = (sq) => ({ x: (indexOf(sq) % 8) + 0.5, y: Math.floor(indexOf(sq) / 8) + 0.5 })
  const a = arrow && point(arrow.slice(0, 2)),
    b = arrow && point(arrow.slice(2, 4))
  // An occupied target needs the arrowhead closer to the edge of its square.
  const occupiedTarget = arrow && chess.get(arrow.slice(2, 4))
  return (
    <div
      className={grade ? "board graded" : "board"}
      aria-label="Chessboard"
      onContextMenu={
        plan
          ? (event) => {
              event.preventDefault()
              select(null)
              promote(null)
              onCancel()
            }
          : undefined
      }
      style={{ "--grade-color": grade?.color, "--piece-time": duration + "ms" }}
    >
      {squares.map((piece, i) => {
        const index = flipped ? 63 - i : i
        const square = files[index % 8] + (8 - Math.floor(index / 8))
        const planned = projection?.pieces.get(square)
        const preview = planned && planned.square !== square
        const order = plan?.highlights ? queue.findIndex(({ move }) => move.to === square) : -1
        const marked =
          order >= 0 || (plan?.highlights && queue.some(({ move }) => move.from === square))
        const effect = effects[square]
        const check = piece?.type === "k" && piece.color === chess.turn() && chess.isCheck()
        const hint = moves.some((m) => m.to === square)
        const title = piece
          ? (piece.color === "w" ? "White " : "Black ") + names[piece.type]
          : "empty"
        return (
          <button
            type="button"
            key={square}
            data-square={square}
            style={effect?.travel ? { "--travel": effect.travel } : undefined}
            aria-label={square + " " + title}
            tabIndex={focus === square ? 0 : -1}
            onFocus={() => setFocus(square)}
            onKeyDown={(event) => navigate(event, i)}
            aria-pressed={selected === square}
            className={[
              "square",
              ((i % 8) + Math.floor(i / 8)) % 2 ? "dark" : "light",
              [last?.from, last?.to].includes(square) && "last",
              hint && (piece ? "capture" : "hint"),
              check && "check",
              marked && "premove",
              effect?.travel && !effect.promote && "travelling",
              effect?.promote && "promoting",
              effect?.appear && "appearing",
            ]
              .filter(Boolean)
              .join(" ")}
            onPointerDown={(e) => down(e, square)}
            onPointerMove={motion}
            onPointerUp={(e) => up(e)}
            onPointerCancel={(e) => up(e, true)}
            onClick={(event) => {
              if (event.detail) event.currentTarget.blur()
              if (!drag.current?.suppress) choose(square)
            }}
          >
            {grade && last?.to === square && (
              <span className="grade-marker" title={grade.label}>
                {grade.icon}
              </span>
            )}
            {i % 8 === 0 && <small className="rank">{square[1]}</small>}
            {i >= 56 && <small className="file">{square[0]}</small>}
            {order >= 0 && (
              <span aria-hidden="true" className="premove-number">
                {order + 1}
              </span>
            )}
            {preview && (
              <span
                aria-hidden="true"
                className="planned-piece"
                data-preview={!!plan?.highlights && !piece}
              >
                <Piece {...planned} />
              </span>
            )}
            {piece && <Piece key={fen + flipped} {...piece} />}
            {effect?.ghost && (
              <span key={"ghost" + fen} className="piece-ghost" aria-hidden="true">
                <Piece {...effect.ghost} />
              </span>
            )}
            {effect?.promote && (
              <span key={"pawn" + fen} className="moving-pawn" aria-hidden="true">
                <Piece type="p" color={effect.promote} />
              </span>
            )}
          </button>
        )
      })}
      {arrow && (
        <svg className="arrow" viewBox="0 0 8 8">
          <g
            transform={`translate(${b.x} ${b.y}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI})`}
          >
            <path
              d={`M-${Math.hypot(b.x - a.x, b.y - a.y)} 0H-.49`}
              stroke="currentColor"
              strokeWidth=".15"
            />
            <path
              d={occupiedTarget ? "M-.2 0L-.55 -.29V.29Z" : "M.08 0L-.49 -.32V.32Z"}
              fill="currentColor"
            />
          </g>
        </svg>
      )}
      {promotion?.fen === fen && promotion.projection === projection && onMove && (
        <Modal title="Promote pawn" close={() => promote(null)}>
          <div className="pair">
            {["q", "r", "b", "n"].map((type) => (
              <button
                key={type}
                onClick={() => {
                  submit(
                    { from: promotion.from, to: promotion.to, promotion: type },
                    promotion.icon
                  )
                  promote(null)
                }}
              >
                {names[type]}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}

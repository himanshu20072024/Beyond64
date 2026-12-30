import { Chess } from "chess.js"
import { useMemo, useRef, useState } from "react"
import Piece from "../../assets/Piece"
import { Modal } from "../Common"
import "./board.css"

const names = { p: "pawn", n: "knight", b: "bishop", r: "rook", k: "king", q: "queen" }
const files = "abcdefgh"

export default function ChessBoard({ fen, flipped, last, onMove, arrow }) {
  const chess = useMemo(() => new Chess(fen), [fen])
  const [selection, select] = useState(null)
  const [focus, setFocus] = useState("e2")
  const [promotion, promote] = useState(null)
  const drag = useRef(null)
  const selected = selection?.fen === fen ? selection.square : null
  const moves = selected ? chess.moves({ square: selected, verbose: true }) : []
  const squares = chess.board().flat()
  if (flipped) squares.reverse()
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
    const piece = chess.get(square)
    if (piece?.color === chess.turn()) {
      select(selected === square ? null : { square, fen })
      return
    }
    if (selected) complete(selected, square)
  }
  function complete(from, to) {
    select(null)
    const move = chess.moves({ square: from, verbose: true }).find((m) => m.to === to)
    if (!move || !onMove) return
    if (move.promotion) promote({ from, to, fen })
    else onMove({ from, to })
  }
  function down(event, square, piece) {
    if (!onMove || event.button !== 0 || piece?.color !== chess.turn()) return
    drag.current = { square, x: event.clientX, y: event.clientY, fen }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function motion(event) {
    const origin = drag.current
    if (!origin || origin.fen !== fen) return
    const dx = event.clientX - origin.x,
      dy = event.clientY - origin.y
    if (Math.hypot(dx, dy) < 5 && !origin.active) return
    if (!origin.active) select({ square: origin.square, fen })
    origin.active = true
    const icon = event.currentTarget.querySelector("svg")
    icon.style.transform = `translate(${dx}px, ${dy}px) scale(1.08)`
    icon.style.zIndex = 4
  }
  function up(event, cancel = false) {
    const origin = drag.current
    drag.current = null
    if (!origin?.active) return
    event.currentTarget.querySelector("svg")?.removeAttribute("style")
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-square]")
    if (!cancel && origin.fen === fen && target) complete(origin.square, target.dataset.square)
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
  return (
    <div className="board" aria-label="Chessboard">
      {squares.map((piece, i) => {
        const index = flipped ? 63 - i : i
        const square = files[index % 8] + (8 - Math.floor(index / 8))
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
            style={
              last?.color && [last.from, last.to].includes(square)
                ? {
                    background: "color-mix(in srgb," + last.color + " 55%,var(--tile))",
                  }
                : undefined
            }
            aria-label={square + " " + title}
            tabIndex={focus === square ? 0 : -1}
            onFocus={() => setFocus(square)}
            onKeyDown={(event) => navigate(event, i)}
            aria-pressed={selected === square}
            className={[
              "square",
              ((i % 8) + Math.floor(i / 8)) % 2 ? "dark" : "light",
              [last?.from, last?.to].includes(square) && "last",
              selected === square && "selected",
              hint && (piece ? "capture" : "hint"),
              check && "check",
            ]
              .filter(Boolean)
              .join(" ")}
            onPointerDown={(e) => down(e, square, piece)}
            onPointerMove={motion}
            onPointerUp={(e) => up(e)}
            onPointerCancel={(e) => up(e, true)}
            onClick={() => {
              if (!drag.current?.suppress) choose(square)
            }}
          >
            {last?.icon && last.to === square && (
              <span className="grade-marker" style={{ background: last.color }} title={last.label}>
                {last.icon}
              </span>
            )}
            {i % 8 === 0 && <small className="rank">{square[1]}</small>}
            {i >= 56 && <small className="file">{square[0]}</small>}
            {piece && <Piece {...piece} />}
          </button>
        )
      })}
      {arrow && (
        <svg className="arrow" viewBox="0 0 8 8">
          <g
            transform={`translate(${b.x} ${b.y}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI})`}
          >
            <path
              d={`M-${Math.hypot(b.x - a.x, b.y - a.y)} 0H-.32`}
              stroke="currentColor"
              strokeWidth=".15"
            />
            <path d="M.15 0L-.38 -.32V.32Z" fill="currentColor" />
          </g>
        </svg>
      )}
      {promotion?.fen === fen && onMove && (
        <Modal title="Promote pawn" close={() => promote(null)}>
          <div className="pair">
            {["q", "r", "b", "n"].map((type) => (
              <button
                key={type}
                onClick={() => {
                  onMove({ from: promotion.from, to: promotion.to, promotion: type })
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

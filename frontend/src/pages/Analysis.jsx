import { useEffect, useState } from "react"
import { useSelector } from "react-redux"
import EvaluationBar from "../components/EvaluationBar"
import { Link, useLocation, useParams } from "react-router-dom"
import { Chess } from "chess.js"
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUpDown,
  Download,
} from "lucide-react"
import ChessBoard from "../components/ChessBoard"
import MoveHistory from "../components/MoveHistory"
import { toast } from "../components/Common"
import { fromPGN, position, sequence, extend } from "../utils/replay"
import { download } from "./History"
import useApi from "../hooks/useApi"

export default function Analysis() {
  const room = useSelector((state) => state.room)
  const ready = useSelector((state) => state.ready)
  const { id } = useParams()
  const { state } = useLocation()
  if (!ready) return <p>Checking game status…</p>
  if (room?.game && !room.game.result && room.mode === "standard") {
    return (
      <section className="panel stack">
        <h2>Analysis paused</h2>
        <p>Stockfish is disabled until your standard game ends.</p>
        <Link className="primary" to="/rooms">
          Return to game
        </Link>
      </section>
    )
  }
  return <Workspace key={id || "board"} id={id} pgn={state?.pgn} />
}

function Workspace({ id, pgn }) {
  const [arrow, suggest] = useState(null)
  const [input, write] = useState("")
  const { data, error } = useApi(id ? "/games/" + id : null)
  const [line, setLine] = useState(() => sequence(new Chess()))
  const [index, go] = useState(0)
  const [flipped, flip] = useState(false)
  useEffect(() => {
    if (data || pgn) {
      setLine(fromPGN(data?.pgn || pgn))
      go(0)
    }
  }, [data, pgn])
  if (id && !data) return <p>{error || "Loading game…"}</p>
  const fen = position(line, index)
  function change(next) {
    setLine(next)
    go(next.moves.length)
  }
  function load() {
    const text = input.trim()
    try {
      if (!text || text.length > 100000) throw Error()
      change(/^[rnbqkpRNBQKP1-8]+\//.test(text) ? sequence(new Chess(text)) : fromPGN(text))
      write("")
    } catch {
      toast("Enter a valid FEN or PGN.")
    }
  }
  return (
    <div className="match">
      <ChessBoard
        arrow={arrow}
        onMove={(move) => change(extend(line, index, move))}
        fen={fen}
        flipped={flipped}
        last={line.moves[index - 1]}
      />
      <section className="panel stack">
        <h2>{data ? data.players.w.username + " vs " + data.players.b.username : "Analysis"}</h2>
        {data && (
          <p>
            {data.score} · {data.reason}
          </p>
        )}
        <div className="row justify-between">
          <button className="icon" title="Start" disabled={!index} onClick={() => go(0)}>
            <ChevronsLeft />
          </button>
          <button className="icon" title="Previous" disabled={!index} onClick={() => go(index - 1)}>
            <ChevronLeft />
          </button>
          <span>
            {index} / {line.moves.length}
          </span>
          <button
            className="icon"
            title="Next"
            disabled={index >= line.moves.length}
            onClick={() => go(index + 1)}
          >
            <ChevronRight />
          </button>
          <button
            className="icon"
            title="End"
            disabled={index >= line.moves.length}
            onClick={() => go(line.moves.length)}
          >
            <ChevronsRight />
          </button>
          <button className="icon" title="Flip board" onClick={() => flip(!flipped)}>
            <ArrowUpDown />
          </button>
        </div>
        <EvaluationBar fen={fen} suggest={suggest} />
        <MoveHistory moves={line.moves} index={index} go={go} />
        <label>
          FEN or PGN
          <textarea
            value={input}
            onChange={(e) => write(e.target.value)}
            rows={2}
            maxLength={100000}
          />
        </label>
        <div className="pair">
          <button onClick={load} disabled={!input.trim()}>
            Import position
          </button>
          <button
            onClick={() => {
              change(sequence(new Chess()))
              write("")
            }}
          >
            Reset position
          </button>
        </div>
        {id && (
          <button onClick={() => download(id)}>
            <Download />
            Download PGN
          </button>
        )}
      </section>
    </div>
  )
}

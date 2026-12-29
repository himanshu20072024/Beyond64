import { useState } from "react"
import { useSelector } from "react-redux"
import { Link } from "react-router-dom"
import { Chess } from "chess.js"
import {
  ArrowUpDown,
  RotateCcw,
  Undo2,
  LockKeyhole,
  UserRoundPlus,
  Swords,
  ArrowRight,
  Clock3,
} from "lucide-react"
import ChessBoard from "../components/ChessBoard"
import TimePicker from "../components/Common/TimePicker"
import History from "./History"
import { Stats } from "./Profile"

function opening() {
  const chess = new Chess()
  for (const san of ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"]) chess.move(san)
  return chess
}

function Practice() {
  const [chess, setChess] = useState(opening)
  const [flipped, flip] = useState(false)
  const [fen, setFen] = useState(chess.fen())
  const last = chess.history({ verbose: true }).at(-1)
  function move(input) {
    try {
      chess.move(input)
      setFen(chess.fen())
    } catch {
      setFen(chess.fen())
    }
  }
  function restart() {
    const next = new Chess()
    setChess(next)
    setFen(next.fen())
  }
  return (
    <div className="practice">
      <ChessBoard
        fen={fen}
        last={last}
        flipped={flipped}
        onMove={chess.isGameOver() ? null : move}
      />
      <div className="row boardtools">
        <span className="turn" style={{ background: chess.turn() === "w" ? "ivory" : "#222c31" }} />
        <b>
          {chess.isGameOver()
            ? chess.isCheckmate()
              ? "Checkmate"
              : "Draw"
            : (chess.turn() === "w" ? "White" : "Black") + " to move"}
        </b>
        <button
          className="icon ml-auto"
          disabled={!last}
          title="Undo practice move"
          onClick={() => {
            chess.undo()
            setFen(chess.fen())
          }}
        >
          <Undo2 />
        </button>
        <button className="icon" title="Reset practice board" onClick={restart}>
          <RotateCcw />
        </button>
        <button className="icon" title="Flip practice board" onClick={() => flip(!flipped)}>
          <ArrowUpDown />
        </button>
      </div>
    </div>
  )
}

export default function Home() {
  const user = useSelector((state) => state.user)
  const room = useSelector((state) => state.room)
  const [time, setTime] = useState("10+0")
  return (
    <div className="home">
      <div className="home-grid">
        <Practice />
        <section className="start">
          <h1>
            Every square.
            <br />
            <em>Endless possibilities.</em>
          </h1>
          <h3 className="row">
            <Clock3 />
            Time control
          </h3>
          <TimePicker value={time} onChange={setTime} />
          <Link
            className="primary play"
            to={room ? "/rooms" : "/play?time=" + encodeURIComponent(time)}
          >
            <Swords />
            {room ? "Return to room" : "Play Online"}
            <ArrowRight />
          </Link>
          <div className="pair">
            <Link className="secondary" to="/rooms">
              <LockKeyhole />
              Private Rooms
            </Link>
            <Link className="secondary" to={"/friends?time=" + encodeURIComponent(time)}>
              <UserRoundPlus />
              Challenge Friend
            </Link>
          </div>
        </section>
      </div>
      {user && !user.guest && (
        <section className="stack mt-12">
          <h2>Your performance</h2>
          <Stats user={user} />
          <History recent />
        </section>
      )}
    </div>
  )
}

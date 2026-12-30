import EvaluationBar from "../components/EvaluationBar"
import { saveFile } from "./History"
import { Link, useNavigate } from "react-router-dom"
import { category } from "../utils/time"
import { fromPGN } from "../utils/replay"
import { startReview, grades, summarize } from "../utils/review"
import { useEffect, useRef, useState } from "react"
import { useSelector } from "react-redux"
import useMoveSound from "../hooks/useMoveSound"
import { Volume2, VolumeX, ArrowUpDown } from "lucide-react"
import ChessClock from "../components/ChessClock"
import ChessBoard from "../components/ChessBoard"
import PlayerCard from "../components/PlayerCard"
import MoveHistory from "../components/MoveHistory"
import { RoomHeader } from "../components/Room"
import { Modal, toast } from "../components/Common"
import { send } from "../services/socket"

export default function Game({ room }) {
  const user = useSelector((state) => state.user)
  const me = ["w", "b"].find((c) => room.seats[c].id === user.id)
  const { game } = room
  const { id, version, moves, result, turn, draw, rematch } = game
  const [sound, toggleSound] = useMoveSound(moves.length)
  const [flipped, flip] = useState(me === "b")
  const [arrow, suggest] = useState(null)
  const assisted = room.mode === "assisted" && me && !result
  const [dismissed, dismiss] = useState(false)
  async function act(action, move) {
    try {
      await send("game:act", { id, version, action, move })
    } catch (error) {
      toast(error.message)
    }
  }
  const card = (side) => (
    <PlayerCard side={side} room={room} me={me}>
      <ChessClock room={room} side={side} />
    </PlayerCard>
  )
  const status = result
    ? result.score + " · " + result.reason
    : turn === me
      ? "Your move"
      : (turn === "w" ? "White" : "Black") + " to move"
  const delta = result?.changes?.[me]
  const review = me && !user.guest && result?.changes && (
    <>
      {room.rated && (
        <b className="accent">
          Rating change {delta > 0 ? "+" : ""}
          {delta}
        </b>
      )}
      <Link className="secondary" to={"/analysis/" + id}>
        Review game
      </Link>
    </>
  )
  const again = me && !room.departed && (
    <button className="primary" disabled={rematch === me} onClick={() => act("rematch")}>
      {!rematch ? "Request rematch" : rematch === me ? "Rematch requested" : "Accept rematch"}
    </button>
  )
  return (
    <section className="match">
      <div>
        {card(flipped ? "w" : "b")}
        <ChessBoard
          arrow={assisted && arrow}
          fen={game.fen}
          flipped={flipped}
          last={moves.at(-1)}
          onMove={!result && me === turn ? (move) => act("move", move) : null}
        />
        {card(flipped ? "b" : "w")}
      </div>
      <section className="panel stack">
        <RoomHeader room={room} />
        <p>
          {room.control.minutes} + {room.control.increment} ·{" "}
          {room.mode === "assisted" ? "Engine assisted" : "Standard"} ·{" "}
          {room.rated ? "Rated" : "Unrated"}
          {!me && " · Spectating"}
        </p>
        <div className="row justify-between">
          <h3>{status}</h3>
          <button
            className="icon ml-auto"
            onClick={toggleSound}
            title={sound ? "Mute moves" : "Enable move sounds"}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button className="icon" title="Flip board" onClick={() => flip(!flipped)}>
            <ArrowUpDown />
          </button>
        </div>
        {assisted && <EvaluationBar fen={game.fen} suggest={suggest} />}
        <MoveHistory moves={moves} />
        {me && !result && (
          <>
            {draw && draw !== me && (
              <div className="pair">
                <button onClick={() => act("accept")}>Accept draw</button>
                <button onClick={() => act("decline")}>Decline</button>
              </div>
            )}
            <div className="pair">
              <button disabled={!!draw} onClick={() => act("offer")}>
                {draw === me ? "Draw offered" : "Offer draw"}
              </button>
              <button onClick={() => confirm("Resign this game?") && act("resign")}>Resign</button>
            </div>
          </>
        )}
        {review}
        {result && user.guest && (
          <>
            <Link
              className="primary"
              to="/analysis"
              state={{ pgn: game.pgn, players: room.seats, side: me, auto: true }}
            >
              Review game
            </Link>
            <button onClick={() => saveFile(new Blob([game.pgn]), id)}>Download PGN</button>
          </>
        )}
        {result && again}
      </section>
      {result && !dismissed && (
        <PostGame
          game={game}
          me={me}
          room={room}
          user={user}
          again={again}
          close={() => dismiss(true)}
        />
      )}
    </section>
  )
}

function PostGame({ game, me, room, user, again, close }) {
  const navigate = useNavigate()
  const { result, moves, pgn } = game
  const [stats, setStats] = useState(null)
  const [count, progress] = useState(0)
  const [message, fail] = useState("")
  const stop = useRef(null)
  useEffect(() => {
    if (!me || !moves.length) return
    const timer = setTimeout(() => {
      const line = fromPGN(pgn)
      stop.current = startReview(line, 8, {
        progress,
        fail,
        complete: (data) => setStats(summarize(line, data.scores)),
      })
    }, 50)
    stop.current = () => clearTimeout(timer)
    return () => {
      clearTimeout(timer)
      stop.current?.()
    }
  }, [pgn, me, moves.length])
  const delta = result.changes?.[me]
  const time = room.control.minutes + "+" + room.control.increment
  const rating = user.ratings?.[category(time).toLowerCase()]
  const outcome = !result.winner
    ? "Draw"
    : !me
      ? result.winner === "w"
        ? "White wins"
        : "Black wins"
      : result.winner === me
        ? "Victory"
        : "Defeat"
  async function newGame() {
    try {
      await send("room:leave")
      navigate("/play?time=" + encodeURIComponent(time))
    } catch (err) {
      toast(err.message)
    }
  }
  return (
    <Modal title={outcome} close={close}>
      <p>
        {result.score} · {result.reason}
      </p>
      {me && room.rated && (
        <h3>
          {category(time)} Elo{" "}
          {delta == null ? (
            "pending"
          ) : (
            <>
              {rating}{" "}
              <span style={{ color: delta < 0 ? "#ff978a" : "var(--accent)" }}>
                Rating change {delta > 0 ? "+" : ""}
                {delta}
              </span>
            </>
          )}
        </h3>
      )}
      {!room.rated && <small>Unrated game</small>}
      {me && moves.length > 0 && (
        <>
          {stats ? (
            <div className="result-grades">
              {Object.keys(grades).map((label) => {
                const n = stats.moves.filter((m) => m.side === me && m.label === label).length
                return n ? (
                  <span key={label} style={{ color: grades[label][1] }}>
                    {n} {label}
                  </span>
                ) : null
              })}
            </div>
          ) : (
            message || (
              <div className="row">
                <small>
                  Stockfish · {count}/{moves.length + 1}
                </small>
                <progress style={{ width: "30%" }} value={count} max={moves.length + 1} />
                <button
                  className="small"
                  onClick={() => {
                    stop.current?.()
                    fail("Analysis cancelled")
                  }}
                >
                  Cancel
                </button>
              </div>
            )
          )}
        </>
      )}
      {me && (
        <Link
          className="primary"
          to={user.guest || !result.changes ? "/analysis" : "/analysis/" + game.id}
          state={{ pgn, auto: true, players: room.seats, side: me }}
        >
          {moves.length ? "Game Review" : "Review game"}
        </Link>
      )}
      <div className="pair">
        <button onClick={newGame}>New Game</button>
        {again}
      </div>
    </Modal>
  )
}

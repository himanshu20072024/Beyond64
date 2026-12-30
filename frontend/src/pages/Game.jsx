import EnginePanel from "../components/EvaluationBar/EnginePanel"
import useEngine from "../hooks/useEngine"
import EvaluationBar from "../components/EvaluationBar"
import { saveFile } from "./History"
import { Link, useNavigate } from "react-router-dom"
import { category } from "../utils/time"
import { material } from "../utils/material"
import { fromPGN, position, replaySnapshot } from "../utils/replay"
import { cached, startReview, grades, summarize } from "../utils/review"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useSelector } from "react-redux"
import useLiveMoves from "../hooks/useLiveMoves"
import useMoveSound from "../hooks/useMoveSound"
import { Volume2, VolumeX, ArrowUpDown } from "lucide-react"
import ChessClock from "../components/ChessClock"
import ChessBoard from "../components/ChessBoard"
import PlayerCard from "../components/PlayerCard"
import LiveHistory from "../components/MoveHistory/LiveHistory"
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
  const ready = useSelector((state) => state.ready)
  const previous = useRef()
  const line = useMemo(() => replaySnapshot(moves, previous.current), [moves])
  useLayoutEffect(() => {
    previous.current = line
  }, [line])
  // Only this viewer's cursor can be behind. Game, turn and clocks stay live.
  const [cursor, setCursor] = useState(null)
  const index = cursor?.index ?? moves.length
  const following = cursor === null
  const fen = following ? game.fen : position(line, index)
  const totals = useMemo(() => material(fen, line.moves, index), [fen, line, index])
  const { onMove, plan, autoQueen, cancel } = useLiveMoves(game, me, ready && following && !result)
  const assisted =
    ready &&
    room.type === "private" &&
    !room.rated &&
    room.mode === "assisted" &&
    me &&
    !result &&
    following
  const [report, setReview] = useState(null)
  const [dismissed, dismiss] = useState(false)
  const saved = useMemo(() => result && cached(line), [line, result])
  const reviewed = (report || saved)?.scores[index]
  // Only private, mutually consented training can request a hint during play.
  // No active room processes scores or renders an evaluation meter.
  const engine = useEngine(line, index, {
    enabled: Boolean(assisted || (ready && result && !reviewed && (dismissed || !me))),
    hintsOnly: !result,
    result: result?.score,
  })
  function go(next) {
    if (next < moves.length) {
      suggest(null)
      cancel()
    }
    setCursor((old) =>
      next >= moves.length ? null : { index: next, seen: old?.seen ?? moves.length }
    )
  }
  async function act(action) {
    if (action === "resign" || action === "accept") cancel()
    try {
      await send("game:act", { id, version, action })
    } catch (error) {
      toast(error.message)
      return false
    }
  }
  const card = (side) => (
    <PlayerCard material={totals} side={side} room={room} me={me}>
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
    <section className="match live-match">
      <div className="game-board">
        {card(flipped ? "w" : "b")}
        <div className={result ? "evaluated-board" : undefined}>
          {result && (
            <EvaluationBar
              score={engine.score ?? reviewed}
              flipped={flipped}
              error={engine.error}
            />
          )}
          <ChessBoard
            arrow={assisted && engine.best && arrow}
            fen={fen}
            flipped={flipped}
            last={line.moves[index - 1]}
            onMove={onMove}
            plan={plan}
            autoQueen={autoQueen}
            onCancel={cancel}
          />
        </div>
        {card(flipped ? "b" : "w")}
        {plan && plan.queue.length > 0 && (
          <div className="premove-strip">
            <div aria-live="polite">
              <strong>
                Premoves {plan.queue.length}/{plan.limit}
              </strong>
              <ol aria-label="Queued premoves">
                {plan.queue.map(({ ply, move }) => (
                  <li key={ply}>
                    {move.from}–{move.to}
                    {move.promotion && "=" + move.promotion.toUpperCase()}
                  </li>
                ))}
              </ol>
            </div>
            <button onClick={cancel} aria-label="Cancel premoves">
              Cancel
            </button>
          </div>
        )}
      </div>
      <section className="panel stack">
        <RoomHeader room={room} />
        <p>
          {room.control.minutes} + {room.control.increment} ·{" "}
          {room.mode === "assisted" ? "Engine assisted" : "Standard"} ·{" "}
          {room.rated ? "Rated" : "Unrated"}
          {!me && " · Spectating"}
        </p>
        <div className="live-turn">
          <div>
            <h3>{status}</h3>
            {!following && <span className="viewing-history">Viewing history</span>}
          </div>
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
        {assisted && <EnginePanel engine={engine} suggest={suggest} />}
        <LiveHistory
          moves={line.moves}
          index={index}
          go={go}
          browsing={!following}
          arrivals={cursor ? moves.length - cursor.seen : 0}
          finished={!!result}
        />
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
          onReview={setReview}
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

function PostGame({ onReview, game, me, room, user, again, close }) {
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
        complete: (data) => {
          onReview(data)
          setStats(summarize(line, data.scores))
        },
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

import EvaluationBar from "../components/EvaluationBar"
import { saveFile } from "./History"
import { Link } from "react-router-dom"
import { useState } from "react"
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
            <Link className="primary" to="/analysis" state={{ pgn: game.pgn }}>
              Review game
            </Link>
            <button onClick={() => saveFile(new Blob([game.pgn]), id)}>Download PGN</button>
          </>
        )}
        {result && again}
      </section>
      {result && !dismissed && (
        <Modal
          title={result.winner ? (result.winner === "w" ? "White wins" : "Black wins") : "Draw"}
          close={() => dismiss(true)}
        >
          <p>{status}</p>
          {review}
          {again}
        </Modal>
      )}
    </section>
  )
}

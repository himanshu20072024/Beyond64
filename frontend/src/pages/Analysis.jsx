import { Captures } from "../components/PlayerCard"
import { captureText, material, sideName } from "../utils/material"
import useMoveNavigation from "../hooks/useMoveNavigation"
import { useMemo, useState } from "react"
import { cached, summarize } from "../utils/review"
import { useSelector } from "react-redux"
import ImportGames from "../components/ImportGames"
import GameReview from "../components/GameReview"
import { api, message } from "../services/api"
import { gameName, manualSource, preview, providers } from "../services/imports"
import EnginePanel from "../components/EvaluationBar/EnginePanel"
import useEngine from "../hooks/useEngine"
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
  FileUp,
  FolderHeart,
  Bookmark,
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
  if (room?.game && !room.game.result) {
    return (
      <section className="panel stack">
        <h2>Analysis paused</h2>
        <p>Stockfish is disabled until your multiplayer game ends.</p>
        <Link className="primary" to="/rooms">
          Return to game
        </Link>
      </section>
    )
  }
  return <Workspace key={id || "board"} id={id} pgn={state?.pgn} />
}

function Workspace({ id, pgn }) {
  const { data, error } = useApi(id ? "/games/" + id : null)
  if (id && !data) return <p>{error || "Loading game…"}</p>
  return <AnalysisBoard id={id} data={data} pgn={data?.pgn || pgn} />
}

function AnalysisBoard({ id, data, pgn }) {
  const { state } = useLocation()
  const user = useSelector((s) => s.user)
  const [live, setLive] = useState(false)
  const [arrow, suggest] = useState(null)
  const [input, write] = useState("")
  const [tab, browse] = useState(null)
  const [item, setItem] = useState(null)
  const [original, setOriginal] = useState(() => (pgn ? fromPGN(pgn) : sequence(new Chess())))
  const [variation, branch] = useState(null)
  const [index, go] = useState(0)
  const [flipped, flip] = useState(state?.side === "b")
  const [partial, setPartial] = useState([])
  const [review, setReview] = useState(() => cached(original) || null)
  const [running, setRunning] = useState(Boolean(state?.auto && original.moves.length && !review))
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(false)
  const game = item?.game
  const line = variation?.line || original
  const fen = position(line, index)

  function open(next = null, atEnd = false) {
    const source = next?.game
    const replay = source?.pgn ? fromPGN(source.pgn) : sequence(new Chess(source?.initial))
    setItem(next || {})
    setOriginal(replay)
    setReview(
      cached(replay, source?.review?.depth, source?.review?.multi) || source?.review || null
    )
    setRetry(false)
    setRunning(false)
    branch(null)
    go(atEnd ? replay.moves.length : 0)
    suggest(null)
    write("")
    browse(null)
  }

  async function perform(task) {
    setBusy(true)
    try {
      await task()
    } catch (err) {
      toast(message(err))
    } finally {
      setBusy(false)
    }
  }

  async function storeReview(key, result) {
    try {
      // Preserve the existing strict v1 library contract.
      const { version, depth, scores } = result
      await api.patch("/imports/" + key, {
        review: { version, depth, scores: scores.map(({ lines, ...score }) => score) },
      })
      setRetry(false)
      toast("Review saved")
    } catch (err) {
      setRetry(true)
      toast("Review is still local. " + message(err))
    }
  }
  function finish(result) {
    setReview(result)
    if (game?._id) perform(() => storeReview(game._id, result))
  }
  async function save() {
    const {
      data: { data: saved },
    } = await api.post("/imports", item.source, { timeout: 24000 })
    setItem({ game: saved.game })
    toast(saved.created ? "Saved to library" : "Already in library")
    if (saved.game.review) {
      setReview(cached(original, saved.game.review.depth) || saved.game.review)
    } else if (review) await storeReview(saved.game._id, review)
  }
  function move(next) {
    const updated = extend(line, index, next)
    branch({ line: updated, origin: variation ? Math.min(variation.origin, index) : index })
    go(index + 1)
  }
  const stats = useMemo(
    () => (!variation && review ? summarize(original, review.scores) : null),
    [variation, original, review]
  )
  const current = stats?.moves[index - 1]
  const evaluating = !tab && !running && (!stats || live)
  const engine = useEngine(line, index, {
    enabled: evaluating,
    result: variation ? undefined : game?.result || (!item && data?.score) || line.result,
  })
  // The meter describes the displayed position. Review arrows describe the
  // recommendation from the position just before a played move.
  const score = engine.score ?? (running ? partial[index] : null) ?? (stats && review.scores[index])
  const totals = useMemo(() => material(fen, line.moves, index), [fen, line, index])
  useMoveNavigation(index, line.moves.length, go, !tab)
  if (tab)
    return (
      <ImportGames
        start={tab}
        close={() => browse(null)}
        onOpen={open}
        onDelete={(key) => {
          if (key === game?._id) {
            open()
            browse("library")
          }
        }}
      />
    )

  const native = !item && data
  const total = line.moves.length
  const locked = busy || running
  return (
    <div className="match analysis">
      <div className="analysis-board">
        <div className="analysis-tools">
          <h2>Analysis</h2>
          <div className="row">
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                setRunning(false)
                browse("manual")
              }}
            >
              <FileUp />
              Import Games
            </button>
            <button
              disabled={busy}
              onClick={() => {
                setRunning(false)
                browse("library")
              }}
            >
              <FolderHeart />
              My library
            </button>
          </div>
        </div>
        <div className="evaluated-board">
          <EvaluationBar score={score} flipped={flipped} error={engine.error} />
          <ChessBoard
            arrow={
              running
                ? null
                : stats && !live
                  ? review.scores[Math.max(0, index - 1)].best
                  : engine.best && arrow
            }
            onMove={locked ? undefined : move}
            fen={fen}
            flipped={flipped}
            last={line.moves[index - 1]}
            grade={current}
          />
        </div>
        <div className="row justify-between metadata">
          <button className="icon" title="Start" disabled={!index} onClick={() => go(0)}>
            <ChevronsLeft />
          </button>
          <button className="icon" title="Previous" disabled={!index} onClick={() => go(index - 1)}>
            <ChevronLeft />
          </button>
          <span>
            {index} / {total}
          </span>
          <button
            className="icon"
            title="Next"
            disabled={index >= total}
            onClick={() => go(index + 1)}
          >
            <ChevronRight />
          </button>
          <button className="icon" title="End" disabled={index >= total} onClick={() => go(total)}>
            <ChevronsRight />
          </button>
          <button className="icon" title="Flip board" onClick={() => flip(!flipped)}>
            <ArrowUpDown />
          </button>
        </div>
      </div>
      <section className="panel stack">
        {native && (
          <div>
            <h2>
              {data.players.w.username} vs {data.players.b.username}
            </h2>
            <p>
              {data.score} · {data.reason}
            </p>
          </div>
        )}
        {game && (
          <div className="grid gap-2">
            <small className="eyebrow">
              {providers[game.provider]}
              {game._id && " · In library"}
            </small>
            <h2>{gameName(game)}</h2>
            {game.moveCount > 0 && (game.whiteRating || game.blackRating) && (
              <small>
                White {game.whiteRating || "—"} · Black {game.blackRating || "—"}
              </small>
            )}
            {game.moveCount > 0 && (
              <p>
                {[game.result, game.date, game.speed, game.control].filter(Boolean).join(" · ")}
              </p>
            )}
            {!game._id &&
              (user && !user.guest ? (
                <button disabled={locked} onClick={() => perform(save)}>
                  <Bookmark />
                  Save to library
                </button>
              ) : (
                <small>
                  <Link className="accent" to="/login">
                    Log in
                  </Link>{" "}
                  to save games and reviews.
                </small>
              ))}
            {retry && (
              <button
                disabled={locked}
                onClick={() => perform(() => storeReview(game._id, review))}
              >
                Retry saving review
              </button>
            )}
          </div>
        )}
        {variation && original.moves.length > 0 && (
          <button
            onClick={() => {
              go(variation.origin)
              branch(null)
            }}
          >
            Return to game
          </button>
        )}
        {!stats && !running && <EnginePanel engine={engine} suggest={suggest} />}
        {!variation && total > 0 && (
          <GameReview
            key={original.initial + original.moves.map((m) => m.san).join(" ")}
            line={original}
            stats={stats}
            auto={!item && state?.auto}
            names={
              game
                ? [game.white, game.black]
                : ["w", "b"].map((c) => data?.players[c].username || state?.players?.[c].username)
            }
            index={index}
            go={go}
            review={review}
            running={running}
            setRunning={setRunning}
            setPartial={setPartial}
            onComplete={finish}
            busy={busy}
          />
        )}
        <div className="material-summary">
          {["w", "b"].map((side) => (
            <div className="material-row" key={side}>
              <b>{sideName(side)}</b>
              <Captures side={side} material={totals} />
            </div>
          ))}
          <small aria-live="polite">{captureText(line.moves[index - 1])}</small>
        </div>
        <MoveHistory
          initial={line.initial}
          moves={stats?.moves || line.moves}
          index={index}
          go={go}
        />
        {stats && (
          <details open={live} onToggle={(e) => setLive(e.currentTarget.open)}>
            <summary>Analyze current position</summary>
            {live && !running && <EnginePanel engine={engine} suggest={suggest} />}
          </details>
        )}
        <div className="move-import">
          <label>
            FEN or PGN
            <textarea
              value={input}
              placeholder="Position or completed game"
              onChange={(e) => write(e.target.value)}
              rows={2}
              maxLength={100000}
            />
          </label>
          <div className="pair">
            <button
              disabled={locked || !input.trim()}
              onClick={() => perform(async () => open(await preview(manualSource(input)), true))}
            >
              Import position
            </button>
            <button disabled={busy} onClick={() => open()}>
              Reset position
            </button>
          </div>
        </div>
        {native && id && (
          <button onClick={() => download(id)}>
            <Download />
            Download PGN
          </button>
        )}
      </section>
    </div>
  )
}

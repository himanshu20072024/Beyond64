import { useEffect, useState } from "react"
import { useSelector } from "react-redux"
import { Link } from "react-router-dom"
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileUp,
  FolderHeart,
  Link2,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react"
import { api, message } from "../../services/api"
import { gameName, manualSource, preview, providers, resultFor } from "../../services/imports"
import { toast } from "../Common"
import "./imports.css"

const speeds = ["ultraBullet", "bullet", "blitz", "rapid", "classical", "daily", "correspondence"]
function Speed({ provider, value, onChange }) {
  const list =
    provider === "chesscom"
      ? ["bullet", "blitz", "rapid", "daily"]
      : provider === "lichess"
        ? speeds.filter((s) => s !== "daily")
        : speeds
  return (
    <label>
      Game type
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All types</option>
        {list.map((speed) => (
          <option key={speed} value={speed}>
            {speed[0].toUpperCase() + speed.slice(1)}
          </option>
        ))}
      </select>
    </label>
  )
}
function GameRows({ games, username, select, favourite, remove, busy }) {
  return (
    <div className="game-rows">
      {games.map((game) => {
        const side = !username
          ? null
          : game.white.toLowerCase() === username.toLowerCase()
            ? "white"
            : "black"
        const outcome = resultFor(game, side)
        return (
          <article key={game._id || (game.pool || "") + game.id}>
            <button
              type="button"
              disabled={busy}
              className="game-choice"
              onClick={() => select(game)}
            >
              <span className="game-names">
                <b>{side ? "vs " + game[side === "white" ? "black" : "white"] : gameName(game)}</b>
                {game.provider !== "fen" && (
                  <small>
                    White {game.whiteRating || "—"} · Black {game.blackRating || "—"}
                  </small>
                )}
              </span>
              <span className="game-meta">
                <span>{game.date || game.createdAt?.slice(0, 10) || "Date unknown"}</span>
                <small>
                  {game.provider && providers[game.provider] + " · "}
                  {game.speed} {game.control}
                  {game.review && " · Reviewed"}
                </small>
              </span>
              <span className="outcome" data-result={outcome}>
                {outcome}
              </span>
              <ChevronRight />
            </button>
            {favourite && (
              <div className="row">
                <button
                  className="icon"
                  title={game.favourite ? "Remove favourite" : "Add favourite"}
                  disabled={busy}
                  onClick={() => favourite(game)}
                >
                  <Star
                    fill={game.favourite ? "#f2be6e" : "none"}
                    color={game.favourite ? "#f2be6e" : "currentColor"}
                  />
                </button>
                <button
                  className="icon"
                  title="Delete import"
                  disabled={busy}
                  onClick={() => remove(game)}
                >
                  <Trash2 />
                </button>
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}

function Pager({ page, more, go, busy }) {
  if (!page && !more) return null
  return (
    <div className="row justify-between">
      <button className="small" disabled={!page || busy} onClick={() => go(page - 1)}>
        <ChevronLeft />
        Previous
      </button>
      <small>Page {page + 1}</small>
      <button className="small" disabled={!more || busy} onClick={() => go(page + 1)}>
        Next
        <ChevronRight />
      </button>
    </div>
  )
}

function Provider({ provider, run, busy, open }) {
  const chess = provider === "chesscom"
  const [username, setName] = useState("")
  const [months, setMonths] = useState([])
  const [month, setMonth] = useState("")
  const [date, setDate] = useState("")
  const [speed, setSpeed] = useState("")
  const [results, setResults] = useState(null)
  const [cursors, setCursors] = useState([])
  const [page, setPage] = useState(0)
  const [id, setId] = useState("")
  async function load(index = 0, selected = month) {
    const params = { username: username.trim(), date: date || undefined, speed: speed || undefined }
    if (chess) Object.assign(params, { month: selected, page: index + 1 })
    else if (index) params.until = cursors[index]
    const { data } = await api.get("/imports/" + provider, { params, timeout: 24000 })
    setResults(data.data)
    if (!chess)
      setCursors((old) => {
        const next = old.slice(0, index + 1)
        next[index + 1] = data.data.next
        return next
      })
    setPage(index)
  }
  async function search() {
    setResults(null)
    let selected = month
    if (chess && !selected) {
      const { data } = await api.get("/imports/chesscom/archives", {
        params: { username: username.trim() },
        timeout: 24000,
      })
      if (!data.data.length) throw Error("This player has no public game archives.")
      setMonths(data.data)
      selected = data.data[0]
      setMonth(selected)
    }
    await load(0, selected)
  }
  function change(fn, value) {
    fn(value)
    setResults(null)
    setPage(0)
    setCursors([])
  }
  function select(game) {
    const source = chess
      ? { kind: provider, username: username.trim(), month, id: game.id, pool: game.pool }
      : { kind: provider, id: game.id }
    run(() => open(source))
  }
  return (
    <>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          run(search)
        }}
      >
        <fieldset disabled={busy} className="filters">
          <label>
            {providers[provider]} username
            <input
              value={username}
              required
              maxLength={40}
              autoComplete="off"
              onChange={(e) => {
                change(setName, e.target.value)
                setMonths([])
                setMonth("")
                setDate("")
              }}
            />
          </label>
          {chess && months.length > 0 && (
            <label>
              Archive month
              <select
                value={month}
                onChange={(e) => {
                  change(setMonth, e.target.value)
                  setDate("")
                }}
              >
                {months.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          )}
          {(!chess || month) && (
            <label>
              Game date (UTC)
              <input
                type="date"
                value={date}
                min={month ? month + "-01" : undefined}
                max={
                  month
                    ? new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0))
                        .toISOString()
                        .slice(0, 10)
                    : undefined
                }
                onChange={(e) => change(setDate, e.target.value)}
              />
            </label>
          )}
          <Speed provider={provider} value={speed} onChange={(v) => change(setSpeed, v)} />
          <button className="primary">
            <Search />
            {chess && !month ? "Find archives" : "Find games"}
          </button>
        </fieldset>
      </form>
      {!chess && (
        <form
          className="filters"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => open({ kind: "lichess", id: id.trim() }))
          }}
        >
          <label>
            Lichess game ID
            <input
              placeholder="8 characters"
              required
              value={id}
              onChange={(e) => setId(e.target.value)}
            />
          </label>
          <button disabled={busy}>Open by ID</button>
        </form>
      )}
      {results && (
        <>
          <div className="row justify-between">
            <h3>
              {username} · {chess ? month : "Recent games"}
            </h3>
            <small>
              {results.total ?? results.games.length} games{!chess && " on this page"}
            </small>
          </div>
          {!results.games.length && <p>No completed standard games match these filters.</p>}
          <GameRows games={results.games} username={username.trim()} select={select} busy={busy} />
          <Pager page={page} more={results.more} go={(i) => run(() => load(i))} busy={busy} />
        </>
      )}
    </>
  )
}

function Manual({ links, run, busy, open }) {
  const [value, write] = useState("")
  const [fileName, setName] = useState("")
  const chess = links && /^https:\/\/(www\.)?chess\.com\//i.test(value.trim())
  async function upload(file) {
    if (!file) return
    write("")
    setName("")
    if (!/\.pgn$/i.test(file.name) || file.size > 100000)
      throw Error("Choose one .pgn file up to 100 KB.")
    const text = await file.text()
    if (!text.trim() || text.includes("\u0000")) throw Error("Choose a non-empty text PGN file.")
    write(text)
    setName(file.name)
  }
  function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    run(() => open(links ? { kind: "url", url: value.trim(), ...fields } : manualSource(value)))
  }
  return (
    <form className="stack" onSubmit={submit}>
      {links ? (
        <>
          <label>
            Public game URL
            <input
              required
              type="url"
              value={value}
              onChange={(e) => write(e.target.value)}
              placeholder="https://lichess.org/… or https://www.chess.com/game/…"
            />
          </label>
          {chess && (
            <>
              <p>
                Chess.com indexes games by player and finish month. Use either player’s username.
              </p>
              <div className="pair">
                <label>
                  Chess.com username
                  <input name="username" required />
                </label>
                <label>
                  Finish month (UTC)
                  <input type="month" name="month" required />
                </label>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <label>
            PGN text or FEN position
            <textarea
              value={value}
              required
              rows={6}
              maxLength={100000}
              placeholder="Paste one completed game or a six-field FEN"
              onChange={(e) => {
                write(e.target.value)
                setName("")
              }}
            />
          </label>
          <label className="file-drop">
            <FileUp />
            {fileName || "Choose a PGN file"}
            <small>One game · 100 KB maximum</small>
            <input
              type="file"
              accept=".pgn"
              aria-label="Upload PGN file"
              onChange={(e) => {
                const file = e.target.files[0]
                e.target.value = ""
                run(() => upload(file))
              }}
            />
          </label>
        </>
      )}
      <button className="primary" disabled={busy}>
        <Upload />
        Open in analysis
      </button>
    </form>
  )
}

function Library({ busy, run, onOpen, onDelete }) {
  const user = useSelector((s) => s.user)
  const [query, setQuery] = useState({ search: "", provider: "", speed: "", favourite: false })
  const [data, setData] = useState(null)
  const [page, setPage] = useState(0)
  async function load(index = 0, filter = query) {
    const params = { page: index + 1 }
    for (const [key, value] of Object.entries(filter)) if (value) params[key] = value
    const response = await api.get("/imports", { params })
    setPage(index)
    setData(response.data.data)
  }
  useEffect(() => {
    if (user && !user.guest) run(() => load())
  }, [user?.id])
  if (!user || user.guest)
    return (
      <div className="stack">
        <p>Sign in to keep a private game library and save reviews across devices.</p>
        <Link to="/login" className="primary">
          Log in
        </Link>
      </div>
    )
  function change(key, value) {
    setQuery({ ...query, [key]: value })
  }
  function select(game) {
    run(async () => {
      const { data } = await api.get("/imports/" + game._id)
      onOpen({ game: data.data })
    })
  }
  function remove(game) {
    if (!confirm("Delete " + gameName(game) + " and its saved review from your library?")) return
    run(async () => {
      await api.delete("/imports/" + game._id)
      onDelete(game._id)
      await load(page && data.games.length === 1 ? page - 1 : page)
      toast("Import deleted")
    })
  }
  function favourite(game) {
    run(async () => {
      await api.patch("/imports/" + game._id, { favourite: !game.favourite })
      await load(page)
    })
  }
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          run(() => load())
        }}
      >
        <fieldset disabled={busy} className="filters">
          <label>
            Search library
            <input
              type="search"
              placeholder="Player, date or game ID"
              value={query.search}
              onChange={(e) => change("search", e.target.value)}
            />
          </label>
          <label>
            Source
            <select value={query.provider} onChange={(e) => change("provider", e.target.value)}>
              <option value="">All sources</option>
              {Object.entries(providers).map(([key, title]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <Speed value={query.speed} onChange={(v) => change("speed", v)} />
          <label className="row">
            <input
              type="checkbox"
              checked={query.favourite}
              onChange={(e) => change("favourite", e.target.checked)}
            />
            Favourites
          </label>
          <button className="primary">
            <Search />
            Search
          </button>
        </fieldset>
      </form>
      {data && (
        <>
          {!data.total && (
            <p>No saved imports match. Open a game in Analysis and use Save to library.</p>
          )}
          <GameRows
            games={data.games}
            select={select}
            busy={busy}
            favourite={favourite}
            remove={remove}
          />
          <Pager page={page} more={data.more} go={(i) => run(() => load(i))} busy={busy} />
        </>
      )}
    </>
  )
}

const tabs = [
  ["manual", "PGN / FEN", FileUp],
  ["chesscom", "Chess.com", CalendarDays],
  ["lichess", "Lichess", Search],
  ["url", "Game URL", Link2],
  ["library", "My library", FolderHeart],
]

export default function ImportGames({ start, close, onOpen, onDelete }) {
  const [tab, setTab] = useState(start)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function run(task) {
    setError("")
    setBusy(true)
    try {
      await task()
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }
  const props = { run, busy, open: async (source) => onOpen(await preview(source)) }
  return (
    <section className="imports stack panel">
      <button className="icon self-start" disabled={busy} onClick={close}>
        <ArrowLeft />
        Back to analysis
      </button>
      <h1>Import Games</h1>
      <p>Completed standard games and standalone positions. Imports never affect ratings.</p>
      <div className="import-tabs">
        {tabs.map(([key, name, Icon]) => (
          <button
            key={key}
            disabled={busy}
            aria-pressed={tab === key}
            onClick={() => {
              setTab(key)
              setError("")
            }}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      {tab === "library" ? (
        <Library {...props} onOpen={onOpen} onDelete={onDelete} />
      ) : ["chesscom", "lichess"].includes(tab) ? (
        <Provider key={tab} {...props} provider={tab} />
      ) : (
        <Manual key={tab} {...props} links={tab === "url"} />
      )}
      {busy && <p aria-live="polite">Loading…</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

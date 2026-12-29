import {
  providerClient,
  decode,
  complete,
  gameResult,
  dateOf,
  PAGE_SIZE,
  timeLabel,
} from "./provider.service.js"
import { ensure } from "../utils/ApiError.js"

const request = providerClient("https://lichess.org", "Lichess")
const flags = {
  pgnInJson: "true",
  clocks: "false",
  evals: "false",
  opening: "false",
  tags: "true",
  moves: "true",
}
const finished = new Set([
  "mate",
  "resign",
  "stalemate",
  "timeout",
  "draw",
  "outoftime",
  "cheat",
  "variantEnd",
])
function available(g) {
  return (
    g?.variant === "standard" &&
    finished.has(g.status) &&
    typeof g.pgn === "string" &&
    complete.test(gameResult(g.pgn)) &&
    Number.isFinite(g.createdAt) &&
    /^[\da-zA-Z]{8}$/.test(g.id)
  )
}

function summary(g) {
  const name = (side) =>
    side?.user?.name || (side?.aiLevel ? "Stockfish level " + side.aiLevel : "Anonymous")
  const { white, black } = g.players
  return {
    id: g.id,
    date: dateOf(g.createdAt),
    speed: g.speed,
    result: gameResult(g.pgn),
    white: name(white),
    black: name(black),
    whiteRating: white?.rating,
    blackRating: black?.rating,
    control: g.clock
      ? timeLabel(g.clock.initial + "+" + g.clock.increment)
      : g.daysPerTurn
        ? g.daysPerTurn + " days/move"
        : "Unlimited",
    rated: g.rated,
  }
}

export async function lichessGames({ username, until, speed, date }) {
  const params = new URLSearchParams({
    ...flags,
    max: String(PAGE_SIZE + 1),
    ongoing: "false",
    finished: "true",
    perfType: speed || "ultraBullet,bullet,blitz,rapid,classical,correspondence",
    sort: "dateDesc",
  })
  if (date) {
    const start = Date.parse(date + "T00:00:00Z")
    params.set("since", start)
    until = Math.min(until || Infinity, start + 86400000 - 1)
    ensure(until >= start, 400, "Invalid date cursor.")
  }
  if (until) params.set("until", until)
  const data = await request(
    "/api/games/user/" + encodeURIComponent(username.toLowerCase()) + "?" + params,
    "application/x-ndjson"
  )
  const records = data
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map(decode)
  const page = records.slice(0, PAGE_SIZE)
  const cursor = page.at(-1)?.createdAt - 1
  const more = records.length > PAGE_SIZE && Number.isSafeInteger(cursor)
  return { games: page.filter(available).map(summary), more, next: more ? cursor : null }
}

export async function lichessGame(id) {
  const game = decode(await request("/game/export/" + id + "?" + new URLSearchParams(flags)))
  ensure(
    available(game) && game.id === id,
    422,
    "Only finished standard Lichess games can be imported."
  )
  return { ...summary(game), pgn: game.pgn }
}

import {
  providerClient,
  decode,
  dateOf,
  PAGE_SIZE,
  complete,
  gameResult,
  timeLabel,
} from "./provider.service.js"
import { ensure } from "../utils/ApiError.js"

const request = providerClient("https://api.chess.com", "Chess.com")
const root = (username) => "/pub/player/" + encodeURIComponent(username.toLowerCase()) + "/games/"
const poolOf = (url) => (url.toLowerCase().split("/").includes("daily") ? "daily" : "live")
const gamePath =
  /^(?:https:\/\/(?:www\.)?chess\.com)?\/(?:game\/(live|daily)\/(\d+)|(?:live|daily)\/game\/(\d+))\/?$/i

export function chesscomId(path) {
  const match = path.match(gamePath)
  return match && (match[2] || match[3])
}

export async function archives(username) {
  const data = decode(await request(root(username) + "archives"))
  ensure(Array.isArray(data?.archives), 502, "Unexpected Chess.com archive response.")
  return [
    ...new Set(
      data.archives.flatMap((url) => {
        const month = typeof url === "string" && url.match(/\/games\/(\d{4})\/(0[1-9]|1[0-2])$/)
        return month ? [month[1] + "-" + month[2]] : []
      })
    ),
  ]
    .sort()
    .reverse()
}

async function monthGames(username, month) {
  const data = decode(
    await request(root(username) + month.replace("-", "/"), "application/json", 1800000)
  )
  ensure(Array.isArray(data?.games), 502, "Unexpected Chess.com games response.")
  return data.games
    .filter(
      (g) =>
        g?.rules === "chess" &&
        Number.isFinite(g.end_time) &&
        typeof g.url === "string" &&
        chesscomId(g.url) &&
        typeof g.pgn === "string" &&
        complete.test(gameResult(g.pgn)) &&
        g.white?.username &&
        g.black?.username &&
        [g.white, g.black].some((p) => p.username.toLowerCase() === username.toLowerCase())
    )
    .sort((a, b) => b.end_time - a.end_time)
}

function summary(g) {
  return {
    id: chesscomId(g.url),
    pool: poolOf(g.url),
    date: dateOf(g.end_time * 1000),
    speed: g.time_class,
    result: gameResult(g.pgn),
    white: g.white.username,
    black: g.black.username,
    whiteRating: g.white.rating,
    blackRating: g.black.rating,
    control: timeLabel(g.time_control),
    rated: g.rated,
  }
}

export async function chessGames({ username, month, page, speed, date }) {
  const games = (await monthGames(username, month)).filter(
    (g) => (!speed || g.time_class === speed) && (!date || dateOf(g.end_time * 1000) === date)
  )
  const start = (page - 1) * PAGE_SIZE
  return {
    games: games.slice(start, start + PAGE_SIZE).map(summary),
    total: games.length,
    more: games.length > start + PAGE_SIZE,
  }
}

export async function chessGame({ username, month, id, pool }) {
  const game = (await monthGames(username, month)).find(
    (g) => chesscomId(g.url) === id && (!pool || poolOf(g.url) === pool)
  )
  ensure(game, 404, "No completed standard game with that ID in this player’s monthly archive.")
  return { ...summary(game), pgn: game.pgn }
}

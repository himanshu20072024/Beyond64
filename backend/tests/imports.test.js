import { afterAll, beforeAll, describe, expect, test, vi } from "vitest"
import request from "supertest"
import { launch } from "./harness.js"
import { account } from "./users.js"
import { config } from "../src/constants.js"
import { connectDatabase } from "../src/db/index.js"
import { User } from "../src/models/user.model.js"
import { Game } from "../src/models/game.model.js"
import { parseGame, parseFen, fromURL, preview } from "../src/services/import.service.js"
import { providerClient } from "../src/services/provider.service.js"
import { lichessGames } from "../src/services/lichess.service.js"
import { chessGames, archives } from "../src/services/chesscom.service.js"

const pgn =
  '[White "Theta"]\n[Black "Kappa"]\n[Result "0-1"]\n[WhiteElo "1400"]\n[Date "2024.01.02"]\n[TimeControl "180+2"]\n\n1. f3 e5 2. g4 Qh4# 0-1'
const source = { kind: "pgn", text: pgn }

test("parse a legal finished PGN, FEN and supported game links", () => {
  expect(parseGame(pgn)).toMatchObject({
    white: "Theta",
    black: "Kappa",
    whiteRating: 1400,
    date: "2024-01-02",
    moveCount: 4,
    speed: "blitz",
  })
  expect(parseFen("7k/P7/8/8/8/8/8/7K w - - 0 1").moveCount).toBe(0)
  expect(fromURL({ url: "https://lichess.org/aBcD1234/black#5" })).toEqual({
    kind: "lichess",
    id: "aBcD1234",
  })
  expect(
    fromURL({
      url: "https://www.chess.com/game/live/123456?foo=1",
      month: "2024-01",
      username: "Theta",
    }).id
  ).toBe("123456")
})

test("reject unfinished, conflicting, illegal or non-standard games and invalid FEN", () => {
  for (const text of [
    "1. e4 *",
    "1. e4",
    "1. e5 1-0",
    pgn.replace("0-1", "1-0"),
    '[Variant "Chess960"]\n' + pgn,
    pgn + "\n" + pgn,
  ])
    expect(() => parseGame(text)).toThrow()
  expect(() => parseFen("8/8/8/8/8/8/5Kk1/8 w - - 0 1")).toThrow()
})

test("FEN and PGN setup validation includes rights, counters and en passant", () => {
  const start = "7k/P7/8/8/8/8/8/7K w - - 0 1"
  for (const fields of ["K - 0 1", "- a6 0 1", "- - 0 1x", "- - 0x 1"]) {
    expect(() => parseFen(start.replace("- - 0 1", fields))).toThrow()
  }
  expect(parseFen("7k/8/8/3pP3/8/8/8/7K w - d6 0 10").initial).toContain("d6")
  const header = '[FEN "' + start + '"]\n\n'
  expect(() => parseGame(header + "1. e4 1-0")).toThrow(/SetUp/)
  expect(parseGame('[SetUp "1"]\n' + header + "1. a8=Q+ 1-0").initial).toBe(start)
  expect(() => parseGame('[Termination "unterminated"]\n' + pgn)).toThrow()
  expect(() => parseGame("1. -- e5 0-1")).toThrow()
})

test("untrusted links and private player URLs never reach fetch", () => {
  const withUser = new URL("https://lichess.org/12345678")
  withUser.username = "test-user"
  for (const url of [
    "http://lichess.org/12345678",
    "https://lichess.org.example.org/12345678",
    withUser.href,
    "https://127.0.0.1/game/live/12",
    "https://lichess.org/12345678abcd",
    "https://www.chess.com/game/live/123",
  ]) {
    expect(() => fromURL({ url })).toThrow()
  }
})

test("coalesce identical requests, serialize distinct ones, and stop on 429", async () => {
  const load = providerClient("https://lichess.org", "Lichess")
  let active = 0,
    peak = 0
  const mock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
    peak = Math.max(++active, peak)
    await new Promise((r) => setTimeout(r, 5))
    active--
    return new Response("{}", { status: url.pathname === "/busy" ? 429 : 200 })
  })
  try {
    await Promise.all([load("/one"), load("/one"), load("/two")])
    await load("/one")
    expect(mock).toHaveBeenCalledTimes(2)
    expect(peak).toBe(1)
    await expect(load("/busy")).rejects.toMatchObject({ status: 429 })
    await expect(load("/new")).rejects.toMatchObject({ status: 429 })
    expect(mock).toHaveBeenCalledTimes(3)
  } finally {
    mock.mockRestore()
  }
})

test("unavailable usernames, conditional requests and private responses", async () => {
  const load = providerClient("https://api.chess.com", "Chess.com")
  const mock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
    if (url.pathname === "/absent") return new Response("", { status: 404 })
    if (options.headers["If-None-Match"] === "tag") return new Response(null, { status: 304 })
    if (url.pathname === "/public")
      return new Response("games", { headers: { "Cache-Control": "no-cache", ETag: "tag" } })
    return new Response("uncached", { headers: { "Cache-Control": "private" } })
  })
  try {
    await expect(load("/absent")).rejects.toMatchObject({ status: 404 })
    await load("/public")
    await expect(load("/public")).resolves.toBe("games")
    expect(mock.mock.calls[2][1].headers["If-None-Match"]).toBe("tag")
    await load("/private")
    await load("/private")
    expect(mock).toHaveBeenCalledTimes(5)
  } finally {
    mock.mockRestore()
  }
})

test("official response shapes, standard filters, pagination and ongoing exclusion", async () => {
  const game = {
    id: "abcdefgh",
    variant: "standard",
    status: "mate",
    players: { white: { user: { name: "Theta" } }, black: { user: { name: "Kappa" } } },
    createdAt: 1704230000000,
    pgn,
  }
  const monthly = {
    rules: "chess",
    pgn,
    end_time: 1704230000,
    url: "https://www.chess.com/game/live/1234",
    white: { username: "Theta" },
    black: { username: "Kappa" },
    time_class: "blitz",
  }
  const mock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
    if (url.pathname.endsWith("/archives"))
      return Response.json({ archives: ["https://api.chess.com/pub/player/theta/games/2024/01"] })
    if (url.hostname === "api.chess.com")
      return Response.json({ games: [monthly, { ...monthly, rules: "crazyhouse" }] })
    if (url.pathname.includes("export")) return Response.json({ ...game, status: "started" })
    const list = Array.from({ length: 11 }, (_, i) => ({
      ...game,
      createdAt: game.createdAt - i * 1000,
      status: i === 0 ? "started" : "mate",
    }))
    return new Response(list.map((g) => JSON.stringify(g)).join("\n"))
  })
  try {
    expect(await archives("Theta")).toEqual(["2024-01"])
    expect(
      (await chessGames({ username: "Theta", month: "2024-01", page: 1, speed: "blitz" })).games
    ).toHaveLength(1)
    expect(
      (await chessGames({ username: "Theta", month: "2024-01", page: 1, speed: "rapid" })).games
    ).toHaveLength(0)
    expect(
      (await preview({ kind: "chesscom", username: "Theta", month: "2024-01", id: "1234" }))
        .externalId
    ).toBe("1234")
    await expect(
      preview({
        kind: "url",
        url: "https://www.chess.com/game/daily/1234",
        username: "Theta",
        month: "2024-01",
      })
    ).rejects.toMatchObject({ status: 404 })
    const page = await lichessGames({ username: "Theta" })
    expect(page.games).toHaveLength(9)
    expect(page.next).toBe(game.createdAt - 9001)
    await expect(preview({ kind: "lichess", id: game.id })).rejects.toMatchObject({ status: 422 })
  } finally {
    mock.mockRestore()
  }
})

describe("personal library", () => {
  let site, close, owner, other
  const base = "/api/v1/imports"
  beforeAll(async () => {
    close = await connectDatabase({ test: true })
    site = await launch()
    owner = await account(site, "Collector")
    other = await account(site, "OtherPlayer")
  }, 120000)
  afterAll(async () => {
    await site?.stop()
    await close?.()
  }, 30000)
  function call(method, path = "", user = owner) {
    return request(site.app)
      [method](base + path)
      .set("Origin", config.CORS_ORIGIN)
      .set("Cookie", user.cookie)
  }

  test("preview is public, library is protected, simultaneous duplicate saves converge", async () => {
    await request(site.app).get(base).expect(401)
    await request(site.app)
      .post(base + "/preview")
      .set("Origin", config.CORS_ORIGIN)
      .send(source)
      .expect(200)
    await call("post", "/preview").send({ kind: "pgn", text: "1. d4 *" }).expect(422)
    const saved = await Promise.all([call("post").send(source), call("post").send(source)])
    expect(saved.map((s) => s.status).sort()).toEqual([200, 201])
    const id = saved[0].body.data.game._id
    expect(saved[1].body.data.game._id).toBe(id)
    expect((await call("get")).body.data.total).toBe(1)
    const after = await User.findById(owner.id)
    expect(after.stats.games).toBe(0)
    expect(after.ratings.rapid).toBe(config.INITIAL_RATING)
    expect(await Game.countDocuments()).toBe(0)
  })

  test("favourite, store review, filter, owner boundaries and deletion", async () => {
    const { game } = (await call("post").send(source)).body.data
    const path = "/" + game._id
    await call("patch", path).send({ favourite: true }).expect(200)
    const review = { version: 1, depth: 8, scores: Array(5).fill({ cp: 12 }) }
    await call("patch", path).send({ review }).expect(200)
    await call("patch", path)
      .send({ review: { ...review, scores: [] } })
      .expect(400)
    expect((await call("get", path)).body.data.review.scores).toHaveLength(5)
    expect((await call("get", "?search=theta&provider=pgn&favourite=true")).body.data.total).toBe(1)
    expect((await call("get", "?search=nobody")).body.data.total).toBe(0)
    expect((await call("get", "", other)).body.data.total).toBe(0)
    await call("get", path, other).expect(404)
    await call("patch", path, other).send({ favourite: false }).expect(404)
    await call("delete", path, other).expect(404)
    await call("delete", path).expect(200)
    await call("get", path).expect(404)
  })
})

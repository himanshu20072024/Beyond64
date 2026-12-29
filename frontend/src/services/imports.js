import { api } from "./api"

export const providers = { chesscom: "Chess.com", lichess: "Lichess", pgn: "PGN", fen: "FEN" }
export function manualSource(value) {
  const text = value.trim()
  if (!text || new TextEncoder().encode(text).length > 100000)
    throw Error("Provide up to 100 KB of PGN or FEN.")
  return { kind: /^[rnbqkpRNBQKP1-8]+\//.test(text) ? "fen" : "pgn", text }
}
export async function preview(source) {
  const { data } = await api.post("/imports/preview", source, { timeout: 24000 })
  return { game: data.data, source }
}
export const gameName = (game) =>
  game.provider === "fen" ? "FEN position" : game.white + " vs " + game.black
export const resultFor = (game, side) => {
  if (!side) return game.result
  if (game.result === "1/2-1/2") return "Draw"
  return (game.result === "1-0") === (side === "white") ? "Win" : "Loss"
}

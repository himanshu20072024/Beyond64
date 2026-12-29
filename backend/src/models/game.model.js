import mongoose from "mongoose"

const player = new mongoose.Schema({ id: String, username: String }, { _id: false })
const move = new mongoose.Schema(
  {
    from: String,
    to: String,
    color: String,
    san: String,
    promotion: String,
    captured: String,
  },
  { _id: false }
)
const schema = new mongoose.Schema({
  _id: String,
  players: { w: player, b: player },
  participants: [String],
  control: { minutes: Number, increment: Number },
  category: String,
  mode: String,
  type: String,
  rated: Boolean,
  moves: [move],
  pgn: String,
  fen: String,
  started: Date,
  ended: Date,
  score: String,
  reason: String,
  winner: String,
  changes: { w: Number, b: Number },
})
schema.index({ participants: 1, ended: -1 })
export const Game = mongoose.model("Game", schema)

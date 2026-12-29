import mongoose from "mongoose"
import { config } from "../constants.js"

const rating = { type: Number, default: config.INITIAL_RATING }
const count = { type: Number, default: 0 }
const schema = new mongoose.Schema(
  {
    username: { type: String, required: true },
    key: { type: String, unique: true, required: true },
    email: { type: String, unique: true, required: true, select: false },
    password: { type: String, required: true, select: false },
    fullName: { type: String, required: true },
    displayName: { type: String, required: true },
    avatar: { type: String, default: "mint" },
    bio: { type: String, default: "" },
    ratings: { bullet: rating, blitz: rating, rapid: rating },
    ratedGames: { bullet: count, blitz: count, rapid: count },
    stats: { wins: count, losses: count, draws: count, games: count },
  },
  { timestamps: true }
)
for (const speed of ["rapid", "blitz", "bullet"]) schema.index({ ["ratings." + speed]: -1, key: 1 })
export const User = mongoose.model("User", schema)

const sessions = new mongoose.Schema({
  _id: String,
  userId: { type: String, required: true, index: true },
  nonce: { type: String, required: true },
  expires: { type: Date, required: true, expires: 0 },
})
export const Session = mongoose.model("Session", sessions)

export function profile(user) {
  const { username, displayName, avatar, bio, createdAt, stats, ratings } = user
  return {
    id: String(user._id),
    username,
    displayName,
    avatar,
    bio,
    createdAt,
    stats,
    ratings,
    guest: false,
  }
}

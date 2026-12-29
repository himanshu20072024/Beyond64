import mongoose from "mongoose"

const evaluation = new mongoose.Schema(
  {
    cp: { type: Number, required: true },
    best: String,
    mate: Number,
  },
  { _id: false }
)

// Analysis records have no reference to the results writer or the rating pools.
const importedGame = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
    fingerprint: { type: String, required: true, immutable: true },
    provider: { type: String, enum: ["chesscom", "lichess", "pgn", "fen"], required: true },
    externalId: String,
    pool: String,
    white: String,
    black: String,
    whiteRating: Number,
    blackRating: Number,
    date: String,
    speed: String,
    control: String,
    result: String,
    rated: Boolean,
    initial: String,
    pgn: String,
    moveCount: Number,
    favourite: { type: Boolean, default: false },
    review: {
      type: new mongoose.Schema(
        {
          version: Number,
          depth: Number,
          scores: [evaluation],
          savedAt: Date,
        },
        { _id: false }
      ),
      default: undefined,
    },
  },
  { timestamps: true }
)
importedGame.index({ owner: 1, fingerprint: 1 }, { unique: true })
importedGame.index({ owner: 1, createdAt: -1, _id: -1 })
importedGame.index({ owner: 1, favourite: 1, createdAt: -1 })
export const ImportedGame = mongoose.model("ImportedGame", importedGame)

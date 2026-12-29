import { ApiError } from "../utils/ApiError.js"
import { failure } from "../utils/ApiResponse.js"

export function publicError(error) {
  if (error instanceof ApiError) return error
  if (error.code === 11000) return new ApiError(409, "Username or email already in use.")
  if (error.type === "entity.parse.failed") return new ApiError(400, "Invalid JSON.")
  if (error.type === "entity.too.large") return new ApiError(413, "Request too large.")
  console.error(JSON.stringify({ event: "internal_error", type: error.name }))
  return new ApiError(500, "Unexpected server error.")
}

export function handleError(error, req, res, next) {
  if (res.headersSent) return next(error)
  const { status, message } = publicError(error)
  res.status(status).json(failure(message))
}

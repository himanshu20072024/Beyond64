import { ApiError } from "../utils/ApiError.js"

export function parse(schema, input) {
  const result = schema.safeParse(input)
  if (result.success) return result.data
  const { path, message } = result.error.issues[0]
  throw new ApiError(400, [path.join("."), message].filter(Boolean).join(": "))
}

export const validate = (schema) => (req, res, next) => {
  req.body = parse(schema, req.body)
  next()
}

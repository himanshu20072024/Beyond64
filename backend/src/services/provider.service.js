import { ApiError, ensure } from "../utils/ApiError.js"

const userAgent = "Beyond64/1.0 (+https://github.com/himanshu20072024/Beyond64/issues)"
const maxBytes = 20 * 1024 * 1024

async function readLimited(response) {
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.byteLength
    ensure(size <= maxBytes, 413, "This archive is too large. Import a single PGN instead.")
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString("utf8")
}

// Separate queues let one provider cool down without stalling the other.
export function providerClient(origin, name) {
  let tail = Promise.resolve()
  let pausedUntil = 0
  let cacheBytes = 0
  const cache = new Map()
  const inFlight = new Map()

  function forget(key) {
    if (cache.has(key)) cacheBytes -= cache.get(key).bytes
    cache.delete(key)
  }
  async function download(url, accept, ttl, key) {
    ensure(Date.now() >= pausedUntil, 429, name + " is rate limiting requests. Try again later.")
    const signal = AbortSignal.timeout(15000)
    try {
      const previous = cache.get(key)
      const headers = { Accept: accept, "User-Agent": userAgent }
      if (previous?.etag) headers["If-None-Match"] = previous.etag
      const response = await fetch(url, { headers, signal, redirect: "error" })
      if (response.status === 304 && previous) {
        previous.expires = Date.now() + previous.maxAge
        return previous.text
      }
      if (!response.ok) {
        await response.body?.cancel()
        if (response.status === 429) {
          const retry = response.headers.get("retry-after")
          const delay = Number(retry) * 1000 || Date.parse(retry) - Date.now() || 0
          pausedUntil = Date.now() + Math.max(60000, delay)
          throw new ApiError(429, name + " is busy. Wait at least a minute before trying again.")
        }
        if ([400, 403, 404, 410].includes(response.status))
          throw new ApiError(404, name + " could not find that public player or game.")
        throw new ApiError(502, name + " is unavailable. Try again later.")
      }
      const text = await readLimited(response)
      const control = response.headers.get("cache-control") || ""
      const seconds = control.match(/\bmax-age=(\d+)/i)?.[1]
      forget(key)
      if (!/no-store|private/i.test(control)) {
        const bytes = text.length * 2
        const maxAge = /no-cache/i.test(control)
          ? 0
          : seconds === undefined
            ? ttl
            : Math.min(ttl, Number(seconds) * 1000)
        cache.set(key, {
          text,
          bytes,
          etag: response.headers.get("etag"),
          maxAge,
          expires: Date.now() + maxAge,
        })
        cacheBytes += bytes
        while (cache.size > 60 || cacheBytes > 32 * 1024 * 1024) forget(cache.keys().next().value)
      }
      return text
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(502, name + " did not return a usable response. Try again later.")
    }
  }
  return function request(path, accept = "application/json", ttl = 60000) {
    const url = new URL(path, origin)
    ensure(url.origin === origin, 400, "Unsupported provider.")
    const key = accept + url.href
    const cached = cache.get(key)
    if (cached?.expires > Date.now()) return Promise.resolve(cached.text)
    if (inFlight.has(key)) return inFlight.get(key)
    ensure(inFlight.size < 5, 429, "Too many queued requests. Try again shortly.")
    const task = tail
      .then(() => download(url, accept, ttl, key))
      .finally(() => inFlight.delete(key))
    inFlight.set(key, task)
    tail = task.catch(() => {})
    return task
  }
}

export function decode(text) {
  try {
    return JSON.parse(text)
  } catch {
    throw new ApiError(502, "Unexpected provider response.")
  }
}

export const PAGE_SIZE = 10
export const dateOf = (ms) => new Date(ms).toISOString().slice(0, 10)
export const complete = /^(1-0|0-1|1\/2-1\/2)$/
export const gameResult = (pgn) => pgn?.match(/^\[Result "([^"]+)"\]/m)?.[1]
export const timeLabel = (value) => {
  if (!value) return "Unknown"
  if (/^\d+(\+\d+)?$/.test(value)) {
    const [seconds, increment = "0"] = value.split("+")
    return +(Number(seconds) / 60).toFixed(2) + " + " + increment
  }
  const daily = value.match(/^1\/(\d+)$/)
  if (daily) return Number(daily[1]) / 86400 + " days/move"
  return String(value).slice(0, 32)
}

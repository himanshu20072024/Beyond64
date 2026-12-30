import { test, expect } from "@playwright/test"

test("Express hosts the built SPA, engine and socket on one origin", async ({ page }) => {
  const errors = []
  const sockets = []
  const requests = []
  page.on("websocket", (socket) => sockets.push(new URL(socket.url())))
  page.on("request", (request) => requests.push(new URL(request.url())))
  page.on("pageerror", (error) => errors.push(error.message))
  const response = await page.goto("/analysis")
  expect(response.headers()["content-security-policy"]).toContain(
    "connect-src 'self' " + new URL(page.url()).origin.replace(/^http/, "ws")
  )
  expect(response.headers()["content-security-policy"]).toContain("wasm-unsafe-eval")
  await expect(page.getByRole("status")).toContainText("1 online")
  await expect(page.getByText(/Best move ·/)).toBeVisible({ timeout: 15000 })
  await page.reload()
  await expect(page.getByText("Stockfish 19")).toBeVisible()
  await page.getByRole("button", { name: "Import Games" }).click()
  await page.getByLabel("PGN text or FEN position").fill("1. f3 e5 2. g4 Qh4# 0-1")
  await page.getByRole("button", { name: "Open in analysis" }).click()
  await page.getByRole("button", { name: "Run review" }).click()
  await expect(page.getByLabel("Evaluation graph")).toBeVisible({ timeout: 20000 })
  await expect(page.getByRole("button", { name: /g4 · Blunder/ })).toBeVisible()
  const origin = new URL(page.url())
  expect(sockets.some((url) => url.host === origin.host && url.pathname === "/socket.io/")).toBe(
    true
  )
  expect(requests.some((url) => url.pathname === "/api/v1/users/session")).toBe(true)
  expect(
    requests
      .filter((url) => url.protocol.startsWith("http"))
      .every((url) => url.origin === origin.origin)
  ).toBe(true)
  expect(errors).toEqual([])
})

test("Express serves nested UI routes and WASM without masking missing assets or APIs", async ({
  request,
}) => {
  const headers = { Accept: "text/html" }
  for (const path of ["/profile/PlayerOne", "/analysis/example-game", "/rooms"]) {
    const response = await request.get(path, { headers })
    expect(response.status()).toBe(200)
    expect(response.headers()["content-type"]).toContain("text/html")
    expect(await response.text()).toContain('id="root"')
  }
  for (const path of ["/api/v1/missing", "/engine/missing", "/assets/missing", "/unknown.js"]) {
    const response = await request.get(path, { headers })
    expect(response.status()).toBe(404)
    expect(response.headers()["content-type"]).toContain("application/json")
  }
  const wasm = await request.head("/engine/stockfish-19-lite-single.wasm")
  expect(wasm.status()).toBe(200)
  expect(wasm.headers()["content-type"]).toContain("application/wasm")
})

test("health probes can use HEAD without opening origin checks on other requests", async ({
  request,
}) => {
  const probe = await request.head("/api/v1/health")
  expect(probe.status()).toBe(200)
  expect(probe.headers()["cache-control"]).toBe("no-store")
  expect(
    (
      await request.head("/api/v1/health", { headers: { Origin: "https://untrusted.invalid" } })
    ).status()
  ).toBe(403)
  expect((await request.head("/api/v1/users/session")).status()).toBe(403)
  expect((await request.post("/api/v1/health")).status()).toBe(403)
})

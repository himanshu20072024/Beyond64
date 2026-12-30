import { test, expect } from "@playwright/test"

const meter = (page) => page.getByRole("meter", { name: "White evaluation" })
async function load(page, input) {
  await page.getByLabel("FEN or PGN").fill(input)
  await page.getByRole("button", { name: "Import position" }).click()
  await expect(page.getByLabel("FEN or PGN")).toHaveValue("")
}
async function layout(page, width) {
  const bar = await meter(page).boundingBox()
  const board = await page.locator(".board").boundingBox()
  expect(bar.width).toBe(width)
  expect(bar.height).toBe(board.height)
  expect(bar.y).toBe(board.y)
  expect(board.x - bar.x - bar.width).toBe(8)
  expect(Math.abs(board.height - board.width)).toBeLessThan(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect(page.locator(".panel [role=meter]")).toHaveCount(0)
}

test("the same Stockfish worker handles both signs, forced mates, terminal states and flips", async ({
  page,
}, info) => {
  let workers = 0
  page.on("worker", (w) => {
    if (w.url().includes("stockfish")) workers++
  })
  await page.addInitScript(() => {
    window.searches = 0
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (...args) {
      if (String(args[0]).startsWith("go depth")) window.searches++
      return post.apply(this, args)
    }
  })
  await page.goto("/analysis")
  await page.getByRole("combobox", { name: "Depth", exact: true }).selectOption("8")
  const bar = meter(page)
  const fill = page.locator(".evaluation-white")
  await layout(page, 26)
  await expect(fill).toHaveCSS("transition-duration", "0.3s")
  await load(page, "6k1/5ppp/8/8/8/8/5PPP/R5K1 b - - 0 1")
  await expect(page.getByText(/Best move ·/)).toBeVisible({ timeout: 15000 })
  await expect(bar).toHaveText(/^\+\d+\.\d$/)
  expect(Number(await bar.getAttribute("aria-valuenow"))).toBeGreaterThan(50)
  await expect(fill).toHaveCSS("transform-origin", /px (?!0px)\d+(\.\d+)?px$/)
  const searches = await page.evaluate(() => window.searches)
  const value = await bar.textContent()
  await page.getByTitle("Flip board").click()
  await expect(fill).toHaveCSS("transform-origin", "13px 0px")
  await expect(bar).toHaveText(value)
  expect(await page.evaluate(() => window.searches)).toBe(searches)
  await layout(page, 26)
  await load(page, "r5k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1")
  await expect(page.getByText(/Best move ·/)).toBeVisible()
  await expect(bar).toHaveText(/^-\d+\.\d$/)
  expect(Number(await bar.getAttribute("aria-valuenow"))).toBeLessThan(50)
  await load(page, "7k/8/5KQ1/8/8/8/8/8 w - - 0 1")
  await expect(bar).toHaveText("M1")
  await expect(page.getByText(/Best move ·/)).toBeVisible()
  const beforeMate = await page.evaluate(() => window.searches)
  await page.getByLabel("g6 White queen").click()
  await page.getByLabel("g7 empty").click()
  await expect(bar).toHaveText("Checkmate")
  await expect(bar).toHaveAttribute("aria-valuenow", "100")
  await expect(page.getByText(/Mate 0/)).toHaveCount(0)
  await page.getByTitle("Previous").click()
  await expect(bar).toHaveText("M1")
  expect(await page.evaluate(() => window.searches)).toBe(beforeMate)
  await load(page, "8/8/8/8/8/5kq1/8/7K b - - 0 1")
  await expect(bar).toHaveText("-M1")
  await load(page, "7k/5K2/6Q1/8/8/8/8/8 b - - 0 1")
  await expect(bar).toHaveAttribute("aria-valuetext", /Stalemate/)
  await expect(bar).toHaveAttribute("aria-valuenow", "50")
  await expect(bar).toHaveText("0.0")
  expect(workers).toBe(1)
  for (const width of [1440, 1081, 831, 830, 390, 320]) {
    await page.setViewportSize({ width, height: 820 })
    await layout(page, width > 830 ? 26 : 18)
  }
  await page.screenshot({ path: info.outputPath("mobile-meter.png") })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await expect(fill).toHaveCSS("transition-duration", "0s")
})

test("review uses the selected post-move score and animates without new engine searches", async ({
  page,
}) => {
  let workers = 0
  page.on("worker", (w) => {
    if (w.url().includes("stockfish")) workers++
  })
  await page.goto("/analysis")
  await load(page, "1. f3 e5 2. g4 Qh4# 0-1")
  const bar = meter(page)
  await expect(bar).toHaveAttribute("aria-valuetext", "Checkmate · Black wins")
  await expect(bar).toHaveAttribute("aria-valuenow", "0")
  await page.getByRole("button", { name: "Run review" }).click()
  const graph = page.getByLabel("Evaluation graph")
  await expect(graph).toHaveValue("4", { timeout: 20000 })
  const count = workers
  await graph.press("ArrowLeft")
  await expect(graph).toHaveValue("3")
  await expect(bar).toHaveText("-M1")
  await expect(page.locator(".eval-graph b")).toHaveText("-M1")
  await page.evaluate(() => {
    window.changes = []
    document.addEventListener("transitionend", (e) => {
      if (e.target.matches(".evaluation-white")) window.changes.push(e.elapsedTime)
    })
  })
  await page.getByTitle("Start", { exact: true }).click()
  await expect(graph).toHaveValue("0")
  await expect.poll(() => page.evaluate(() => window.changes)).toContain(0.3)
  await page.locator(".moves button").last().click()
  await expect(bar).toHaveText("Checkmate")
  await expect(graph).toHaveValue("4")
  expect(workers).toBe(count)
  await page.setViewportSize({ width: 390, height: 844 })
  await layout(page, 18)
  await page.getByText("Analyze current position").click()
  await page.getByTitle("Previous").click()
  await expect(page.getByText(/Best move · d8h4/)).toBeVisible()
  await expect(bar).toHaveText("-M1")
  await expect(page.getByLabel("MultiPV")).toBeVisible()
})

test("a delayed search cannot publish scores or arrows for superseded positions", async ({
  page,
}) => {
  // Control UCI delivery to reproduce a slow previous search deterministically.
  await page.addInitScript(() => {
    window.requests = []
    window.Worker = class {
      constructor() {
        window.reply = (data) => this.onmessage?.({ data })
      }
      postMessage(text) {
        window.requests.push(text)
      }
      terminate() {
        window.requests.push("closed")
      }
    }
  })
  await page.goto("/analysis")
  await expect.poll(() => page.evaluate(() => window.requests)).toContain("uci")
  await page.evaluate(() => {
    window.reply("uciok")
    window.reply("readyok")
  })
  await load(page, "1. f3 e5 2. g4 0-1")
  await page.getByTitle("Previous").click()
  await page.getByTitle("End", { exact: true }).click()
  await expect(page.getByText("3 / 3")).toBeVisible()
  await page.evaluate(() => {
    window.reply("info depth 8 score cp 456 pv e2e4")
    window.reply("bestmove e2e4")
  })
  const requests = await page.evaluate(() => window.requests)
  expect(requests.filter((c) => c === "stop")).toHaveLength(1)
  expect(requests.filter((c) => c.startsWith("go "))).toHaveLength(2)
  expect(requests.at(-2)).toContain(" b KQkq ")
  await expect(meter(page)).toHaveText("…")
  await expect(page.locator(".arrow")).toHaveCount(0)
  await page.evaluate(() => {
    window.reply("info depth 12 score mate 1 pv d8h4")
    window.reply("bestmove d8h4")
  })
  await expect(meter(page)).toHaveText("-M1")
  await expect(page.getByText(/Best move · d8h4/)).toBeVisible()
  await page.getByRole("button", { name: "Import Games" }).click()
  await expect.poll(() => page.evaluate(() => window.requests.at(-1))).toBe("closed")
})

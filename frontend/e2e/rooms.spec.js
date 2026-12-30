import { test, expect } from "@playwright/test"

async function openRoom(browser, hasTouch = false) {
  const context = await browser.newContext()
  const host = await context.newPage()
  const mobile = await browser.newContext({ hasTouch, viewport: { width: 390, height: 844 } })
  const opponent = await mobile.newPage()
  const watcher = await browser.newPage()
  await host.goto("/rooms")
  await host.getByLabel("Room name").fill("Night game")
  await host.getByLabel("Player password").fill("player-key")
  await host.getByLabel("Spectator password").fill("watch-key")
  await host.getByLabel("Preferred colour").selectOption("w")
  await host.getByText("Create private room").click()
  await expect(host.getByText(/Waiting for an opponent/)).toBeVisible()
  const id = await host.getByTitle("Copy room ID").textContent()
  for (const page of [watcher, opponent]) {
    await page.goto("/rooms")
    await page.getByText("Enter Room").click()
    await page.getByLabel("Room ID").fill(id)
    await page.getByLabel("Room password").fill(page === watcher ? "watch-key" : "player-key")
    await page.getByText("Join room").click()
    await expect(page.getByText("Night game")).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    ).toBeTruthy()
  }
  return { context, host, opponent, watcher }
}

test("independent sessions create, join and watch a private room", async ({ browser }, info) => {
  const { context, host, opponent, watcher } = await openRoom(browser)
  await expect(host.locator("time")).toHaveCount(2)
  await host.getByTitle("Enable move sounds").click()
  await expect(host.getByTitle("Mute moves")).toBeVisible()
  await host.screenshot({ path: info.outputPath("match.png"), fullPage: true })
  await opponent.screenshot({ path: info.outputPath("mobile-match.png"), fullPage: true })
  const square = (page, name) => page.locator('[data-square="' + name + '"]')
  await expect(host.getByText("Stockfish 19")).toHaveCount(0)
  for (const page of [host, opponent, watcher]) {
    await expect(page.getByRole("meter")).toHaveCount(0)
    await expect(page.locator(".arrow")).toHaveCount(0)
  }
  const tab = await host.context().newPage()
  await tab.goto("/analysis")
  await expect(tab.getByText("Analysis paused")).toBeVisible()
  await tab.close()
  await square(host, "e2").click()
  await square(host, "e4").click()
  await expect(watcher.getByText("e4", { exact: true })).toBeVisible()
  await expect(watcher.getByText("Resign")).toHaveCount(0)
  await opponent.reload()
  await expect(opponent.getByText("Your move")).toBeVisible()
  await square(opponent, "e7").dragTo(square(opponent, "e5"))
  await expect(host.getByText("e5", { exact: true })).toBeVisible()
  for (const page of [host, opponent, watcher]) {
    await expect(square(page, "e4")).toHaveCSS("background-color", "rgb(238, 238, 210)")
    await expect(square(page, "e5")).toHaveCSS("background-color", "rgb(185, 202, 82)")
  }
  await host.getByText("Offer draw").click()
  await opponent.getByText("Accept draw").click()
  await expect(watcher.getByRole("dialog")).toContainText("Draw by agreement")
  for (const page of [host, opponent, watcher]) {
    await expect(page.locator(".evaluation-meter")).toHaveAttribute("aria-valuenow", "50")
  }
  await watcher.getByRole("dialog").getByText("Close").click()
  const bar = watcher.getByRole("meter")
  await expect(bar).toHaveText("0.0")
  await watcher.getByTitle("Previous move").click()
  await expect(bar).toHaveAttribute("aria-busy", "false", { timeout: 15000 })
  await expect(bar).not.toHaveAttribute("aria-valuetext", /Draw/)
  await watcher.getByTitle("Flip board").click()
  await expect(bar).toHaveAttribute("data-flipped", "true")
  const board = await watcher.locator(".board").boundingBox()
  const bounds = await bar.boundingBox()
  expect(bounds.height).toBe(board.height)
  expect(bounds.y).toBe(board.y)
  expect(board.x - bounds.x - bounds.width).toBe(8)
  const modal = opponent.getByRole("dialog")
  await expect(modal.locator(".result-grades")).toBeVisible({ timeout: 20000 })
  await modal.getByText("Game Review").click()
  await opponent.getByRole("button", { name: "Start Review" }).click()
  await expect(square(opponent, "e4").locator(".grade-marker")).toBeVisible()
  await expect(opponent.locator(".review-note p")).toHaveCount(4)
  await opponent.keyboard.press("End")
  await expect(opponent.getByLabel("Evaluation graph")).toHaveValue("2")
  await expect(square(opponent, "e5").locator(".grade-marker")).toBeVisible()
  await opponent.keyboard.press("ArrowLeft")
  await expect(opponent.getByLabel("Evaluation graph")).toHaveValue("1")
  expect(
    await opponent.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  ).toBeTruthy()
  await Promise.all([context.close(), opponent.context().close(), watcher.close()])
})

test("two players and a spectator can rewind independently as moves and clocks continue", async ({
  browser,
}, info) => {
  const { context, host, opponent, watcher } = await openRoom(browser)
  const everyone = [host, opponent, watcher]
  const square = (page, name) => page.locator('[data-square="' + name + '"]')
  const play = async (page, from, to) => {
    await expect(page.getByText("Your move")).toBeVisible()
    await square(page, from).click()
    await square(page, to).click()
  }
  for (const page of everyone) {
    await page.evaluate(() => {
      window.slides = []
      document.addEventListener("animationstart", (event) => {
        if (event.animationName === "piece-slide")
          window.slides.push(event.target.closest(".square").dataset.square)
      })
    })
  }
  await play(host, "e2", "e4")
  for (const page of everyone) {
    await expect.poll(() => page.evaluate(() => window.slides)).toEqual(["e4"])
  }
  await play(opponent, "a7", "a6")
  await expect(watcher.getByRole("button", { name: "a6", exact: true })).toBeVisible()
  await watcher.getByTitle("First position").click()
  await opponent.getByRole("button", { name: "e4", exact: true }).click()
  await play(host, "e4", "e5")
  await expect(opponent.getByText("1 new move", { exact: false })).toBeVisible()
  await expect(opponent.getByLabel("e4 White pawn")).toBeVisible()
  await expect(watcher.getByLabel("e2 White pawn")).toBeVisible()
  const blackClock = opponent.locator('[data-side="b"] time')
  const before = await blackClock.textContent()
  await square(opponent, "d7").click()
  await expect(square(opponent, "d7")).toHaveAttribute("aria-pressed", "false")
  await square(opponent, "d5").click()
  await expect(blackClock).not.toHaveText(before)
  await expect(host.getByText("Black to move")).toBeVisible()
  await expect(opponent.locator(".arrow")).toHaveCount(0)
  await opponent.getByRole("button", { name: "Return to Live" }).click()
  await expect(opponent.getByLabel("e5 White pawn")).toBeVisible()
  await square(opponent, "d7").dragTo(square(opponent, "d5"))
  await expect
    .poll(() => host.evaluate(() => window.slides.filter((s) => s === "d5").length))
    .toBe(1)
  await play(host, "e5", "d6")
  await expect(opponent.getByText(/Black Pawn on d5 .*en passant to d6/)).toBeVisible()
  expect(await opponent.evaluate(() => window.slides.filter((s) => s === "d5"))).toEqual([])
  await expect(watcher.getByText(/3 new moves/)).toBeVisible()
  await expect(watcher.locator(".captured-group")).toHaveCount(0)
  await watcher.getByTitle("Latest move").click()
  await opponent.reload()
  for (const page of everyone) {
    await expect(page.getByLabel("White leads by 1")).toBeVisible()
    await expect(page.getByLabel("1 Black Pawn", { exact: true })).toBeVisible()
    await expect(page.getByLabel("d5 empty")).toBeVisible()
    await expect(page.locator(".moves button[aria-pressed=true]")).toHaveText("exd6")
  }
  await play(opponent, "g8", "f6")
  await play(host, "d6", "c7")
  await expect(opponent.getByLabel("2 Black Pawns")).toBeVisible()
  await expect(opponent.getByLabel("White leads by 2")).toBeVisible()
  await play(opponent, "d8", "c7")
  await expect(watcher.getByText("Black Queen captured White Pawn on c7.")).toBeVisible()
  await watcher.keyboard.press("ArrowLeft")
  await expect(watcher.getByLabel("White leads by 2")).toBeVisible()
  await expect(watcher.locator('[data-side="b"] .captured-group')).toHaveCount(0)
  await watcher.getByTitle("Previous move").click()
  await expect(watcher.getByLabel("White leads by 1")).toBeVisible()
  await watcher.getByTitle("Next move").click()
  await watcher.keyboard.press("ArrowRight")
  await expect(watcher.getByText("Return to Live")).toHaveCount(0)
  await expect(watcher.getByLabel("1 White Pawn", { exact: true })).toBeVisible()
  await play(host, "g1", "f3")
  await play(opponent, "b8", "c6")
  await play(host, "f1", "e2")
  await play(opponent, "e7", "e6")
  await play(host, "e1", "g1")
  await expect
    .poll(() => watcher.evaluate(() => window.slides.slice(-2).sort()))
    .toEqual(["f1", "g1"])
  for (const page of everyone) {
    await expect(page.getByLabel("f1 White rook")).toBeVisible()
    await expect(page.locator(".moves button[aria-pressed=true]")).toHaveText("O-O")
    expect(
      await page
        .locator(".moves")
        .evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight)
    ).toBeLessThan(2)
    await expect(page.getByText("Stockfish 19")).toHaveCount(0)
  }
  await opponent.getByTitle("Flip board").click()
  await opponent.getByTitle("Previous move").click()
  await expect(opponent.getByLabel("e1 White king")).toBeVisible()
  await expect(opponent.getByLabel("h1 White rook")).toBeVisible()
  expect(
    await opponent.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  ).toBeTruthy()
  await expect(opponent.locator(".travelling")).toHaveCount(0)
  await host.screenshot({ path: info.outputPath("live.png"), fullPage: true })
  await opponent.screenshot({ path: info.outputPath("rewind.png"), fullPage: true })
  await Promise.all([context.close(), opponent.context().close(), watcher.close()])
})

const tile = (page, square) => page.locator('[data-square="' + square + '"]')
async function enter(page, from, to) {
  await tile(page, from).click()
  await tile(page, to).click()
}
async function live(page, from, to) {
  await expect(page.getByText("Your move")).toBeVisible()
  await enter(page, from, to)
}

test("five private premoves follow replies once each, including castling and a projected rook drag", async ({
  browser,
}, info) => {
  const { context, host, opponent, watcher } = await openRoom(browser, true)
  const strip = opponent.locator(".premove-strip")
  await opponent.evaluate(() => {
    window.commands = []
    const send = WebSocket.prototype.send
    WebSocket.prototype.send = function (data) {
      if (typeof data === "string" && data.includes('"game:act"')) window.commands.push(data)
      return send.call(this, data)
    }
  })
  await enter(watcher, "e7", "e5")
  await expect(watcher.locator(".premove")).toHaveCount(0)
  await enter(opponent, "e7", "e5")
  await expect(strip).toContainText("1/5")
  await tile(opponent, "a3").click({ button: "right" })
  await expect(strip).toHaveCount(0)
  await enter(opponent, "a7", "a6")
  await opponent.keyboard.press("Escape")
  await expect(strip).toHaveCount(0)
  await tile(opponent, "a7").tap()
  await tile(opponent, "a6").tap()
  await opponent.getByLabel("Cancel premoves").tap()
  await expect(strip).toHaveCount(0)
  await tile(opponent, "e7").dragTo(tile(opponent, "e5"))
  await enter(opponent, "g8", "f6")
  await enter(opponent, "f8", "c5")
  await enter(opponent, "e8", "g8")
  await tile(opponent, "f8").dragTo(tile(opponent, "e8"))
  await enter(opponent, "b7", "b6")
  await expect(strip).toContainText("5/5")
  await expect(strip.locator("li")).toHaveText(["e7–e5", "g8–f6", "f8–c5", "e8–g8", "f8–e8"])
  await expect(tile(opponent, "e7")).toHaveClass(/premove/)
  await expect(tile(opponent, "e5")).toHaveClass(/premove/)
  await expect(opponent.getByLabel("e7 Black pawn")).toBeVisible()
  expect(await opponent.evaluate(() => window.commands)).toEqual([])
  for (const page of [host, watcher]) {
    await expect(
      page.locator(".premove, .premove-strip, .planned-piece, .moves button")
    ).toHaveCount(0)
  }
  expect(await opponent.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
    true
  )
  await opponent.screenshot({ path: info.outputPath("queue.png") })
  await opponent.getByTitle("Flip board").click()
  await expect(tile(opponent, "g8").locator(".premove-number")).toHaveText("4")
  await host.getByText("Offer draw").click()
  await expect(opponent.getByText("Accept draw")).toBeVisible()
  for (const [from, to, response] of [
    ["e2", "e4", "e5"],
    ["b1", "c3", "Nf6"],
    ["d2", "d3", "Bc5"],
    ["g1", "f3", "O-O"],
    ["a2", "a3", "Re8"],
  ]) {
    await live(host, from, to)
    await expect(watcher.locator(".moves button").last()).toHaveText(response)
  }
  await expect(strip).toHaveCount(0)
  await expect(host.locator(".moves button")).toHaveCount(10)
  const commands = await opponent.evaluate(() => window.commands)
  expect(commands).toHaveLength(5)
  expect(commands.every((c) => c.includes('"premove":true'))).toBeTruthy()
  await Promise.all([context.close(), opponent.context().close(), watcher.close()])
})

test("premove en passant works and a failed capture clears the rest of the queue", async ({
  browser,
}) => {
  const { context, host, opponent, watcher } = await openRoom(browser)
  await live(host, "e2", "e4")
  await live(opponent, "a7", "a6")
  await live(host, "e4", "e5")
  await expect(host.getByText("Black to move")).toBeVisible()
  await enter(host, "e5", "d6")
  await enter(host, "d6", "e7")
  await enter(host, "g1", "f3")
  await expect(host.locator(".premove-strip")).toContainText("3/5")
  await live(opponent, "d7", "d5")
  await expect(watcher.getByText(/en passant to d6/)).toBeVisible()
  await expect(host.locator(".premove-strip")).toContainText("2/5")
  await live(opponent, "e7", "e6")
  await expect(host.getByText(/is no longer legal/)).toBeVisible()
  await expect(host.locator(".premove-strip")).toHaveCount(0)
  await expect(host.getByText("Your move")).toBeVisible()
  await live(host, "a2", "a3")
  await live(opponent, "b7", "b6")
  await expect(host.getByText("Your move")).toBeVisible()
  await expect(host.getByLabel("g1 White knight")).toBeVisible()
  await Promise.all([context.close(), opponent.context().close(), watcher.close()])
})

test("premove settings persist, and history, disconnect and checkmate clear private plans", async ({
  browser,
}) => {
  const { context, host, opponent, watcher } = await openRoom(browser)
  const settings = await opponent.context().newPage()
  await settings.goto("/settings")
  const options = [
    "Enable Premoves",
    "Allow Multiple Premoves",
    "Auto Queen Promotion",
    "Show Premove Highlights",
  ]
  for (const name of options) {
    await expect(settings.getByLabel(name)).toBeChecked()
    await settings.getByLabel(name).uncheck()
  }
  await settings.reload()
  for (const name of options) await expect(settings.getByLabel(name)).not.toBeChecked()
  await enter(opponent, "e7", "e5")
  const strip = opponent.locator(".premove-strip")
  await expect(strip).toHaveCount(0)
  await settings.getByLabel("Enable Premoves").check()
  await enter(opponent, "e7", "e5")
  await enter(opponent, "b8", "c6")
  await expect(strip).toContainText("1/1")
  await expect(strip.locator("li")).toHaveCount(1)
  await expect(opponent.locator(".premove")).toHaveCount(0)
  await settings.close()
  await opponent.evaluate(async () => {
    const { socket } = await import("/src/services/socket.js")
    socket.disconnect()
  })
  await expect(strip).toHaveCount(0)
  await opponent.evaluate(async () => {
    const { socket } = await import("/src/services/socket.js")
    socket.connect()
  })
  await live(host, "f2", "f3")
  await expect(opponent.getByText("Your move")).toBeVisible()
  await live(opponent, "e7", "e5")
  await expect(opponent.getByText("White to move")).toBeVisible()
  await enter(opponent, "d8", "h4")
  await expect(strip).toHaveCount(1)
  await opponent.getByTitle("First position").click()
  await expect(strip).toHaveCount(0)
  await enter(opponent, "a7", "a5")
  await expect(strip).toHaveCount(0)
  await opponent.getByText("Return to Live").click()
  await live(host, "g2", "g4")
  await expect(host.getByText("Black to move")).toBeVisible()
  await enter(host, "a2", "a4")
  await expect(host.locator(".premove-strip")).toHaveCount(1)
  await live(opponent, "d8", "h4")
  await expect(host.getByRole("dialog")).toContainText("Checkmate")
  await expect(host.locator(".premove-strip, .premove")).toHaveCount(0)
  await expect(watcher.locator(".moves button")).toHaveCount(4)
  await Promise.all([context.close(), opponent.context().close(), watcher.close()])
})

test("premove promotions support a preselected knight and automatic queen", async ({ browser }) => {
  const { context, host, opponent, watcher } = await openRoom(browser)
  const settings = await context.newPage()
  await settings.goto("/settings")
  await settings.getByLabel("Auto Queen Promotion").uncheck()
  await settings.close()
  for (const [from, to, reply, end] of [
    ["a2", "a4", "h7", "h5"],
    ["a4", "a5", "h5", "h4"],
    ["a5", "a6", "h4", "h3"],
  ]) {
    await live(host, from, to)
    await live(opponent, reply, end)
  }
  await live(host, "a6", "b7")
  await expect(host.getByText("Black to move")).toBeVisible()
  await enter(host, "b7", "a8")
  await host.getByRole("button", { name: "knight", exact: true }).click()
  await expect(host.locator(".premove-strip")).toContainText("b7–a8=N")
  await live(opponent, "h3", "g2")
  await expect(watcher.getByLabel("a8 White knight")).toBeVisible()
  await live(opponent, "b8", "c6")
  await expect(opponent.getByText("White to move")).toBeVisible()
  await enter(opponent, "g2", "h1")
  await expect(opponent.locator(".premove-strip")).toContainText("g2–h1=Q")
  await live(host, "b2", "b3")
  await expect(watcher.getByLabel("h1 Black queen")).toBeVisible()
  await expect(watcher.locator(".moves button").last()).toHaveText("gxh1=Q")
  await Promise.all([context.close(), opponent.context().close(), watcher.close()])
})

test("a premove can recapture on an occupied square but cannot ignore a check", async ({
  browser,
}) => {
  const { context, host, opponent, watcher } = await openRoom(browser)
  await live(host, "e2", "e4")
  await live(opponent, "d7", "d5")
  await live(host, "e4", "d5")
  await expect(host.getByText("Black to move")).toBeVisible()
  await enter(host, "d2", "d4")
  await enter(host, "g1", "f3")
  await live(opponent, "d8", "d5")
  await expect(watcher.locator(".moves button").last()).toHaveText("d4")
  await live(opponent, "d5", "e4")
  await expect(host.getByText(/is no longer legal/)).toBeVisible()
  await expect(host.locator(".moves button").last()).toHaveText("Qe4+")
  await expect(tile(host, "e1")).toHaveClass(/check/)
  await live(host, "f1", "e2")
  await live(opponent, "e4", "d4")
  await live(host, "c2", "c3")
  await expect(host.getByText("Black to move")).toBeVisible()
  await enter(host, "e2", "d1")
  await expect(host.locator(".premove-strip")).toContainText("e2–d1")
  await live(opponent, "d4", "d1")
  await expect(watcher.locator(".moves button").last()).toHaveText("Bxd1")
  await expect(host.getByLabel("d1 White bishop")).toBeVisible()
  await Promise.all([context.close(), opponent.context().close(), watcher.close()])
})

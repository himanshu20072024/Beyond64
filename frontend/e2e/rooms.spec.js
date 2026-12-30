import { test, expect } from "@playwright/test"

async function openRoom(browser) {
  const context = await browser.newContext()
  const host = await context.newPage()
  const opponent = await browser.newPage({ viewport: { width: 390, height: 844 } })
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
  await Promise.all([context.close(), opponent.close(), watcher.close()])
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
  await Promise.all([context.close(), opponent.close(), watcher.close()])
})

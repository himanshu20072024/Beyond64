import { test, expect } from "@playwright/test"

async function listen(page) {
  await page.addInitScript(() => {
    window.motion = []
    document.addEventListener("animationstart", (event) => {
      const square = event.target.closest("[data-square]")
      if (square)
        window.motion.push([
          square.dataset.square,
          event.animationName,
          getComputedStyle(event.target).animationDuration,
        ])
    })
  })
}

const square = (page, s) => page.locator('[data-square="' + s + '"]')
const animations = (page) => page.evaluate(() => window.motion)
const painted = (page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
  )
const button = (page, name) => page.getByRole("button", { name, exact: true })

test("speed persists, drop does not play twice and reduced motion suppresses travel", async ({
  page,
}) => {
  await listen(page)
  await page.goto("/settings")
  const speed = page.getByLabel("Animation speed")
  await expect(speed).toHaveValue("Normal")
  for (const [setting, duration] of [
    ["Fast", "0.11s"],
    ["Slow", "0.36s"],
    ["Off", null],
    ["Normal", "0.2s"],
  ]) {
    await speed.selectOption(setting)
    await page.goto("/")
    await square(page, "d2").click()
    await square(page, "d4").click()
    await expect(page.getByLabel("d4 White pawn")).toBeVisible()
    await painted(page)
    if (duration)
      await expect.poll(() => animations(page)).toEqual([["d4", "piece-slide", duration]])
    else expect(await animations(page)).toEqual([])
    await page.goto("/settings")
    await expect(speed).toHaveValue(setting)
  }
  await page.goto("/")
  await square(page, "d2").dragTo(square(page, "d4"))
  await expect(page.getByLabel("d4 White pawn")).toBeVisible()
  await painted(page)
  expect(await animations(page)).toEqual([])
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.getByTitle("Undo practice move").click()
  await square(page, "d2").click()
  await square(page, "d3").click()
  await expect(page.getByLabel("d3 White pawn")).toBeVisible()
  await painted(page)
  expect(await animations(page)).toEqual([])
})

test("analysis plays a capture promotion, fades the victim and travels backwards", async ({
  page,
}) => {
  await listen(page)
  await page.goto("/analysis")
  await page.getByLabel("FEN or PGN").fill("1r5k/P7/8/8/8/8/8/7K w - - 0 1")
  await page.getByText("Import position").click()
  await expect(page.getByLabel("Black leads by 4")).toBeVisible()
  await square(page, "a7").click()
  await square(page, "b8").click()
  await button(page, "knight").click()
  await expect(page.getByLabel("b8 White knight")).toBeVisible()
  await expect(page.getByLabel("White leads by 3")).toBeVisible()
  await expect(page.getByText("White Pawn captured Black Rook on b8.")).toBeVisible()
  await expect
    .poll(() => animations(page))
    .toEqual(
      expect.arrayContaining([
        ["b8", "piece-out", "0.2s"],
        ["b8", "promotion-in", "0.2s"],
      ])
    )
  await page.getByTitle("Previous", { exact: true }).click()
  await expect(page.getByLabel("b8 Black rook")).toBeVisible()
  await expect.poll(() => animations(page)).toContainEqual(["a7", "piece-slide", "0.2s"])
  await page.getByTitle("Flip board").click()
  await page.getByTitle("Next", { exact: true }).click()
  await expect(page.getByLabel("b8 White knight")).toBeVisible()
  await expect(page.locator(".piece-ghost, .moving-pawn")).toHaveCount(0)
})

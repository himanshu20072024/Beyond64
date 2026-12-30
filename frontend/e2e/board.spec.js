import { test, expect } from "@playwright/test"

const square = (page, name) => page.locator(`[data-square="${name}"]`)
const background = (page, name, hex) => {
  const rgb = hex.match(/../g).map((pair) => parseInt(pair, 16))
  return expect(square(page, name)).toHaveCSS("background-color", `rgb(${rgb.join(", ")})`)
}

for (const flipped of [false, true]) {
  test(`practice colors with ${flipped ? "Black on mobile" : "White on desktop"} at the bottom`, async ({
    page,
  }) => {
    if (flipped) await page.setViewportSize({ width: 360, height: 800 })
    await page.goto("/")
    await page.getByTitle("Reset practice board").click()
    if (flipped) await page.getByTitle("Flip practice board").click()
    await expect(page.locator(".square").first()).toHaveAttribute(
      "data-square",
      flipped ? "h1" : "a8"
    )
    await background(page, "e2", "EEEED2")
    await background(page, "e7", "769656")
    await square(page, "e2").click()
    await background(page, "e2", "EAC54F")
    await expect(square(page, "e4")).toHaveClass(/hint/)
    await background(page, "e4", "EEEED2")
    await square(page, "e4").click()
    await background(page, "e2", "F5E77C")
    await background(page, "e4", "F5E77C")
    await square(page, "e7").click()
    await square(page, "e5").click()
    await background(page, "e7", "B9CA52")
    await background(page, "e5", "B9CA52")
    await background(page, "e4", "EEEED2")
    await expect(page.locator(".grade-marker")).toHaveCount(0)
    await square(page, "d2").click()
    await square(page, "d4").click()
    await background(page, "e5", "769656")
    await square(page, "e5").click()
    await expect(square(page, "d4")).toHaveClass(/capture/)
    await background(page, "d4", "B9CA52")
  })
}

test("custom themes retain their base colors after moves", async ({ page }) => {
  for (const [theme, dark] of [
    ["ocean", "527796"],
    ["walnut", "997358"],
  ]) {
    await page.goto("/settings")
    await page.getByLabel("Board colour").selectOption(theme)
    await page.goto("/")
    await background(page, "c5", "B9CA52")
    await page.getByTitle("Reset practice board").click()
    await background(page, "c5", dark)
    await background(page, "e4", "E3E3CB")
  }
})

test("review grades accent the last move without replacing check or tile colors", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/analysis")
  await page.getByLabel("FEN or PGN").fill("1. f3 e5 2. g4 Qh4# 0-1")
  await page.getByText("Import position").click()
  await expect(page.getByLabel("h4 Black queen")).toBeVisible()
  await background(page, "h4", "B9CA52")
  await background(page, "e1", "E57373")
  await page.getByRole("button", { name: "Run review" }).click()
  const marker = square(page, "h4").locator(".grade-marker")
  await expect(marker).toBeVisible({ timeout: 20000 })
  const color = await page.locator(".review-note b").evaluate((el) => getComputedStyle(el).color)
  await expect(marker).toHaveCSS("background-color", color)
  await page.getByTitle("Flip board").click()
  await background(page, "h4", "B9CA52")
  await page.locator(".board").screenshot({ path: info.outputPath("review-check.png") })
  await square(page, "e1").click()
  await expect(square(page, "e1")).toHaveAttribute("aria-pressed", "true")
  await background(page, "e1", "E57373")
  await page.getByTitle("Start", { exact: true }).click()
  await background(page, "h4", "769656")
  await expect(page.locator(".grade-marker")).toHaveCount(0)
})

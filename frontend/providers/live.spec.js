import { test, expect } from "@playwright/test"

const button = (page, name) => page.getByRole("button", { name, exact: true })

for (const [provider, username] of [
  ["Chess.com", "erik"],
  ["Lichess", "thibault"],
]) {
  test("select a public completed game from " + provider, async ({ page }, info) => {
    const chess = provider === "Chess.com"
    await page.goto("/analysis")
    await button(page, "Import Games").click()
    await button(page, provider).click()
    await page.getByLabel(provider + " username").fill(username)
    await button(page, chess ? "Find archives" : "Find games").click()
    const first = page.locator(".game-choice").first()
    await expect(first).toBeVisible({ timeout: 45000 })
    await page.screenshot({ path: info.outputPath("games.png"), fullPage: true })
    const opponent = await first.locator("b").innerText()
    const date = await first.locator(".game-meta").evaluate((el) => el.firstElementChild.innerText)
    await page.getByLabel("Game date").fill(date)
    await button(page, "Find games").click()
    await expect(first).toContainText(opponent)
    await first.click()
    await expect(page.locator(".analysis .panel h2")).toContainText(opponent.slice(3))
    await expect(button(page, "Run review")).toBeEnabled()
    await page.getByTitle("End").click()
    await expect(page.locator(".moves button[aria-pressed=true]")).toHaveCount(1)
  })
}

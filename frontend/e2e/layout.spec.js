import { test, expect } from "@playwright/test"

for (const width of [1440, 1100, 390, 320]) {
  test("home, practice and mobile navigation at " + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/")
    await expect(page.getByRole("status")).toContainText("online")
    await expect(page.getByText("White to move")).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: info.outputPath("home-" + width + ".png"), fullPage: true })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    ).toBeTruthy()
    await page.locator('[data-square="d2"]').click()
    await page.locator('[data-square="d3"]').click()
    await expect(page.getByText("Black to move")).toBeVisible()
    await page.getByTitle("Undo practice move").click()
    await expect(page.getByText("White to move")).toBeVisible()
    if (width < 1080) await page.getByLabel("Toggle navigation").click()
    await page.locator("nav").getByText("Private Rooms").click()
    await expect(page.getByText("Play with friends")).toBeVisible()
  })
}

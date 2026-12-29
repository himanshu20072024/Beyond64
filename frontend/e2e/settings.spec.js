import { expect, test } from "@playwright/test"

test("board preferences persist and arrow keys navigate squares", async ({ page }) => {
  await page.goto("/settings")
  await page.getByLabel("Board colour").selectOption("ocean")
  await page.getByLabel("Show coordinates").uncheck()
  await page.goto("/")
  await expect(page.locator("html")).toHaveAttribute("data-board", "ocean")
  await expect(page.locator(".rank").first()).toBeHidden()
  const square = page.locator('[data-square="d2"]')
  await square.focus()
  await page.keyboard.press("Enter")
  await page.keyboard.press("ArrowUp")
  await page.keyboard.press("Enter")
  await expect(page.getByLabel("d3 White pawn")).toBeVisible()
})

import { test, expect } from "@playwright/test"

test("React receives real presence", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("status")).toContainText("1 online")
})

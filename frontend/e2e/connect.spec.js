import { test, expect } from "@playwright/test"

test("a failed first session request recovers without reloading", async ({ page }) => {
  await page.route("**/api/v1/users/session", (route) => route.abort(), { times: 1 })
  await page.goto("/")
  await expect(page.getByRole("status")).toContainText("Retrying")
  await expect(page.getByRole("status")).toContainText("1 online")
})

test("React receives real presence", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("status")).toContainText("1 online")
})

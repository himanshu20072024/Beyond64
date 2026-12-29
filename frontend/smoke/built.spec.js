import { test, expect } from "@playwright/test"

test("Express hosts the built SPA, engine and socket on one origin", async ({ page }) => {
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  const response = await page.goto("/analysis")
  expect(response.headers()["content-security-policy"]).toContain("wasm-unsafe-eval")
  await expect(page.getByRole("status")).toContainText("1 online")
  await expect(page.getByText(/Best move ·/)).toBeVisible({ timeout: 15000 })
  await page.reload()
  await expect(page.getByText("Stockfish 19")).toBeVisible()
  expect(errors).toEqual([])
})

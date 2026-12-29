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
  await page.getByRole("button", { name: "Import Games" }).click()
  await page.getByLabel("PGN text or FEN position").fill("1. f3 e5 2. g4 Qh4# 0-1")
  await page.getByRole("button", { name: "Open in analysis" }).click()
  await page.getByRole("button", { name: "Run review" }).click()
  await expect(page.getByLabel("Evaluation graph")).toBeVisible({ timeout: 20000 })
  await expect(page.getByRole("button", { name: /g4 · Blunder/ })).toBeVisible()
  expect(errors).toEqual([])
})

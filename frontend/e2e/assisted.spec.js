import { test, expect } from "@playwright/test"

test("private training keeps consented hints but blocks evaluations and Analysis", async ({
  browser,
}) => {
  const context = await browser.newContext()
  const host = await context.newPage()
  const other = await browser.newPage()
  await host.goto("/rooms")
  await host.getByLabel("Room name").fill("Training")
  await host.getByLabel("Player password").fill("chess-pass")
  await host.getByLabel("Spectator password").fill("watch-pass")
  await host.getByLabel("Match mode").selectOption("assisted")
  await host.getByRole("checkbox").check()
  await host.getByText("Create private room").click()
  const id = await host.getByTitle("Copy room ID").textContent()
  await other.goto("/rooms")
  await other.getByText("Enter Room").click()
  await other.getByLabel("Room ID").fill(id)
  await other.getByLabel("Room password").fill("chess-pass")
  await other.getByText("Join room").click()
  await expect(other.getByRole("alert")).toContainText("Confirm")
  await other.getByRole("checkbox").check()
  await other.getByText("Join room").click()
  for (const page of [host, other]) {
    await expect(page.getByText(/Engine assisted · Unrated/)).toBeVisible()
    await expect(page.getByRole("meter")).toHaveCount(0)
    await expect(page.getByText(/Best move ·/)).toBeVisible({ timeout: 15000 })
  }
  const analysis = await context.newPage()
  await analysis.goto("/analysis")
  await expect(analysis.getByText("Analysis paused")).toBeVisible()
  await expect(analysis.getByRole("meter")).toHaveCount(0)
  await Promise.all([context.close(), other.close()])
})

import { test, expect } from "@playwright/test"

test("private assisted play requires consent and evaluates on both sides", async ({ browser }) => {
  const host = await browser.newPage()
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
    await expect(page.getByText(/Best move ·/)).toBeVisible({ timeout: 15000 })
  }
  await Promise.all([host.close(), other.close()])
})

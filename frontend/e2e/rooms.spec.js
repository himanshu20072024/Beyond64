import { test, expect } from "@playwright/test"

test("independent sessions create, join and watch a private room", async ({ browser }) => {
  const host = await browser.newPage()
  const opponent = await browser.newPage({ viewport:{ width:390, height:844 } })
  const watcher = await browser.newPage()
  await host.goto("/rooms")
  await host.getByLabel("Room name").fill("Night game")
  await host.getByLabel("Player password").fill("player-key")
  await host.getByLabel("Spectator password").fill("watch-key")
  await host.getByLabel("Preferred colour").selectOption("w")
  await host.getByText("Create private room").click()
  await expect(host.getByText(/Waiting for an opponent/)).toBeVisible()
  const id = await host.getByTitle("Copy room ID").textContent()
  for (const page of [watcher, opponent]) {
    await page.goto("/rooms")
    await page.getByText("Enter Room").click()
    await page.getByLabel("Room ID").fill(id)
    await page.getByLabel("Room password").fill(page === watcher ? "watch-key" : "player-key")
    await page.getByText("Join room").click()
    await expect(page.getByText("Night game")).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
  }
  await expect(host.getByText("Both players are here.")).toBeVisible()
  await Promise.all([host.close(),opponent.close(),watcher.close()])
})

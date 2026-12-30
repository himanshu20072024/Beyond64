import { test, expect } from "@playwright/test"
import { register } from "./register"

for (const direct of [false, true])
  test(direct ? "direct challenge" : "public challenge", async ({ browser }) => {
    const first = await browser.newPage()
    const second = await browser.newPage()
    const name = direct ? "Friendly" : "Public"
    await register(first, name + "One")
    await register(second, name + "Two")
    await first.goto(direct ? "/friends" : "/play")
    if (direct) {
      await first.getByLabel("Find a player").fill(name + "Two")
      await expect(first.getByText("Select", { exact: true })).toBeVisible()
      await second.goto("about:blank")
      await expect(first.getByText("Offline", { exact: true })).toBeDisabled()
      await second.goto("/")
      await first.getByText("Select", { exact: true }).click()
      await first.getByLabel("Preferred colour").selectOption("b")
    }
    await first
      .getByRole("button", { name: direct ? "Send challenge" : "Create challenge" })
      .click()
    await second.getByRole("button", { name: "Accept", exact: true }).click()
    await expect(first.getByText(direct ? "Friendly game" : "Rated game")).toBeVisible()
    await expect(second.getByText(direct ? "Friendly game" : "Rated game")).toBeVisible()
    for (const player of [first, second]) {
      await expect(player.getByRole("region", { name: "Move history" })).toBeVisible()
      await expect(player.getByTitle("First position")).toBeDisabled()
      await expect(player.getByText("Stockfish 19")).toHaveCount(0)
    }
    if (direct) await expect(second.getByText("Your move")).toBeVisible()
    first.once("dialog", (dialog) => dialog.accept())
    await first.getByText("Resign").click()
    await expect(second.getByRole("dialog")).toContainText("Resignation")
    await expect(second.getByRole("dialog").getByText("Review game")).toBeVisible()
    if (!direct) {
      await expect(second.getByRole("dialog")).toContainText("Rating change +")
      await second.getByRole("dialog").getByText("Review game").click()
      await expect(second.getByText("Download PGN")).toBeVisible()
      const file = second.waitForEvent("download")
      await second.getByText("Download PGN").click()
      expect((await file).suggestedFilename()).toMatch(/\.pgn$/)
      await second.locator("nav").getByText("Match History").click()
      await expect(second.getByText("Won vs PublicOne")).toBeVisible()
      await second.locator("nav").getByText("Leaderboard").click()
      await expect(second.getByText("PublicOne", { exact: true })).toBeVisible()
    }
    await Promise.all([first.close(), second.close()])
  })

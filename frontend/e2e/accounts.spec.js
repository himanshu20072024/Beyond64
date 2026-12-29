import { test, expect } from "@playwright/test"
import { randomUUID } from "node:crypto"

import { register } from "./register"

test("register, edit profile, reload, log out and log in by username", async ({ page }) => {
  const password = randomUUID()
  await register(page, "HumanPlayer", password)
  await page.goto("/profile")
  await page.getByText("Edit profile").click()
  await page.getByLabel("Display name").fill("New display name")
  await page.getByText("Save changes").click()
  await expect(page.getByText("Profile updated")).toBeVisible()
  await page.reload()
  await expect(page.getByText("New display name")).toBeVisible()
  page.once("dialog", (dialog) => dialog.accept())
  await page.getByText("Log out").click()
  await page.getByText("Log in", { exact: true }).click()
  await page.getByLabel("Username or email").fill("humanplayer")
  await page.getByLabel("Password").fill(password)
  await page.getByRole("button", { name: "Log in" }).click()
  await expect(page).toHaveURL("/")
})

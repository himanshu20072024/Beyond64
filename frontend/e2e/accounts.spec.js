import { test, expect } from "@playwright/test"
import { randomUUID } from "node:crypto"

export async function register(page, username, password) {
  await page.goto("/register")
  await page.getByLabel("Username").fill(username)
  await page.getByLabel("Full name").fill(username + " Player")
  await page.getByLabel("Email").fill(username + "@example.test")
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByLabel("Confirm password").fill(password)
  await page.getByRole("button", { name: "Register" }).click()
  await expect(page).toHaveURL("/")
  await expect(page.getByRole("status")).toContainText("online")
}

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

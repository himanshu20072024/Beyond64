import { expect } from "@playwright/test"
import { randomUUID } from "node:crypto"

export async function register(page, username, password = randomUUID()) {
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

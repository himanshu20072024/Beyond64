import request from "supertest"
import { randomUUID } from "node:crypto"
import { config } from "../src/constants.js"

export function credentials(username) {
  const password = randomUUID()
  return {
    username,
    fullName: username + " User",
    password,
    confirmPassword: password,
    email: username.toLowerCase() + "@example.test",
  }
}
export const cookies = (res) => res.headers["set-cookie"].map((v) => v.split(";")[0]).join("; ")
export const post = (site, action) =>
  request(site.app)
    .post("/api/v1/users/" + action)
    .set("Origin", config.CORS_ORIGIN)

export async function account(site, username) {
  const response = await post(site, "register").send(credentials(username)).expect(201)
  const cookie = cookies(response)
  return { ...response.body.data, cookie, socket: await site.connect(cookie) }
}

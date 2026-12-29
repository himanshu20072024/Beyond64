import { test, expect, beforeAll, afterAll } from "vitest"
import request from "supertest"
import { launch } from "./harness.js"
import { connectDatabase } from "../src/db/index.js"
import { credentials, cookies, post, account } from "./users.js"
import { config } from "../src/constants.js"

let site, close
beforeAll(async () => {
  close = await connectDatabase({ test: true })
  site = await launch()
}, 120000)
afterAll(async () => {
  await site?.stop()
  await close?.()
}, 30000)

test("registration rejects mismatches, duplicate email and case-insensitive names", async () => {
  const input = credentials("FirstPlayer")
  await post(site, "register")
    .send({ ...input, confirmPassword: "different" })
    .expect(400)
  const res = await post(site, "register").send(input).expect(201)
  expect(res.headers["set-cookie"].every((value) => value.includes("HttpOnly"))).toBe(true)
  expect(res.body.data.password).toBeUndefined()
  expect(res.body.data.email).toBeUndefined()
  await post(site, "register")
    .send({ ...input, username: "newName" })
    .expect(409)
  await post(site, "register")
    .send({ ...input, email: "alt@example.test", username: "FIRSTPLAYER" })
    .expect(409)
})
test("login, rotation, replay rejection and logout invalidate cookie and socket", async () => {
  const data = credentials("SessionUser")
  await post(site, "register").send(data).expect(201)
  await post(site, "login").send({ identifier: data.email, password: "incorrect" }).expect(401)
  const res = await post(site, "login")
    .send({ identifier: data.email, password: data.password })
    .expect(200)
  const old = cookies(res)
  const fresh = await post(site, "refresh").set("Cookie", old).expect(200)
  await post(site, "refresh").set("Cookie", old).expect(401)
  const cookie = cookies(fresh)
  const socket = await site.connect(cookie)
  expect(site.store.online.has(res.body.data.id)).toBe(true)
  await post(site, "logout").set("Cookie", cookie).expect(200)
  await expect.poll(() => socket.connected).toBe(false)
  await post(site, "refresh").set("Cookie", cookie).expect(401)
  await request(site.app).get("/api/v1/users/session").set("Cookie", cookie).expect(401)
})
test("profile changes require a trusted origin and authenticated session", async () => {
  const user = await account(site, "Editor")
  const path = "/api/v1/users/me"
  const values = { displayName: "Chess lover", bio: "Hello", avatar: "amber" }
  await request(site.app).patch(path).set("Cookie", user.cookie).send(values).expect(403)
  await request(site.app).patch(path).set("Origin", config.CORS_ORIGIN).send(values).expect(401)
  await request(site.app)
    .patch(path)
    .set("Cookie", user.cookie)
    .set("Origin", config.CORS_ORIGIN)
    .send(values)
    .expect(200)
  const res = await request(site.app).get("/api/v1/users/profile/editor").expect(200)
  expect(res.body.data).toMatchObject({ ...values, online: true })
})

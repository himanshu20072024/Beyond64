import { test, expect } from "vitest"
import request from "supertest"
import { launch } from "./harness.js"

test("health, origin policy and per-identity presence across tabs", async () => {
  const site = await launch()
  try {
    const res = await request(site.app).get("/api/v1/health").expect(200)
    expect(res.body.data.status).toBe("up")
    await request(site.app)
      .get("/api/v1/users/session")
      .set("Origin", "https://untrusted.invalid")
      .expect(403)
    const first = await site.guest()
    await site.connect(first.cookie)
    expect(site.store.online.size).toBe(1)
    await site.guest()
    expect(site.store.online.size).toBe(2)
  } finally {
    await site.stop()
  }
})

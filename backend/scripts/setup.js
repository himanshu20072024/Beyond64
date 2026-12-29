import { randomBytes } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"

const config = readFileSync(".env.example", "utf8").replace(
  /_SECRET=$/gm,
  () => "_SECRET=" + randomBytes(48).toString("hex")
)
writeFileSync(".env", config, { flag: "wx" })
console.log("Created local backend configuration.")

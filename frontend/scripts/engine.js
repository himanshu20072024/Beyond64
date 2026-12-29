import { mkdir, copyFile } from "node:fs/promises"

// Preserve the upstream names. The worker resolves its WASM sibling by filename.
const output = "public/engine/"
const source = "node_modules/stockfish/"
await mkdir(output, { recursive: true })
for (const file of ["stockfish-19-lite-single.js", "stockfish-19-lite-single.wasm"]) {
  await copyFile(source + "bin/" + file, output + file)
}
await copyFile(source + "Copying.txt", output + "Copying.txt")

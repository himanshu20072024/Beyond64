import { MongoBinary } from "mongodb-memory-server-core"

await MongoBinary.getPath()
console.log("Local MongoDB binary ready.")

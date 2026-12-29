import mongoose from "mongoose"
import { mkdir } from "node:fs/promises"
import { resolve } from "node:path"
import { config, production } from "../constants.js"

export async function connectDatabase({ test = config.NODE_ENV === "test" } = {}) {
  let local
  let uri = test ? "" : config.MONGODB_URI
  if (!uri) {
    if (production) throw Error("Configure MONGODB_URI for production.")
    const { MongoMemoryReplSet } = await import("mongodb-memory-server-core")
    const dbPath = resolve(".local-data")
    if (!test) await mkdir(dbPath,{recursive:true})
    local = await MongoMemoryReplSet.create({
      replSet:{ count:1, storageEngine:"wiredTiger" },
      instanceOpts: test ? [] : [{ dbPath, port:27164, ip:"127.0.0.1" }]
    })
    uri = local.getUri("beyond64")
  }
  const close = async () => {
    await mongoose.disconnect()
    if (local) await local.stop({doCleanup:test,force:false})
  }
  try {
    await mongoose.connect(uri,{serverSelectionTimeoutMS:10000})
    const hello = await mongoose.connection.db.admin().command({hello:1})
    if (!hello.setName && hello.msg !== "isdbgrid") throw Error("Transactions require a replica set.")
    await Promise.all(Object.values(mongoose.models).map(model => model.init()))
    return close
  } catch (error) {
    await close()
    throw error
  }
}

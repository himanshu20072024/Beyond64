import { mkdir } from "node:fs/promises"
import { resolve } from "node:path"
import mongoose from "mongoose"
import { MongoMemoryServer, MongoMemoryReplSet } from "mongodb-memory-server-core"

export async function localDatabase(test) {
  if (test) {
    const db = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: "wiredTiger" },
    })
    return { uri: db.getUri("beyond64"), stop: () => db.stop() }
  }

  // MongoDB persists its own host and port in the replica configuration.
  // Do not generate a fresh port or reconfigure existing data on restart.
  const dbPath = resolve(".local-data")
  await mkdir(dbPath, { recursive: true })
  const db = await MongoMemoryServer.create({
    instance: {
      dbPath,
      port: 27164,
      portGeneration: false,
      ip: "127.0.0.1",
      replSet: "testset",
      storageEngine: "wiredTiger",
    },
  })
  const stop = () => db.stop({ doCleanup: false })
  const client = new mongoose.mongo.MongoClient(db.getUri(), { directConnection: true })
  try {
    const admin = client.db("admin")
    const hello = await admin.command({ hello: 1 })
    if (!hello.setName) {
      await admin.command({
        replSetInitiate: { _id: "testset", members: [{ _id: 0, host: "127.0.0.1:27164" }] },
      })
    }
    return { uri: db.getUri("beyond64") + "?replicaSet=testset", stop }
  } catch (error) {
    await stop()
    throw error
  } finally {
    await client.close()
  }
}

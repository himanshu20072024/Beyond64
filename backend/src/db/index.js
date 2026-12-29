import mongoose from "mongoose"
import { config, production } from "../constants.js"

export async function connectDatabase({ test = config.NODE_ENV === "test" } = {}) {
  let local
  let uri = test ? "" : config.MONGODB_URI
  if (!uri) {
    if (production) throw Error("Configure MONGODB_URI for production.")
    const { localDatabase } = await import("./local.js")
    local = await localDatabase(test)
    uri = local.uri
  }
  const close = async () => {
    await mongoose.disconnect()
    await local?.stop()
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 })
    const hello = await mongoose.connection.db.admin().command({ hello: 1 })
    if (!hello.setName && hello.msg !== "isdbgrid")
      throw Error("Transactions require a replica set.")
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()))
    return close
  } catch (error) {
    await close()
    throw error
  }
}

import mongoose from "mongoose";
import { env } from "@/lib/env";

type MongooseCache = {
  connection: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalMongoose = globalThis as typeof globalThis & { mongooseCache?: MongooseCache };
const cache = (globalMongoose.mongooseCache ??= { connection: null, promise: null });

/** Reuses one connection and one in-flight connection attempt across Next.js reloads. */
export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cache.connection?.connection.readyState === 1) return cache.connection;
  if (cache.connection) {
    cache.connection = null;
    cache.promise = null;
  }
  cache.promise ??= mongoose.connect(env.mongodbUri, {
    bufferCommands: false,
    maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE) || 10,
    serverSelectionTimeoutMS: 10_000,
  });
  try {
    cache.connection = await cache.promise;
    return cache.connection;
  } catch (error) {
    cache.promise = null;
    throw error;
  }
}

import mongoose, { type ClientSession } from "mongoose";

/** Use replica-set transactions when available; atomic conditional updates remain the fallback. */
export async function withMongoTransaction<T>(operation: (session?: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    try {
      await session.withTransaction(async () => { result = await operation(session); });
      return result;
    } catch (error) {
      if (!transactionUnavailable(error)) throw error;
      return await operation();
    }
  } finally {
    await session.endSession();
  }
}

function transactionUnavailable(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const value = error as { code?: number; codeName?: string; message?: string; errorLabels?: string[] };
  return value.code === 20 || value.codeName === "IllegalOperation" || /transaction numbers are only allowed|replica set|does not support transactions/i.test(value.message ?? "");
}

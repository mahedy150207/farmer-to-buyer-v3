import { createHash } from "node:crypto";
import type { PipelineStage } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import RateLimit from "@/models/RateLimit";

type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

/** Shared MongoDB-backed limiter for serverless and multi-instance deployments. */
export async function checkRateLimit(request: Request, scope: string, limit: number, windowMs: number, identity = "") : Promise<RateLimitResult> {
  await connectToDatabase();
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const remote = request.headers.get("x-real-ip")?.trim();
  // Never persist raw IP addresses or account identifiers in the limiter collection.
  const digest = createHash("sha256").update(`${remote || forwarded || "unknown"}\n${identity.toLowerCase()}`).digest("hex");
  const key = `${scope}:${digest}`;
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  const activeWindow = { $gt: ["$expiresAt", now] };
  const update: PipelineStage[] = [{ $set: {
      count: { $cond: [activeWindow, { $add: [{ $ifNull: ["$count", 0] }, 1] }, 1] },
      windowStartedAt: { $cond: [activeWindow, "$windowStartedAt", now] },
      expiresAt: { $cond: [activeWindow, "$expiresAt", resetAt] },
    } }];
  let doc: { count: number; expiresAt: Date } | null;
  try {
    doc = await RateLimit.findOneAndUpdate({ key }, update, { upsert: true, new: true, timestamps: false, updatePipeline: true }).lean();
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
    // Concurrent first requests may race to insert the unique key. The winner owns the window.
    doc = await RateLimit.findOneAndUpdate({ key }, update, { new: true, timestamps: false, updatePipeline: true }).lean();
  }
  if (!doc || doc.count <= limit) return { allowed: true };
  return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((doc.expiresAt.getTime() - now.getTime()) / 1000)) };
}

export function rateLimitResponse(retryAfterSeconds: number, message = "Too many requests. Please try again later.") {
  return Response.json({ error: message }, { status: 429, headers: { "Retry-After": String(retryAfterSeconds), "Cache-Control": "no-store" } });
}

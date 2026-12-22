import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { parseVerificationToken, readJson } from "@/lib/auth-validation";
import { verifyEmail } from "@/services/auth-service";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { connectToDatabase } from "@/lib/mongodb";
import EmailVerificationToken from "@/models/EmailVerificationToken";

export async function POST(request: Request) {
  const rate = await checkRateLimit(request, "verify-email", 20, 60 * 60 * 1000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many verification attempts. Try again later.");
  const token = parseVerificationToken(await readJson(request));
  if (!token) return NextResponse.json({ error: "ভেরিফিকেশন লিংকটি সঠিক নয়।" }, { status: 400 });
  await connectToDatabase();
  const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
  const existing = await EmailVerificationToken.findOne({ tokenHash: hashToken(token) }).select("expiresAt usedAt");
  if (existing?.expiresAt && existing.expiresAt <= new Date()) {
    return NextResponse.json({ error: "ভেরিফিকেশন লিংকের মেয়াদ শেষ হয়েছে।" }, { status: 400 });
  }
  const verified = await verifyEmail(token);
  return verified
    ? NextResponse.json({ success: true, message: "আপনার ইমেইল সফলভাবে যাচাই করা হয়েছে।" })
    : NextResponse.json({ error: "ভেরিফিকেশন লিংকটি সঠিক নয়।" }, { status: 400 });
}

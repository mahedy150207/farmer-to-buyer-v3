import { NextResponse } from "next/server";
import { readJson } from "@/lib/auth-validation";
import { hasConfiguredEmailDelivery, resendVerificationEmail } from "@/services/auth-service";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const rate = await checkRateLimit(request, "verification-resend", 5, 60 * 60 * 1000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many verification requests. Try again later.");
  const body = await readJson(request);
  const email = body && typeof body === "object" && !Array.isArray(body) && "email" in body && typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (!await hasConfiguredEmailDelivery()) return NextResponse.json({ error: "Email verification is temporarily unavailable." }, { status: 503 });
  try { await resendVerificationEmail(email); }
  catch { return NextResponse.json({ error: "Unable to send the verification email right now." }, { status: 503 }); }
  return NextResponse.json({ message: "If the account needs verification, a new email has been sent." });
}

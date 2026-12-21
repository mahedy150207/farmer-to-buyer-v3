import { NextResponse } from "next/server";
import { readJson } from "@/lib/auth-validation";
import { requestPasswordReset } from "@/services/password-service";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const body = await readJson(request);
  const email = body && typeof body === "object" && !Array.isArray(body) && "email" in body && typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const rate = await checkRateLimit(request, "forgot-password", 5, 60 * 60 * 1000, email);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many password reset requests. Try again later.");
  try { await requestPasswordReset(email); } catch { /* Keep address existence and mail delivery state private. */ }
  return NextResponse.json({ message: "If an account exists for that email, password reset instructions will be sent shortly." }, { status: 202, headers: { "Cache-Control": "no-store" } });
}

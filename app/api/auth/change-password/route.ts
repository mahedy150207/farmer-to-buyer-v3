import { NextRequest, NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/csrf";
import { getCurrentUser } from "@/lib/authorization";
import { changePassword } from "@/services/password-service";
import { clearAuthResponse } from "@/services/auth-http";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return clearAuthResponse(NextResponse.json({ error: "Unauthenticated." }, { status: 401 }));
  const rate = await checkRateLimit(request, "change-password", 5, 60 * 60 * 1000, user.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many password change attempts. Try again later.");
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const body = input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : null;
  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
  if (!currentPassword || newPassword.length < 12 || newPassword.length > 72 || Buffer.byteLength(newPassword, "utf8") > 72) return NextResponse.json({ error: "Provide your current password and a new password of 12–72 characters." }, { status: 400 });
  const changed = await changePassword(user.id, currentPassword, newPassword);
  if (!changed) return NextResponse.json({ error: "The current password is incorrect." }, { status: 400 });
  return clearAuthResponse(NextResponse.json({ success: true, message: "Password changed. Sign in again with your new password." }));
}

import { NextResponse } from "next/server";
import { accessCookieOptions, refreshCookieOptions, SESSION_COOKIE, REFRESH_COOKIE } from "@/lib/auth-token";
import { parseRegistration, readJson } from "@/lib/auth-validation";
import { hasConfiguredEmailDelivery, registerUser } from "@/services/auth-service";
import type { UserRole } from "@/utils/auth";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function registerRoute(request: Request, role: Extract<UserRole, "farmer" | "buyer">) {
  // Public registration must never provision privileged accounts, even if a caller bypasses TypeScript.
  if (role !== "farmer" && role !== "buyer") return NextResponse.json({ error: "Administrator accounts can only be provisioned by the trusted CLI or an authenticated administrator." }, { status: 403 });
  const rate = await checkRateLimit(request, `register:${role}`, 8, 60 * 60 * 1000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many registration attempts. Try again later.");
  const input = parseRegistration(await readJson(request));
  if (!input) return NextResponse.json({ error: "Provide a valid name and email, and a password of 12–72 characters (at most 72 UTF-8 bytes)." }, { status: 400 });
  if (!await hasConfiguredEmailDelivery()) return NextResponse.json({ error: "Email verification is temporarily unavailable." }, { status: 503 });
  try {
    const { user, verificationEmailSent } = await registerUser({ ...input, role });
    return NextResponse.json({
      message: verificationEmailSent ? "Check your email to verify your account." : "Your account was created. Request a new verification email to continue.",
      verificationEmailSent,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, isEmailVerified: false },
    }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_IN_USE") return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    throw error;
  }
}

export function setAuthCookies(response: NextResponse, session: { accessToken: string; refreshToken: string }) {
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(SESSION_COOKIE, session.accessToken, accessCookieOptions);
  response.cookies.set(REFRESH_COOKIE, session.refreshToken, refreshCookieOptions);
  return response;
}

export function clearAuthResponse(response: NextResponse) {
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(SESSION_COOKIE, "", { ...accessCookieOptions, maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { ...refreshCookieOptions, maxAge: 0 });
  return response;
}

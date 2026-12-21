import { NextResponse } from "next/server";
import { readJson } from "@/lib/auth-validation";
import { resetPassword } from "@/services/password-service";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await readJson(request);
  const input = body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : null;
  const token = typeof input?.token === "string" && /^[a-f\d]{64}$/i.test(input.token) ? input.token : "";
  const password = typeof input?.password === "string" ? input.password : "";
  if (!token || password.length < 12 || password.length > 72 || Buffer.byteLength(password, "utf8") > 72) return NextResponse.json({ error: "Use a valid reset link and a password of 12–72 characters." }, { status: 400 });
  const changed = await resetPassword(token, password);
  return changed
    ? NextResponse.json({ success: true, message: "Your password has been changed. Sign in with the new password." }, { headers: { "Cache-Control": "no-store" } })
    : NextResponse.json({ error: "This password reset link is invalid or expired." }, { status: 400 });
}

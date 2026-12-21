import { NextResponse } from "next/server";
import { parseVerificationToken, readJson } from "@/lib/auth-validation";
import { verifyEmail } from "@/services/auth-service";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const token = parseVerificationToken(await readJson(request));
  if (!token) return NextResponse.json({ error: "Invalid verification link." }, { status: 400 });
  const verified = await verifyEmail(token);
  return verified
    ? NextResponse.json({ success: true, message: "Email verified. You can now sign in." })
    : NextResponse.json({ error: "This verification link is invalid or expired." }, { status: 400 });
}

import { NextResponse } from "next/server";
import { registerUser } from "@/services/auth-service";
import { signSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth-token";
export const runtime = "nodejs";
export async function POST(request: Request) {
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const input = body as Record<string, unknown>; const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = typeof input.email === "string" ? input.email.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const role = input.role === "farmer" ? "farmer" : input.role === "buyer" || input.role === undefined ? "buyer" : null;
  const parts = email.split("@"); const validEmail = parts.length === 2 && parts[0].length > 0 && parts[1].includes(".");
  if (name.length < 2 || name.length > 100 || !validEmail || password.length < 10 || password.length > 128 || !role) return NextResponse.json({ error: "Please provide valid account details. Passwords must be at least 10 characters." }, { status: 400 });
  try {
    const user = await registerUser({ name, email, password, role });
    const response = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } }, { status: 201 });
    response.cookies.set(SESSION_COOKIE, signSession(user.id, user.role), sessionCookieOptions); return response;
  } catch (error) { if (error instanceof Error && error.message === "EMAIL_IN_USE") return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 }); throw error; }
}

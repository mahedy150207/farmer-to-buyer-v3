import { NextResponse } from "next/server";
import { authenticateUser } from "@/services/auth-service";
import { signSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth-token";
export const runtime = "nodejs";
export async function POST(request: Request) {
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (typeof input.email !== "string" || typeof input.password !== "string" || input.password.length > 128) return NextResponse.json({ error: "Invalid email or password." }, { status: 400 });
  const user = await authenticateUser(input.email, input.password);
  if (!user) return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  const response = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  response.cookies.set(SESSION_COOKIE, signSession(user.id, user.role), sessionCookieOptions);
  return response;
}

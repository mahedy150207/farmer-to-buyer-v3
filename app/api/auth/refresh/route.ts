import { NextRequest, NextResponse } from "next/server";
import { REFRESH_COOKIE } from "@/lib/auth-token";
import { rotateAuthSession } from "@/services/auth-service";
import { clearAuthResponse, setAuthCookies } from "@/services/auth-http";
import { isSameOriginRequest } from "@/lib/csrf";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return clearAuthResponse(NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 }));
  const token = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!token) return clearAuthResponse(NextResponse.json({ error: "Session expired." }, { status: 401 }));
  const session = await rotateAuthSession(token);
  if (!session) return clearAuthResponse(NextResponse.json({ error: "Session expired." }, { status: 401 }));
  return setAuthCookies(NextResponse.json({ user: { id: session.user.id, name: session.user.name, email: session.user.email, role: session.user.role }, expiresIn: session.expiresIn }), session);
}

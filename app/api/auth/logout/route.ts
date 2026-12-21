import { NextRequest, NextResponse } from "next/server";
import { REFRESH_COOKIE, SESSION_COOKIE, verifyAccessToken } from "@/lib/auth-token";
import { revokeAuthSession } from "@/services/auth-service";
import { clearAuthResponse } from "@/services/auth-http";
import { isSameOriginRequest } from "@/lib/csrf";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return clearAuthResponse(NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 }));
  const claims = verifyAccessToken(request.cookies.get(SESSION_COOKIE)?.value ?? "");
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  await revokeAuthSession({ sessionId: claims?.sid, userId: claims?.sub, refreshToken: refresh });
  return clearAuthResponse(NextResponse.json({ success: true }));
}

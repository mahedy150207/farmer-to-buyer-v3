import { NextResponse } from "next/server";
import { parseLogin, readJson } from "@/lib/auth-validation";
import { authenticateUser, createAuthSession } from "@/services/auth-service";
import { setAuthCookies } from "@/services/auth-http";
import { isSameOriginRequest } from "@/lib/csrf";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  const input = parseLogin(await readJson(request));
  if (!input) return NextResponse.json({ error: "Invalid email or password." }, { status: 400 });
  const rate = await checkRateLimit(request, "login", 10, 15 * 60 * 1000, input.email);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many sign-in attempts. Try again later.");
  const user = await authenticateUser(input.email, input.password);
  if (!user) return NextResponse.json({ error: "Invalid email or password, or the account is not active and verified." }, { status: 401 });
  const session = await createAuthSession(user.id, user.role, request.headers.get("user-agent") ?? undefined, user.email);
  return setAuthCookies(NextResponse.json({ success: true, message: "লগইন সফল হয়েছে।", user: { id: user.id, name: user.name, email: user.email, role: user.role }, expiresIn: session.expiresIn }), session);
}

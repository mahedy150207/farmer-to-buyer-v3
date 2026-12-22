import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifyAccessToken } from "@/lib/auth-token";

// Optimistic page redirect only. Data and role authorization must use lib/authorization server-side.
export function proxy(request: NextRequest) {
  const registerRole = request.nextUrl.pathname.match(/^\/register\/([^/]+)\/?$/)?.[1];
  if (registerRole && registerRole !== "farmer" && registerRole !== "buyer") {
    return NextResponse.rewrite(new URL("/404", request.url));
  }
  if (registerRole) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token && verifyAccessToken(token)) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/dashboard/:path*", "/register/:role"] };

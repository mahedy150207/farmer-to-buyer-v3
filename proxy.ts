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
  const claims = token ? verifyAccessToken(token) : null;
  if (claims) {
    const pathname = request.nextUrl.pathname;
    const requiredRole = pathname.startsWith("/farmer/")
      ? "farmer"
      : pathname.startsWith("/buyer/")
        ? "buyer"
        : pathname.startsWith("/admin/")
          ? "admin"
          : null;
    if (requiredRole && claims.role !== requiredRole) {
      const dashboard = claims.role === "farmer" ? "/farmer/dashboard" : claims.role === "buyer" ? "/buyer/dashboard" : "/admin/dashboard";
      return NextResponse.redirect(new URL(dashboard, request.url));
    }
    return NextResponse.next();
  }
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/dashboard/:path*", "/farmer/:path*", "/buyer/:path*", "/admin/:path*", "/register/:role"] };

import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "@/lib/env";
import { isUserRole, type UserRole } from "@/utils/auth";

export const SESSION_COOKIE = "ftb_session";
export const REFRESH_COOKIE = "ftb_refresh";
export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60;
const ISSUER = "farmer-to-buyer";
const AUDIENCE = "farmer-to-buyer-web";

export type SessionClaims = JwtPayload & { sub: string; userId: string; sid: string; role: UserRole; email: string };

export function signAccessToken(userId: string, sessionId: string, role: UserRole, email: string): string {
  return jwt.sign({ userId, role, email }, env.jwtSecret, {
    subject: userId, jwtid: sessionId, expiresIn: ACCESS_TTL_SECONDS,
    issuer: ISSUER, audience: AUDIENCE, algorithm: "HS256",
  });
}

export function verifyAccessToken(token: string): SessionClaims | null {
  try {
    const payload = jwt.verify(token, env.jwtSecret, {
      issuer: ISSUER, audience: AUDIENCE, algorithms: ["HS256"],
    });
    if (typeof payload === "string" || !payload.sub || !payload.jti || !isUserRole(payload.role) || typeof payload.email !== "string" || typeof payload.userId !== "string" || payload.userId !== payload.sub) return null;
    return { ...payload, sub: payload.sub, userId: payload.userId, sid: payload.jti, role: payload.role, email: payload.email } as SessionClaims;
  } catch { return null; }
}

export const accessCookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const,
  path: "/", maxAge: ACCESS_TTL_SECONDS,
};
export const refreshCookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const,
  path: "/api/auth", maxAge: REFRESH_TTL_SECONDS,
};
export const clearAccessCookieOptions = { ...accessCookieOptions, maxAge: 0 };
export const clearRefreshCookieOptions = { ...refreshCookieOptions, maxAge: 0 };

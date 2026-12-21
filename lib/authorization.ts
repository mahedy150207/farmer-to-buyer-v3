import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { REFRESH_COOKIE, SESSION_COOKIE, verifyAccessToken, type SessionClaims } from "@/lib/auth-token";
import { getAuthorizedUser } from "@/services/auth-service";
import type { UserDocument } from "@/models/User";
import type { UserRole } from "@/utils/auth";

export class AuthorizationError extends Error {
  constructor(public readonly status: 401 | 403, message: "UNAUTHENTICATED" | "FORBIDDEN" | "ACCOUNT_DISABLED") { super(message); this.name = "AuthorizationError"; }
}

export function getClaimsFromToken(token?: string | null): SessionClaims | null {
  return token ? verifyAccessToken(token) : null;
}

export async function getSession(): Promise<SessionClaims | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return getClaimsFromToken(token);
}

/** Database-backed check for every protected server operation. */
export async function getCurrentUser(): Promise<UserDocument | null> {
  const claims = await getSession();
  if (!claims) return null;
  return getAuthorizedUser(claims);
}

export async function requireUser(): Promise<UserDocument> {
  const user = await getCurrentUser();
  if (!user) throw new AuthorizationError(401, "UNAUTHENTICATED");
  return user;
}

export async function requireRole(...roles: UserRole[]): Promise<UserDocument> {
  const user = await requireUser();
  // Role is read from MongoDB, never trusted from request data or stale JWT claims.
  if (!roles.includes(user.role)) throw new AuthorizationError(403, "FORBIDDEN");
  return user;
}

/** Pass the owner ID loaded from the protected resource, never a client supplied owner ID. */
export async function requireResourceOwner(ownerId: string): Promise<UserDocument> {
  const user = await requireUser();
  if (user.role !== "admin" && user.id !== ownerId) throw new AuthorizationError(403, "FORBIDDEN");
  return user;
}

export async function requireRoleOrRedirect(...roles: UserRole[]): Promise<UserDocument> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!roles.includes(user.role)) redirect("/dashboard");
  return user;
}

export async function clearAuthCookies() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

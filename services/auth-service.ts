import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { connectToDatabase } from "@/lib/mongodb";
import { ACCESS_TTL_SECONDS, REFRESH_TTL_SECONDS, signAccessToken, type SessionClaims } from "@/lib/auth-token";
import User from "@/models/User";
import AuthSession from "@/models/AuthSession";
import EmailVerificationToken from "@/models/EmailVerificationToken";
import type { UserRole } from "@/utils/auth";
import { isEmailDeliveryConfigured, sendVerificationEmail, sendWelcomeEmail } from "@/services/email-service";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const makeOpaqueToken = () => randomBytes(32).toString("hex");
const usableUser = (user: { accountStatus?: string; isActive?: boolean; isEmailVerified?: boolean }) =>
  user.accountStatus === "active" && user.isActive !== false && user.isEmailVerified === true;

export async function registerUser(input: { name: string; email: string; password: string; role: "farmer" | "buyer" }) {
  await connectToDatabase();
  const email = input.email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    const user = await User.create({ name: input.name.trim(), email, passwordHash, role: input.role, accountStatus: "active", isEmailVerified: false });
    const rawToken = makeOpaqueToken();
    await EmailVerificationToken.create({ userId: user._id, tokenHash: hashToken(rawToken), expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
    let verificationEmailSent = true;
    try { await sendVerificationEmail(email, user.name, rawToken); }
    catch (error) {
      await EmailVerificationToken.deleteOne({ tokenHash: hashToken(rawToken) });
      // Account remains unverified. The resend endpoint can deliver a fresh link.
      console.error("Verification email delivery failed", error instanceof Error ? error.message : "Unknown error");
      verificationEmailSent = false;
    }
    if (verificationEmailSent) {
      try { await sendWelcomeEmail(email, user.name, input.role); }
      catch (error) { console.error("Welcome email delivery failed", error instanceof Error ? error.message : "Unknown error"); }
    }
    return { user, verificationEmailSent };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) throw new Error("EMAIL_IN_USE");
    throw error;
  }
}

export async function resendVerificationEmail(emailInput: string): Promise<void> {
  await connectToDatabase();
  const user = await User.findOne({ email: emailInput.trim().toLowerCase(), isEmailVerified: false, accountStatus: "active" });
  // Deliberately do not reveal whether the address exists.
  if (!user) return;
  const sentRecently = await EmailVerificationToken.exists({ userId: user._id, createdAt: { $gt: new Date(Date.now() - 60_000) } });
  if (sentRecently) return;
  const rawToken = makeOpaqueToken();
  await EmailVerificationToken.deleteMany({ userId: user._id, usedAt: null });
  await EmailVerificationToken.create({ userId: user._id, tokenHash: hashToken(rawToken), expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
  try {
    await sendVerificationEmail(user.email, user.name, rawToken);
  } catch (error) {
    await EmailVerificationToken.deleteOne({ tokenHash: hashToken(rawToken) });
    throw error;
  }
}

export async function verifyEmail(rawToken: string): Promise<boolean> {
  await connectToDatabase();
  const tokenHash = hashToken(rawToken);
  const token = await EmailVerificationToken.findOneAndUpdate(
    { tokenHash, usedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { usedAt: new Date() } }, { new: true },
  );
  if (!token) return false;
  const user = await User.findOneAndUpdate({ _id: token.userId, accountStatus: "active" }, { $set: { isEmailVerified: true, emailVerifiedAt: new Date() } }, { new: true });
  if (!user) return false;
  return true;
}

export async function authenticateUser(emailInput: string, password: string) {
  await connectToDatabase();
  const user = await User.findOne({ email: emailInput.trim().toLowerCase() }).select("+passwordHash");
  if (!user || !usableUser(user) || !(await bcrypt.compare(password, user.passwordHash))) return null;
  return user;
}

export async function createAuthSession(userId: string, role: UserRole, userAgent?: string, email?: string) {
  await connectToDatabase();
  const refreshToken = makeOpaqueToken();
  const session = await AuthSession.create({ userId, refreshTokenHash: hashToken(refreshToken), expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000), userAgent: userAgent?.slice(0, 512) });
  if (!email) throw new Error("Email is required for authentication.");
  return { sessionId: session.id, refreshToken, accessToken: signAccessToken(userId, session.id, role, email), expiresIn: ACCESS_TTL_SECONDS };
}

export async function rotateAuthSession(refreshToken: string) {
  await connectToDatabase();
  const oldHash = hashToken(refreshToken);
  const session = await AuthSession.findOne({ refreshTokenHash: oldHash, revokedAt: { $exists: false }, expiresAt: { $gt: new Date() } }).select("+refreshTokenHash");
  if (!session) return null;
  const user = await User.findById(session.userId);
  if (!user || !usableUser(user)) {
    await AuthSession.updateOne({ _id: session._id }, { $set: { revokedAt: new Date() } });
    return null;
  }
  const nextRefreshToken = makeOpaqueToken();
  const rotated = await AuthSession.findOneAndUpdate(
    { _id: session._id, refreshTokenHash: oldHash, revokedAt: { $exists: false }, expiresAt: { $gt: new Date() } },
    { $set: { refreshTokenHash: hashToken(nextRefreshToken), rotatedAt: new Date() } }, { new: true },
  );
  if (!rotated) return null;
  return { user, sessionId: session.id, refreshToken: nextRefreshToken, accessToken: signAccessToken(user.id, session.id, user.role, user.email), expiresIn: ACCESS_TTL_SECONDS };
}

export async function revokeAuthSession(input: { sessionId?: string; userId?: string; refreshToken?: string }) {
  await connectToDatabase();
  const now = new Date();
  if (input.sessionId) await AuthSession.updateOne({ _id: input.sessionId, ...(input.userId ? { userId: input.userId } : {}), revokedAt: { $exists: false } }, { $set: { revokedAt: now } });
  if (input.refreshToken) await AuthSession.updateOne({ refreshTokenHash: hashToken(input.refreshToken), revokedAt: { $exists: false } }, { $set: { revokedAt: now } });
}

export async function getAuthorizedUser(claims: SessionClaims) {
  await connectToDatabase();
  const sessionExists = await AuthSession.exists({ _id: claims.sid, userId: claims.sub, revokedAt: { $exists: false }, expiresAt: { $gt: new Date() } });
  if (!sessionExists) return null;
  const user = await User.findById(claims.sub);
  if (!user || !usableUser(user)) {
    await AuthSession.updateOne({ _id: claims.sid, userId: claims.sub, revokedAt: { $exists: false } }, { $set: { revokedAt: new Date() } });
    return null;
  }
  return user;
}

export function hasConfiguredEmailDelivery() { return isEmailDeliveryConfigured(); }

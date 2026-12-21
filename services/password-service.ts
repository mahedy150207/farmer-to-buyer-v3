import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import AuthSession from "@/models/AuthSession";
import PasswordResetToken from "@/models/PasswordResetToken";
import { sendPasswordChangedEmail, sendPasswordResetEmail } from "@/services/email-service";

const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("hex");
const TOKEN_TTL_MS = 30 * 60 * 1000;

/** Always safe for the public forgot-password route: callers return the same response for every address. */
export async function requestPasswordReset(emailInput: string): Promise<void> {
  await connectToDatabase();
  const user = await User.findOne({ email: emailInput.trim().toLowerCase(), accountStatus: "active", isActive: true, isEmailVerified: true });
  if (!user) return;
  const sentRecently = await PasswordResetToken.exists({ userId: user._id, createdAt: { $gt: new Date(Date.now() - 60_000) } });
  if (sentRecently) return;
  const token = newToken();
  const tokenHash = digest(token);
  await PasswordResetToken.deleteMany({ userId: user._id, consumedAt: { $exists: false } });
  await PasswordResetToken.create({ userId: user._id, tokenHash, expiresAt: new Date(Date.now() + TOKEN_TTL_MS) });
  try { await sendPasswordResetEmail(user.email, user.name, token); }
  catch {
    await PasswordResetToken.deleteOne({ tokenHash });
    // The public response remains identical for known and unknown addresses.
    throw new Error("PASSWORD_RESET_EMAIL_FAILED");
  }
}

export async function resetPassword(token: string, newPassword: string): Promise<boolean> {
  await connectToDatabase();
  const tokenHash = digest(token);
  const reset = await PasswordResetToken.findOneAndUpdate(
    { tokenHash, consumedAt: { $exists: false }, expiresAt: { $gt: new Date() } },
    { $set: { consumedAt: new Date() } }, { new: true },
  );
  if (!reset) return false;
  const user = await User.findOneAndUpdate(
    { _id: reset.userId, accountStatus: "active", isActive: true, isEmailVerified: true },
    { $set: { passwordHash: await bcrypt.hash(newPassword, 12) } }, { new: true },
  );
  if (!user) return false;
  await AuthSession.updateMany({ userId: user._id, revokedAt: { $exists: false } }, { $set: { revokedAt: new Date() } });
  try { await sendPasswordChangedEmail(user.email, user.name); } catch { /* Password is already changed; notification delivery is best effort. */ }
  return true;
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string): Promise<boolean> {
  await connectToDatabase();
  const user = await User.findOne({ _id: userId, accountStatus: "active", isActive: true, isEmailVerified: true }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) return false;
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  await AuthSession.updateMany({ userId: user._id, revokedAt: { $exists: false } }, { $set: { revokedAt: new Date() } });
  try { await sendPasswordChangedEmail(user.email, user.name); } catch { /* Password is already changed; notification delivery is best effort. */ }
  return true;
}

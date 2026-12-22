import { connectToDatabase } from "@/lib/mongodb";
import { decryptEmailSecret, encryptEmailSecret } from "@/lib/email-crypto";
import EmailConfig from "@/models/EmailConfig";

export type SmtpSettings = { host: string; port: number; username: string; password: string; fromEmail: string; fromName: string; secure: boolean };
export type EmailConfigInput = Omit<SmtpSettings, "password"> & { password?: string; enabled: boolean };

export function getEnvironmentSmtpSettings(): SmtpSettings | null {
  const host = process.env.SMTP_HOST?.trim();
  const username = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  const fromEmail = (process.env.SMTP_FROM_EMAIL ?? process.env.EMAIL_FROM)?.trim();
  if (!host || !username || !password || !fromEmail) return null;
  const port = Number(process.env.SMTP_PORT) || 587;
  return {
    host,
    port,
    username,
    password,
    fromEmail,
    fromName: (process.env.SMTP_FROM_NAME ?? process.env.EMAIL_FROM_NAME)?.trim() || "কৃষি সরাসরি",
    secure: process.env.SMTP_SECURE === "true" || port === 465,
  };
}

export async function getStoredEmailConfig() {
  await connectToDatabase();
  return EmailConfig.findOne({ key: "primary" }).select("+encryptedPassword");
}

export async function getEffectiveSmtpSettings(): Promise<SmtpSettings | null> {
  const stored = await getStoredEmailConfig();
  if (stored) {
    if (!stored.enabled) return null;
    return { host: stored.host, port: stored.port, username: stored.username, password: decryptEmailSecret(stored.encryptedPassword), fromEmail: stored.fromEmail, fromName: stored.fromName, secure: stored.secure };
  }
  return getEnvironmentSmtpSettings();
}

export async function getEmailConfigForAdmin() {
  const stored = await getStoredEmailConfig();
  if (stored) return { source: "database" as const, host: stored.host, port: stored.port, username: stored.username, fromEmail: stored.fromEmail, fromName: stored.fromName, secure: stored.secure, enabled: stored.enabled, hasPassword: Boolean(stored.encryptedPassword), updatedAt: stored.updatedAt };
  const fromEnv = getEnvironmentSmtpSettings();
  return fromEnv
    ? { source: "environment" as const, host: fromEnv.host, port: fromEnv.port, username: fromEnv.username, fromEmail: fromEnv.fromEmail, fromName: fromEnv.fromName, secure: fromEnv.secure, enabled: true, hasPassword: true, updatedAt: null }
    : { source: "none" as const, host: "", port: 587, username: "", fromEmail: "", fromName: "কৃষি সরাসরি", secure: false, enabled: false, hasPassword: false, updatedAt: null };
}

export async function saveEmailConfig(input: EmailConfigInput) {
  await connectToDatabase();
  const current = await EmailConfig.findOne({ key: "primary" }).select("+encryptedPassword");
  const fallbackPassword = getEnvironmentSmtpSettings()?.password;
  const encryptedPassword = input.password ? encryptEmailSecret(input.password) : current?.encryptedPassword ?? (fallbackPassword ? encryptEmailSecret(fallbackPassword) : undefined);
  if (!encryptedPassword) throw new Error("SMTP_PASSWORD_REQUIRED");
  decryptEmailSecret(encryptedPassword); // Confirm the configured key can still open the stored credential.
  return EmailConfig.findOneAndUpdate(
    { key: "primary" },
    { $set: { host: input.host.trim(), port: input.port, username: input.username.trim(), encryptedPassword, fromEmail: input.fromEmail.trim().toLowerCase(), fromName: input.fromName.trim(), secure: input.secure, enabled: input.enabled } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true, projection: { encryptedPassword: 0 } },
  );
}

export async function removeEmailConfig() {
  await connectToDatabase();
  await EmailConfig.deleteOne({ key: "primary" });
}

export async function isEmailDeliveryConfigured() {
  try { return Boolean(await getEffectiveSmtpSettings()); }
  catch { return false; }
}

import nodemailer, { type Transporter } from "nodemailer";
import { createHash } from "node:crypto";
import { getEffectiveSmtpSettings, type SmtpSettings } from "@/services/email-config-service";
import * as templates from "@/services/email-templates";
import EmailTemplate from "@/models/EmailTemplate";
import { connectToDatabase } from "@/lib/mongodb";

let transport: { fingerprint: string; client: Transporter } | null = null;

async function getTransport() {
  const settings = await getEffectiveSmtpSettings();
  if (!settings) throw new Error("EMAIL_DELIVERY_UNAVAILABLE");
  const fingerprint = createHash("sha256").update(JSON.stringify(settings)).digest("hex");
  if (transport?.fingerprint === fingerprint) return { client: transport.client, settings };
  const client = nodemailer.createTransport({
    host: settings.host, port: settings.port, secure: settings.secure,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
    auth: { user: settings.fromEmail, pass: settings.password },
  });
  transport = { fingerprint, client };
  return { client, settings };
}

export async function isEmailDeliveryConfigured() {
  try { await getTransport(); return true; } catch { return false; }
}

export async function verifySmtpConfiguration(settings?: SmtpSettings) {
  if (settings) {
    const client = nodemailer.createTransport({ host: settings.host, port: settings.port, secure: settings.secure, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000, auth: { user: settings.fromEmail, pass: settings.password } });
    await client.verify();
    return;
  }
  const { client } = await getTransport();
  await client.verify();
}

export function getSafeSmtpError(error: unknown): string {
  if (!(error instanceof Error)) return "SMTP যাচাই বা ইমেইল পাঠানো ব্যর্থ হয়েছে।";
  const code = "code" in error && typeof error.code === "string" ? error.code : "";
  if (code === "EAUTH" || /authentication|auth failed|535|invalid login/i.test(error.message)) {
    return "SMTP প্রমাণীকরণ ব্যর্থ হয়েছে। প্রেরকের ইমেইল এবং App Password/সিক্রেট যাচাই করুন।";
  }
  if (code === "ETIMEDOUT" || /timeout|timed out/i.test(error.message)) {
    return "SMTP সার্ভারের সাথে সংযোগের সময় শেষ হয়েছে। Host, port বা নেটওয়ার্ক সেটিংস যাচাই করুন।";
  }
  if (code === "ECONNECTION" || code === "ENOTFOUND" || /connection refused|connection.*failed|name.*resolved/i.test(error.message)) {
    return "SMTP সার্ভারে সংযোগ করা যায়নি। Host এবং port যাচাই করুন।";
  }
  if (/certificate|tls|ssl/i.test(error.message)) {
    return "SMTP TLS/SSL সংযোগে সমস্যা হয়েছে। Secure connection এবং port সেটিংস যাচাই করুন।";
  }
  return "SMTP যাচাই বা ইমেইল পাঠানো ব্যর্থ হয়েছে। সার্ভার লগে নিরাপদ ত্রুটি কিউ ব্যবহার করুন।";
}

async function send(to: string, subject: string, content: templates.EmailContent, templateKey?: string, variables: Record<string, string> = {}) {
  if (templateKey) {
    try {
      await connectToDatabase();
      const managed = await EmailTemplate.findOne({ key: templateKey, isActive: true }).lean();
      if (managed) {
        const interpolate = (input: string) => input.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => variables[key] ?? "");
        subject = interpolate(managed.subject);
        content = templates.managedEmailTemplate(interpolate(managed.title), interpolate(managed.body), managed.buttonText ? interpolate(managed.buttonText) : undefined, variables.url);
      }
    } catch (error) {
      // Database-managed templates are optional; retain the safe built-in template on lookup failure.
      console.error("Managed email template lookup failed", error instanceof Error ? error.message : "Unknown error");
    }
  }
  const { client, settings } = await getTransport();
  await client.sendMail({ from: { name: settings.fromName, address: settings.fromEmail }, to, subject, text: content.text, html: content.html });
}

function appUrl(path: string) {
  const base = (process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL)?.trim();
  if (!base) throw new Error("APP_URL or NEXT_PUBLIC_APP_URL is required to send action links");
  return new URL(path, base).toString();
}

export function sendWelcomeEmail(email: string, name: string, role?: "farmer" | "buyer") {
  const url = appUrl(role === "farmer" ? "/farmer/dashboard" : role === "buyer" ? "/buyer/dashboard" : "/");
  const accountType = role === "farmer" ? "কৃষক" : role === "buyer" ? "ক্রেতা" : "";
  return send(email, "কৃষি সরাসরি প্ল্যাটফর্মে আপনাকে স্বাগতম", templates.welcomeEmail(name, url, accountType), "welcome", { name, role: accountType, url });
}

export function sendVerificationEmail(email: string, name: string, token: string) {
  const url = appUrl(`/verify-email?token=${encodeURIComponent(token)}`); return send(email, "ইমেইল ঠিকানা যাচাই করুন", templates.verificationEmail(name, url), "email_verification", { name, url });
}

export function sendPasswordResetEmail(email: string, name: string, token: string) {
  const url = appUrl(`/reset-password?token=${encodeURIComponent(token)}`); return send(email, "পাসওয়ার্ড নতুন করে সেট করুন", templates.passwordResetEmail(name, url), "password_reset", { name, url });
}

export function sendPasswordChangedEmail(email: string, name: string) {
  return send(email, "আপনার পাসওয়ার্ড পরিবর্তিত হয়েছে", templates.passwordChangedEmail(name), "password_changed", { name });
}

export function sendTestEmail(email: string, name: string) {
  return send(email, "কৃষি সরাসরি - SMTP পরীক্ষা", templates.testEmail(name), "smtp_test", { name });
}

export function sendOrderConfirmationEmail(input: { email: string; name: string; orderNumber: string; total: string }) {
  const url = appUrl(`/dashboard/orders`); return send(input.email, `অর্ডার নিশ্চিতকরণ: ${input.orderNumber}`, templates.orderConfirmationEmail(input.name, input.orderNumber, input.total, url), "order_confirmation", { ...input, url });
}

export function sendOrderStatusEmail(input: { email: string; name: string; orderNumber: string; status: string }) {
  const url = appUrl("/dashboard/orders"); return send(input.email, `অর্ডার আপডেট: ${input.orderNumber}`, templates.orderStatusEmail(input.name, input.orderNumber, input.status, url), "order_status", { ...input, url });
}

export function sendBuyerInquiryNotificationEmail(input: { email: string; farmerName: string; buyerName: string; productName: string; message: string; conversationUrl: string }) {
  const url = safeAppUrl(input.conversationUrl); return send(input.email, `আপনার পণ্যে নতুন আগ্রহ: ${input.productName}`, templates.buyerInquiryEmail(input.farmerName, input.buyerName, input.productName, input.message, url), "buyer_inquiry", { name: input.farmerName, ...input, url });
}

export function sendFarmerMessageNotificationEmail(input: { email: string; buyerName: string; farmerName: string; message: string; conversationUrl: string }) {
  const url = safeAppUrl(input.conversationUrl); return send(input.email, "কৃষকের কাছ থেকে নতুন বার্তা", templates.farmerMessageEmail(input.buyerName, input.farmerName, input.message, url), "farmer_message", { name: input.buyerName, ...input, url });
}

export function sendAdminNotificationEmail(input: { email: string; adminName: string; title: string; details: string; adminUrl?: string }) {
  const url = safeAppUrl(input.adminUrl ?? "/admin"); return send(input.email, `অ্যাডমিন বিজ্ঞপ্তি: ${input.title}`, templates.adminNotificationEmail(input.adminName, input.title, input.details, url), "admin_notification", { name: input.adminName, ...input, url });
}

function safeAppUrl(path: string) {
  const base = (process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL)?.trim();
  if (!base) throw new Error("APP_URL or NEXT_PUBLIC_APP_URL is required to send action links");
  const url = new URL(path, base);
  if (url.origin !== new URL(base).origin) throw new Error("Email link must use the configured application origin");
  return url.toString();
}

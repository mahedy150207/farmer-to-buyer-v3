import nodemailer, { type Transporter } from "nodemailer";
import { createHash } from "node:crypto";
import { getEffectiveSmtpSettings, type SmtpSettings } from "@/services/email-config-service";
import * as templates from "@/services/email-templates";

let transport: { fingerprint: string; client: Transporter } | null = null;

async function getTransport() {
  const settings = await getEffectiveSmtpSettings();
  if (!settings) throw new Error("EMAIL_DELIVERY_UNAVAILABLE");
  const fingerprint = createHash("sha256").update(JSON.stringify(settings)).digest("hex");
  if (transport?.fingerprint === fingerprint) return { client: transport.client, settings };
  const client = nodemailer.createTransport({
    host: settings.host, port: settings.port, secure: settings.secure,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
    auth: { user: settings.username, pass: settings.password },
  });
  transport = { fingerprint, client };
  return { client, settings };
}

export async function isEmailDeliveryConfigured() {
  try { await getTransport(); return true; } catch { return false; }
}

export async function verifySmtpConfiguration(settings?: SmtpSettings) {
  if (settings) {
    const client = nodemailer.createTransport({ host: settings.host, port: settings.port, secure: settings.secure, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000, auth: { user: settings.username, pass: settings.password } });
    await client.verify();
    return;
  }
  const { client } = await getTransport();
  await client.verify();
}

async function send(to: string, subject: string, content: templates.EmailContent) {
  const { client, settings } = await getTransport();
  await client.sendMail({ from: { name: settings.fromName, address: settings.fromEmail }, to, subject, text: content.text, html: content.html });
}

function appUrl(path: string) {
  const base = process.env.APP_URL?.trim();
  if (!base) throw new Error("APP_URL is required to send action links");
  return new URL(path, base).toString();
}

export function sendWelcomeEmail(email: string, name: string) {
  return send(email, "কৃষক থেকে ক্রেতায় আপনাকে স্বাগতম", templates.welcomeEmail(name, appUrl("/dashboard")));
}

export function sendVerificationEmail(email: string, name: string, token: string) {
  return send(email, "ইমেইল ঠিকানা যাচাই করুন", templates.verificationEmail(name, appUrl(`/verify-email?token=${encodeURIComponent(token)}`)));
}

export function sendPasswordResetEmail(email: string, name: string, token: string) {
  return send(email, "পাসওয়ার্ড নতুন করে সেট করুন", templates.passwordResetEmail(name, appUrl(`/reset-password?token=${encodeURIComponent(token)}`)));
}

export function sendPasswordChangedEmail(email: string, name: string) {
  return send(email, "আপনার পাসওয়ার্ড পরিবর্তিত হয়েছে", templates.passwordChangedEmail(name));
}

export function sendOrderConfirmationEmail(input: { email: string; name: string; orderNumber: string; total: string }) {
  return send(input.email, `অর্ডার নিশ্চিতকরণ: ${input.orderNumber}`, templates.orderConfirmationEmail(input.name, input.orderNumber, input.total, appUrl(`/dashboard/orders`)));
}

export function sendOrderStatusEmail(input: { email: string; name: string; orderNumber: string; status: string }) {
  return send(input.email, `অর্ডার আপডেট: ${input.orderNumber}`, templates.orderStatusEmail(input.name, input.orderNumber, input.status, appUrl("/dashboard/orders")));
}

export function sendBuyerInquiryNotificationEmail(input: { email: string; farmerName: string; buyerName: string; productName: string; message: string; conversationUrl: string }) {
  return send(input.email, `আপনার পণ্যে নতুন আগ্রহ: ${input.productName}`, templates.buyerInquiryEmail(input.farmerName, input.buyerName, input.productName, input.message, safeAppUrl(input.conversationUrl)));
}

export function sendFarmerMessageNotificationEmail(input: { email: string; buyerName: string; farmerName: string; message: string; conversationUrl: string }) {
  return send(input.email, "কৃষকের কাছ থেকে নতুন বার্তা", templates.farmerMessageEmail(input.buyerName, input.farmerName, input.message, safeAppUrl(input.conversationUrl)));
}

export function sendAdminNotificationEmail(input: { email: string; adminName: string; title: string; details: string; adminUrl?: string }) {
  return send(input.email, `অ্যাডমিন বিজ্ঞপ্তি: ${input.title}`, templates.adminNotificationEmail(input.adminName, input.title, input.details, safeAppUrl(input.adminUrl ?? "/admin")));
}

function safeAppUrl(path: string) {
  const base = process.env.APP_URL?.trim();
  if (!base) throw new Error("APP_URL is required to send action links");
  const url = new URL(path, base);
  if (url.origin !== new URL(base).origin) throw new Error("Email link must use the configured application origin");
  return url.toString();
}

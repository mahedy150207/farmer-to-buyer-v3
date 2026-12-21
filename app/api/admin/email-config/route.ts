import { NextResponse } from "next/server";
import { AuthorizationError, requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { getEmailConfigForAdmin, removeEmailConfig, saveEmailConfig } from "@/services/email-config-service";
import { recordAdminActivity } from "@/services/admin-audit";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

function authorizationResponse(error: unknown) {
  if (error instanceof AuthorizationError) return NextResponse.json({ error: error.message }, { status: error.status });
  throw error;
}

export async function GET() {
  try {
    await requireRole("admin");
    return NextResponse.json({ config: await getEmailConfigForAdmin() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return authorizationResponse(error); }
}

export async function PUT(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const admin = await requireRole("admin");
    const rate = await checkRateLimit(request, "admin-email-settings", 20, 60 * 1000, admin.id);
    if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many email configuration changes. Try again shortly.");
    let raw: unknown;
    try { raw = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
    const body = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : null;
    if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    const host = typeof body.host === "string" ? body.host.trim() : "";
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const fromEmail = typeof body.fromEmail === "string" ? body.fromEmail.trim().toLowerCase() : "";
    const fromName = typeof body.fromName === "string" ? body.fromName.trim() : "";
    const port = Number(body.port);
    const password = typeof body.password === "string" && body.password.length ? body.password : undefined;
    if (!host || host.length > 255 || !username || username.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fromEmail) || fromEmail.length > 254 || !fromName || fromName.length > 160 || !Number.isInteger(port) || port < 1 || port > 65535 || typeof body.secure !== "boolean" || typeof body.enabled !== "boolean" || (password && password.length > 1024)) return NextResponse.json({ error: "Provide valid SMTP host, port, username, sender, connection, and active settings." }, { status: 400 });
    try {
      await saveEmailConfig({ host, port, username, fromEmail, fromName, secure: body.secure, enabled: body.enabled, password });
    } catch (error) {
      if (error instanceof Error && (error.message === "SMTP_PASSWORD_REQUIRED" || error.message.includes("EMAIL_ENCRYPTION_KEY"))) return NextResponse.json({ error: error.message === "SMTP_PASSWORD_REQUIRED" ? "Enter an SMTP password before saving this configuration." : "Configure EMAIL_ENCRYPTION_KEY on the server before saving SMTP credentials." }, { status: 503 });
      throw error;
    }
    await recordAdminActivity(admin, "email_config.update", "EmailConfig", undefined, request, { host, fromEmail, enabled: body.enabled });
    return NextResponse.json({ config: await getEmailConfigForAdmin() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return authorizationResponse(error); }
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const admin = await requireRole("admin");
    const rate = await checkRateLimit(request, "admin-email-settings", 20, 60 * 1000, admin.id);
    if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many email configuration changes. Try again shortly.");
    await removeEmailConfig();
    await recordAdminActivity(admin, "email_config.delete", "EmailConfig", undefined, request);
    return NextResponse.json({ config: await getEmailConfigForAdmin() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return authorizationResponse(error); }
}

import { NextResponse } from "next/server";
import { AuthorizationError, requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { getSafeSmtpError, sendTestEmail, verifySmtpConfiguration } from "@/services/email-service";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const admin = await requireRole("admin");
    const rate = await checkRateLimit(request, "admin-email-test", 5, 60 * 60 * 1000, admin.id);
    if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many email tests. Try again later.");
    let recipient = "";
    try {
      const body = await request.json();
      recipient = typeof body?.recipient === "string" ? body.recipient.trim().toLowerCase() : "";
    } catch {
      recipient = "";
    }
    if (recipient && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) || recipient.length > 254)) {
      return NextResponse.json({ error: "সঠিক প্রাপকের ইমেইল ঠিকানা দিন।" }, { status: 400 });
    }
    await verifySmtpConfiguration();
    if (!recipient) return NextResponse.json({ success: true, message: "SMTP সংযোগ সফলভাবে যাচাই হয়েছে।" }, { headers: { "Cache-Control": "no-store" } });
    await sendTestEmail(recipient, admin.name);
    return NextResponse.json({ success: true, message: "টেস্ট ইমেইল সফলভাবে পাঠানো হয়েছে।" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthorizationError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("SMTP test failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: getSafeSmtpError(error) }, { status: 503 });
  }
}

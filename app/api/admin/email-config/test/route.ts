import { NextResponse } from "next/server";
import { AuthorizationError, requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { sendTestEmail, verifySmtpConfiguration } from "@/services/email-service";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const admin = await requireRole("admin");
    const rate = await checkRateLimit(request, "admin-email-test", 5, 60 * 60 * 1000, admin.id);
    if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many email tests. Try again later.");
    await verifySmtpConfiguration();
    await sendTestEmail(admin.email, admin.name);
    return NextResponse.json({ success: true, message: "Test email sent to your account email." }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthorizationError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("SMTP test failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "SMTP verification or test email failed." }, { status: 503 });
  }
}

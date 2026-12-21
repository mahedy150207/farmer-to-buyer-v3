import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import ContactRequest from "@/models/ContactRequest";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধটি গ্রহণ করা যায়নি।" }, { status: 403 });
  const rate = await checkRateLimit(request, "contact-form", 5, 60 * 60 * 1000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many messages. Try again later.");
  let raw: unknown;
  try { raw = await request.json(); } catch { return NextResponse.json({ error: "সঠিক তথ্য দিয়ে আবার চেষ্টা করুন।" }, { status: 400 }); }
  const body = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || subject.length < 2 || subject.length > 200 || message.length < 10 || message.length > 5000) return NextResponse.json({ error: "সব ঘর সঠিকভাবে পূরণ করুন।" }, { status: 400 });
  await connectToDatabase();
  await ContactRequest.create({ name, email, subject, message });
  return NextResponse.json({ message: "আপনার বার্তা পেয়েছি। যোগাযোগ করার জন্য ধন্যবাদ।" }, { status: 201 });
}

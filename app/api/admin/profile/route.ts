import { NextResponse } from "next/server";
import { AuthorizationError, requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import { recordAdminActivity } from "@/services/admin-audit";

export const runtime = "nodejs";
function auth(error: unknown) { if (error instanceof AuthorizationError) return NextResponse.json({ error: "অ্যাডমিন প্রবেশাধিকার প্রয়োজন।" }, { status: error.status }); throw error; }
export async function GET() {
  let admin; try { admin = await requireRole("admin"); } catch (error) { return auth(error); }
  return NextResponse.json({ profile: { id: String(admin._id), name: admin.name, email: admin.email, phone: admin.phone ?? "", profileImage: admin.profileImage ?? "", createdAt: admin.createdAt.toISOString() } }, { headers: { "Cache-Control": "no-store" } });
}
export async function PATCH(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let admin; try { admin = await requireRole("admin"); } catch (error) { return auth(error); }
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "তথ্য সঠিক নয়।" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "তথ্য সঠিক নয়।" }, { status: 400 });
  const value = body as Record<string, unknown>; const name = typeof value.name === "string" ? value.name.trim() : ""; const phone = typeof value.phone === "string" ? value.phone.trim() : "";
  if (!name || name.length > 100 || phone.length > 32) return NextResponse.json({ error: "নাম বা ফোন নম্বর সঠিকভাবে দিন।" }, { status: 400 });
  await connectToDatabase(); const updated = await User.findOneAndUpdate({ _id: admin._id, role: "admin", accountStatus: "active", isActive: true }, { $set: { name, phone } }, { new: true }).select("name email phone profileImage createdAt");
  if (!updated) return NextResponse.json({ error: "অ্যাডমিন প্রোফাইল পাওয়া যায়নি।" }, { status: 404 });
  await recordAdminActivity(admin, "admin_profile.update", "User", String(admin._id), request);
  return NextResponse.json({ profile: { id: String(admin._id), name: updated.name, email: updated.email, phone: updated.phone ?? "", profileImage: updated.profileImage ?? "", createdAt: updated.createdAt.toISOString() } });
}

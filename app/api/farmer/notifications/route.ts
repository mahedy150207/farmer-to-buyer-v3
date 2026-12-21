import { NextResponse, type NextRequest } from "next/server";
import { Types } from "mongoose";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import Notification from "@/models/Notification";

export async function PATCH(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let farmer; try { farmer = await requireRole("farmer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "অনুরোধ সঠিক নয়।" }, { status: 400 }); }
  await connectToDatabase(); const filter = { userId: farmer._id, readAt: { $exists: false } };
  if (body && typeof body === "object" && "id" in body && typeof body.id === "string") { if (!Types.ObjectId.isValid(body.id)) return NextResponse.json({ error: "নোটিফিকেশনটি পাওয়া যায়নি।" }, { status: 404 }); Object.assign(filter, { _id: body.id }); }
  await Notification.updateMany(filter, { $set: { readAt: new Date() } }); return NextResponse.json({ success: true });
}

import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import Conversation from "@/models/Conversation";
import FarmerProfile from "@/models/FarmerProfile";
import User from "@/models/User";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "কৃষকের সঙ্গে যোগাযোগ করতে ক্রেতা হিসেবে লগইন করুন।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "conversation-create", 30, 60 * 60 * 1000, buyer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many conversations. Try again later.");
  let farmerId = ""; try { const body = await request.json(); if (body && typeof body.farmerId === "string") farmerId = body.farmerId; } catch { /* invalid body below */ }
  if (!Types.ObjectId.isValid(farmerId) || farmerId === String(buyer._id)) return NextResponse.json({ error: "কৃষককে পাওয়া যায়নি।" }, { status: 404 });
  await connectToDatabase();
  const farmer = await User.findOne({ _id: farmerId, role: "farmer", accountStatus: "active", isActive: true, isEmailVerified: true }).select("_id");
  if (!farmer || !await FarmerProfile.exists({ userId: farmer._id, verificationStatus: "verified" })) return NextResponse.json({ error: "যাচাইকৃত কৃষককে পাওয়া যায়নি।" }, { status: 404 });
  let conversation = await Conversation.findOne({ participants: { $all: [buyer._id, farmer._id], $size: 2 }, productId: { $exists: false }, status: "open" });
  if (!conversation) conversation = await Conversation.create({ participants: [buyer._id, farmer._id], status: "open" });
  return NextResponse.json({ id: String(conversation._id) }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}

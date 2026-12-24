import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Notification from "@/models/Notification";
import User from "@/models/User";
import FarmerProfile from "@/models/FarmerProfile";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "buyer-message-send", 120, 60 * 60 * 1000, buyer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many messages. Try again later.");
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  await connectToDatabase(); const conversation = await Conversation.findOne({ _id: id, participants: buyer._id }); if (!conversation) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  const farmerId = conversation.participants.find((participant) => String(participant) !== String(buyer._id));
  if (!farmerId || !await User.exists({ _id: farmerId, role: "farmer", accountStatus: "active", isActive: true, isEmailVerified: true })) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  if (await FarmerProfile.exists({ userId: farmerId, verificationStatus: "rejected" })) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  await Message.updateMany({ conversationId: conversation._id, recipientId: buyer._id, readAt: { $exists: false }, deletedAt: { $exists: false } }, { $set: { readAt: new Date() } });
  const messages = await Message.find({ conversationId: conversation._id, deletedAt: { $exists: false } }).sort({ createdAt: 1 }).limit(200).lean();
  return NextResponse.json({ messages: messages.map((item) => ({ id: String(item._id), senderId: String(item.senderId), body: item.body, createdAt: item.createdAt.toISOString() })) }, { headers: { "Cache-Control": "private, no-store" } });
}
export async function POST(request: NextRequest, { params }: Context) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "buyer-message-send", 120, 60 * 60 * 1000, buyer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many messages. Try again later.");
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "বার্তা সঠিক নয়।" }, { status: 400 }); }
  const text = body && typeof body === "object" && "body" in body && typeof body.body === "string" ? body.body.trim() : "";
  if (!text || text.length > 5000) return NextResponse.json({ error: "বার্তা ১ থেকে ৫০০০ অক্ষরের মধ্যে লিখুন।" }, { status: 400 });
  await connectToDatabase(); const conversation = await Conversation.findOne({ _id: id, participants: buyer._id, status: "open" });
  if (!conversation) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি বা বন্ধ আছে।" }, { status: 404 });
  const farmerId = conversation.participants.find((id) => String(id) !== String(buyer._id)); if (!farmerId) return NextResponse.json({ error: "কৃষককে পাওয়া যায়নি।" }, { status: 404 });
  if (!await User.exists({ _id: farmerId, role: "farmer", accountStatus: "active", isActive: true, isEmailVerified: true })) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  if (await FarmerProfile.exists({ userId: farmerId, verificationStatus: "rejected" })) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  const message = await Message.create({ conversationId: conversation._id, senderId: buyer._id, recipientId: farmerId, body: text });
  await Conversation.updateOne({ _id: conversation._id, participants: buyer._id }, { $set: { lastMessageId: message._id, lastMessageAt: message.createdAt } });
  await Promise.allSettled([Notification.create({ userId: farmerId, type: "new_message", title: "ক্রেতার নতুন বার্তা", body: text.slice(0, 160), link: `/messages?conversation=${conversation._id}`, metadata: { conversationId: String(conversation._id), messageId: String(message._id) } })]);
  return NextResponse.json({ success: true, id: String(message._id), createdAt: message.createdAt.toISOString() }, { status: 201 });
}

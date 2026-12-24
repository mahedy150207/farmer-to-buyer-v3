import { NextResponse, type NextRequest } from "next/server";
import { Types } from "mongoose";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Notification from "@/models/Notification";
import User from "@/models/User";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
  let farmer; try { farmer = await requireRole("farmer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "farmer-message-send", 120, 60 * 60 * 1000, farmer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many messages. Try again later.");
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  await connectToDatabase(); const conversation = await Conversation.findOne({ _id: id, participants: farmer._id }); if (!conversation) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  const buyerId = conversation.participants.find((participant) => String(participant) !== String(farmer._id));
  if (!buyerId || !await User.exists({ _id: buyerId, accountStatus: "active", isActive: true, isEmailVerified: true })) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  await Message.updateMany({ conversationId: conversation._id, recipientId: farmer._id, readAt: { $exists: false }, deletedAt: { $exists: false } }, { $set: { readAt: new Date() } });
  const messages = await Message.find({ conversationId: conversation._id, deletedAt: { $exists: false } }).sort({ createdAt: 1 }).limit(200).lean();
  return NextResponse.json({ messages: messages.map((message) => ({ id: String(message._id), senderId: String(message.senderId), body: message.body, createdAt: message.createdAt.toISOString() })) });
}
export async function POST(request: NextRequest, { params }: Context) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let farmer; try { farmer = await requireRole("farmer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "farmer-message-send", 120, 60 * 60 * 1000, farmer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many messages. Try again later.");
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "বার্তা সঠিক নয়।" }, { status: 400 }); }
  const text = body && typeof body === "object" && "body" in body && typeof body.body === "string" ? body.body.trim() : "";
  if (text.length < 1 || text.length > 5000) return NextResponse.json({ error: "বার্তা ১ থেকে ৫০০০ অক্ষরের মধ্যে লিখুন।" }, { status: 400 });
  await connectToDatabase(); const conversation = await Conversation.findOne({ _id: id, participants: farmer._id, status: "open" });
  if (!conversation) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি বা বন্ধ আছে।" }, { status: 404 });
  const buyerId = conversation.participants.find((participant) => String(participant) !== String(farmer._id));
  if (!buyerId || !await User.exists({ _id: buyerId, accountStatus: "active", isActive: true, isEmailVerified: true })) return NextResponse.json({ error: "ক্রেতাকে পাওয়া যায়নি।" }, { status: 404 });
  const message = await Message.create({ conversationId: conversation._id, senderId: farmer._id, recipientId: buyerId, body: text });
  await Conversation.updateOne({ _id: conversation._id, participants: farmer._id }, { $set: { lastMessageId: message._id, lastMessageAt: message.createdAt } });
  await Notification.create({ userId: buyerId, type: "new_message", title: "কৃষকের নতুন বার্তা", body: text.slice(0, 160), link: `/messages?conversation=${conversation._id}`, metadata: { conversationId: String(conversation._id), messageId: String(message._id) } }).catch(() => undefined);
  return NextResponse.json({ success: true, id: String(message._id), createdAt: message.createdAt.toISOString() }, { status: 201 });
}

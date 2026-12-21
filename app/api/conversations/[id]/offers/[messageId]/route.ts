import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { getCurrentUser } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Notification from "@/models/Notification";
import Product from "@/models/Product";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string; messageId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  const user = await getCurrentUser(); if (!user || !["buyer", "farmer"].includes(user.role)) return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 });
  const rate = await checkRateLimit(request, "offer-response", 30, 60 * 60 * 1000, user.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many offer responses. Try again later.");
  const { id, messageId } = await params;
  if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(messageId)) return NextResponse.json({ error: "প্রস্তাবটি পাওয়া যায়নি।" }, { status: 404 });
  let decision = ""; try { const body = await request.json(); if (body && typeof body.decision === "string") decision = body.decision; } catch { /* return validation error below */ }
  if (decision !== "accept" && decision !== "reject") return NextResponse.json({ error: "প্রস্তাব গ্রহণ বা প্রত্যাখ্যান বেছে নিন।" }, { status: 400 });
  await connectToDatabase();
  const conversation = await Conversation.findOne({ _id: id, participants: user._id, status: "open" }); if (!conversation) return NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 });
  const offer = await Message.findOne({ _id: messageId, conversationId: conversation._id, kind: "offer", recipientId: user._id, "offer.status": "pending" });
  if (!offer?.offer) return NextResponse.json({ error: "এই প্রস্তাবের উত্তর দেওয়া হয়েছে বা এটি আপনার জন্য নয়।" }, { status: 409 });
  if (decision === "accept") {
    const product = conversation.productId ? await Product.findOne({ _id: conversation.productId, status: "active", availableQuantity: { $gte: offer.offer.quantity } }).select("_id") : null;
    if (!product) return NextResponse.json({ error: "প্রস্তাবিত পরিমাণটি আর উপলব্ধ নেই।" }, { status: 409 });
  }
  const updated = await Message.findOneAndUpdate({ _id: offer._id, conversationId: conversation._id, recipientId: user._id, "offer.status": "pending" }, { $set: { "offer.status": decision === "accept" ? "accepted" : "rejected", "offer.respondedBy": user._id, "offer.respondedAt": new Date() } }, { new: true });
  if (!updated) return NextResponse.json({ error: "অন্য অংশগ্রহণকারী ইতিমধ্যে এই প্রস্তাবে উত্তর দিয়েছেন।" }, { status: 409 });
  const responseBody = decision === "accept" ? `দর প্রস্তাব গ্রহণ করেছি: ৳${updated.offer!.amount} প্রতি একক, ${updated.offer!.quantity} একক।` : "দর প্রস্তাবটি গ্রহণ করতে পারছি না। নতুন প্রস্তাব পাঠাতে পারেন।";
  const responseMessage = await Message.create({ conversationId: conversation._id, senderId: user._id, recipientId: offer.senderId, body: responseBody, kind: "offer-response", relatedMessageId: offer._id });
  await Conversation.updateOne({ _id: conversation._id, participants: user._id }, { $set: { lastMessageId: responseMessage._id, lastMessageAt: responseMessage.createdAt } });
  await Notification.create({ userId: offer.senderId, type: "offer_response", title: decision === "accept" ? "দর প্রস্তাব গ্রহণ করা হয়েছে" : "দর প্রস্তাবের উত্তর এসেছে", body: responseBody, link: user.role === "buyer" ? "/farmer/dashboard#messages" : "/buyer/dashboard#messages", metadata: { conversationId: String(conversation._id), messageId: String(responseMessage._id), offerMessageId: String(offer._id) } }).catch(() => undefined);
  return NextResponse.json({ success: true, status: updated.offer!.status, responseId: String(responseMessage._id) });
}

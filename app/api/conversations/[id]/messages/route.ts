import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { getCurrentUser } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import Conversation from "@/models/Conversation";
import FarmerProfile from "@/models/FarmerProfile";
import Message from "@/models/Message";
import Notification from "@/models/Notification";
import Product from "@/models/Product";
import User from "@/models/User";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { recordAdminActivity } from "@/services/admin-audit";

type Context = { params: Promise<{ id: string }> };
async function access(id: string) {
  const user = await getCurrentUser(); if (!user) return { error: NextResponse.json({ error: "লগইন করুন।" }, { status: 401 }) } as const;
  if (!Types.ObjectId.isValid(id)) return { error: NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 }) } as const;
  await connectToDatabase(); const conversation = await Conversation.findOne({ _id: id, ...(user.role === "admin" ? {} : { participants: user._id }) });
  if (!conversation) return { error: NextResponse.json({ error: "কথোপকথনটি পাওয়া যায়নি।" }, { status: 404 }) } as const;
  return { user, conversation } as const;
}
export async function GET(request: NextRequest, { params }: Context) {
  const { id } = await params; const result = await access(id); if ("error" in result) return result.error;
  const afterValue = request.nextUrl.searchParams.get("after"); const after = afterValue ? new Date(afterValue) : null;
  if (afterValue && (!after || !Number.isFinite(after.getTime()))) return NextResponse.json({ error: "সময়সীমা সঠিক নয়।" }, { status: 400 });
  if (result.user.role !== "admin") await Message.updateMany({ conversationId: result.conversation._id, recipientId: result.user._id, readAt: { $exists: false } }, { $set: { readAt: new Date() } });
  else await recordAdminActivity(result.user, "private_conversation.view", "Conversation", id, request, { access: "messages_api" });
  const query = { conversationId: result.conversation._id, deletedAt: { $exists: false }, ...(after ? { createdAt: { $gt: after } } : {}) };
  const messages = await Message.find(query).sort({ createdAt: after ? 1 : -1 }).limit(100).populate({ path: "senderId", select: "name role profileImage" }).lean();
  if (!after) messages.reverse();
  return NextResponse.json({ conversation: { id: String(result.conversation._id), status: result.conversation.status, productId: result.conversation.productId ? String(result.conversation.productId) : null }, messages: messages.map((message) => ({ id: String(message._id), sender: message.senderId && typeof message.senderId === "object" ? { id: String((message.senderId as { _id: unknown })._id), name: (message.senderId as { name?: string }).name ?? "ব্যবহারকারী", role: (message.senderId as { role?: string }).role ?? "", profileImage: (message.senderId as { profileImage?: string }).profileImage ?? "" } : { id: String(message.senderId), name: "ব্যবহারকারী", role: "", profileImage: "" }, body: message.body, kind: message.kind ?? "text", offer: message.offer ? { amount: message.offer.amount, quantity: message.offer.quantity, status: message.offer.status, respondedAt: message.offer.respondedAt?.toISOString() ?? null } : null, relatedMessageId: message.relatedMessageId ? String(message.relatedMessageId) : null, readAt: message.readAt?.toISOString() ?? null, createdAt: message.createdAt.toISOString() })) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest, { params }: Context) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  const { id } = await params; const result = await access(id); if ("error" in result) return result.error;
  const rate = await checkRateLimit(request, "conversation-message", 60, 60 * 60 * 1000, result.user.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many messages. Try again later.");
  if (!["buyer", "farmer"].includes(result.user.role)) return NextResponse.json({ error: "অ্যাডমিন অ্যাকাউন্ট থেকে বার্তা পাঠানো যাবে না।" }, { status: 403 });
  if (result.conversation.status !== "open") return NextResponse.json({ error: "কথোপকথনটি বন্ধ আছে।" }, { status: 409 });
  let body: Record<string, unknown>; try { const value = await request.json(); if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(); body = value as Record<string, unknown>; } catch { return NextResponse.json({ error: "বার্তার তথ্য সঠিক নয়।" }, { status: 400 }); }
  const text = typeof body.body === "string" ? body.body.trim() : ""; const kind = typeof body.kind === "string" ? body.kind : "text";
  if (!["text", "inquiry", "offer"].includes(kind) || !text || text.length > 5000) return NextResponse.json({ error: "বার্তা ১ থেকে ৫০০০ অক্ষরের মধ্যে লিখুন।" }, { status: 400 });
  const otherId = result.conversation.participants.find((participant) => String(participant) !== String(result.user._id));
  const recipient = otherId ? await User.findOne({ _id: otherId, role: result.user.role === "buyer" ? "farmer" : "buyer", accountStatus: "active", isActive: true, isEmailVerified: true }).select("_id name") : null;
  if (!recipient) return NextResponse.json({ error: "অন্য অংশগ্রহণকারীকে পাওয়া যায়নি।" }, { status: 404 });
  let offer: { amount: number; quantity: number; status: "pending" } | undefined;
  if (kind === "offer") {
    const amount = Number(body.amount); const quantity = Number(body.quantity);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000 || !Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000) return NextResponse.json({ error: "দর বা পরিমাণ সঠিকভাবে লিখুন।" }, { status: 400 });
    if (!result.conversation.productId) return NextResponse.json({ error: "পণ্যের সঙ্গে যুক্ত কথোপকথনে দর প্রস্তাব পাঠানো যাবে।" }, { status: 400 });
    const product = await Product.findOne({ _id: result.conversation.productId, status: "active" }).select("farmerId availableQuantity");
    if (!product || (result.user.role === "farmer" ? String(product.farmerId) !== String(result.user._id) : String(product.farmerId) !== String(recipient._id)) || quantity > product.availableQuantity) return NextResponse.json({ error: "পণ্য বা উপলব্ধ পরিমাণ বদলে গেছে।" }, { status: 409 });
    if (result.user.role === "farmer" && await FarmerProfile.exists({ userId: result.user._id, verificationStatus: "rejected" })) return NextResponse.json({ error: "আপনার কৃষক প্রোফাইলটি অনুমোদিত নয়।" }, { status: 403 });
    offer = { amount, quantity, status: "pending" };
  }
  const message = await Message.create({ conversationId: result.conversation._id, senderId: result.user._id, recipientId: recipient._id, body: text, kind, ...(offer ? { offer } : {}) });
  await Conversation.updateOne({ _id: result.conversation._id, participants: result.user._id }, { $set: { lastMessageId: message._id, lastMessageAt: message.createdAt } });
  await Notification.create({ userId: recipient._id, type: kind === "offer" ? "purchase_offer" : "new_message", title: kind === "offer" ? "নতুন মূল্য প্রস্তাব" : kind === "inquiry" ? "নতুন পণ্য জিজ্ঞাসা" : "নতুন বার্তা", body: text.slice(0, 180), link: result.user.role === "buyer" ? "/farmer/dashboard#messages" : "/buyer/dashboard#messages", metadata: { conversationId: String(result.conversation._id), messageId: String(message._id), kind } }).catch(() => undefined);
  return NextResponse.json({ success: true, id: String(message._id), createdAt: message.createdAt.toISOString() }, { status: 201 });
}

import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { getCurrentUser, requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import Conversation from "@/models/Conversation";
import FarmerProfile from "@/models/FarmerProfile";
import Message from "@/models/Message";
import Product from "@/models/Product";
import User from "@/models/User";

export async function GET() {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "লগইন করুন।" }, { status: 401 });
  await connectToDatabase();
  const conversations = await Conversation.find(user.role === "admin" ? {} : { participants: user._id }).sort({ lastMessageAt: -1, updatedAt: -1 }).limit(user.role === "admin" ? 200 : 100).populate({ path: "participants", select: "name role profileImage" }).populate({ path: "productId", select: "name slug price unit category availableQuantity imageAssets images" }).lean();
  const ids = conversations.map((item) => item._id);
  const [latest, unreadRows] = ids.length ? await Promise.all([
    Message.aggregate([{ $match: { conversationId: { $in: ids } } }, { $sort: { createdAt: -1 } }, { $group: { _id: "$conversationId", item: { $first: "$$ROOT" } } }]),
    user.role === "admin" ? Promise.resolve([]) : Message.aggregate([{ $match: { conversationId: { $in: ids }, recipientId: user._id, readAt: { $exists: false } } }, { $group: { _id: "$conversationId", count: { $sum: 1 } } }]),
  ]) : [[], []];
  const latestMap = new Map(latest.map((item) => [String(item._id), item.item])); const unreadMap = new Map(unreadRows.map((item) => [String(item._id), item.count]));
  return NextResponse.json({ conversations: conversations.map((conversation) => {
    const participants = conversation.participants as Array<{ _id: unknown; name?: string; role?: string; profileImage?: string }>;
    const other = participants.find((participant) => String(participant._id) !== String(user._id));
    const product = conversation.productId && typeof conversation.productId === "object" ? conversation.productId as { _id?: unknown; name?: string; slug?: string; price?: number; unit?: string; category?: string; availableQuantity?: number; imageAssets?: Array<{ optimizedUrl?: string }>; images?: string[] } : null;
    const lastMessage = latestMap.get(String(conversation._id));
    return { id: String(conversation._id), status: conversation.status, participant: { id: other ? String(other._id) : "", name: other?.name ?? "ব্যবহারকারী", role: other?.role ?? "", profileImage: other?.profileImage ?? "" }, product: product ? { id: String(product._id ?? ""), name: product.name ?? "পণ্য", slug: product.slug ?? "", price: product.price ?? 0, unit: product.unit ?? "", category: product.category ?? "", availableQuantity: product.availableQuantity ?? 0, image: product.imageAssets?.[0]?.optimizedUrl ?? product.images?.[0] ?? "" } : null, lastMessage: lastMessage ? { id: String(lastMessage._id), body: lastMessage.body, kind: lastMessage.kind ?? "text", senderId: String(lastMessage.senderId), createdAt: lastMessage.createdAt.toISOString() } : null, unread: unreadMap.get(String(conversation._id)) ?? 0, updatedAt: conversation.lastMessageAt?.toISOString() ?? conversation.updatedAt.toISOString() };
  }) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let user; try { user = await requireRole("buyer", "farmer"); } catch { return NextResponse.json({ error: "ক্রেতা বা কৃষক হিসেবে লগইন করুন।" }, { status: 401 }); }
  let body: Record<string, unknown>; try { const value = await request.json(); if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(); body = value as Record<string, unknown>; } catch { return NextResponse.json({ error: "তথ্য সঠিক নয়।" }, { status: 400 }); }
  const productId = typeof body.productId === "string" ? body.productId.trim() : "";
  if (!productId || productId.length > 180) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি।" }, { status: 404 });
  const productSelector = Types.ObjectId.isValid(productId) ? { $or: [{ _id: productId }, { slug: productId }] } : { slug: productId };
  await connectToDatabase(); const product = await Product.findOne({ ...productSelector, status: { $in: ["active", "sold_out"] } }).select("farmerId name slug");
  if (!product) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি।" }, { status: 404 });
  let otherId: Types.ObjectId;
  if (user.role === "buyer") {
    if (String(product.farmerId) === String(user._id)) return NextResponse.json({ error: "নিজের পণ্যে কথোপকথন শুরু করা যাবে না।" }, { status: 400 });
    otherId = product.farmerId as Types.ObjectId;
    const farmer = await User.findOne({ _id: otherId, role: "farmer", accountStatus: "active", isActive: true, isEmailVerified: true }).select("_id");
    if (!farmer || !await FarmerProfile.exists({ userId: otherId, verificationStatus: "verified" })) return NextResponse.json({ error: "কৃষকের প্রোফাইলটি পাওয়া যায়নি।" }, { status: 404 });
  } else {
    const buyerId = typeof body.participantId === "string" ? body.participantId : "";
    if (!Types.ObjectId.isValid(buyerId) || String(product.farmerId) !== String(user._id)) return NextResponse.json({ error: "ক্রেতা বা পণ্যটি পাওয়া যায়নি।" }, { status: 404 });
    const buyer = await User.findOne({ _id: buyerId, role: "buyer", accountStatus: "active", isActive: true, isEmailVerified: true }).select("_id");
    if (!buyer) return NextResponse.json({ error: "ক্রেতার অ্যাকাউন্টটি পাওয়া যায়নি।" }, { status: 404 }); otherId = buyer._id;
  }
  let conversation = await Conversation.findOne({ productId: product._id, participants: { $all: [user._id, otherId], $size: 2 }, status: "open" });
  if (!conversation) conversation = await Conversation.create({ productId: product._id, participants: [user._id, otherId], status: "open" });
  return NextResponse.json({ id: String(conversation._id), product: { name: product.name, slug: product.slug } }, { status: 201 });
}

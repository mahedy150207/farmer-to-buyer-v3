import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import { withMongoTransaction } from "@/lib/mongo-transaction";
import Conversation from "@/models/Conversation";
import FarmerProfile from "@/models/FarmerProfile";
import Message from "@/models/Message";
import Notification from "@/models/Notification";
import Order from "@/models/Order";
import OrderItem from "@/models/OrderItem";
import Product from "@/models/Product";
import User from "@/models/User";
import { sendOrderConfirmationEmail } from "@/services/email-service";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function GET() {
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  await connectToDatabase(); const orders = await Order.find({ buyerId: buyer._id }).sort({ createdAt: -1 }).limit(100).lean();
  const items = orders.length ? await OrderItem.find({ orderId: { $in: orders.map((order) => order._id) } }).lean() : [];
  return NextResponse.json({ orders: orders.map((order) => ({ id: String(order._id), orderNumber: order.orderNumber, status: order.status, subtotal: order.subtotal, deliveryFee: order.deliveryFee, total: order.total, paymentStatus: order.paymentStatus, deliveryAddress: order.deliveryAddress, district: order.district, upazila: order.upazila, notes: order.notes, receivedAt: order.receivedAt ?? null, createdAt: order.createdAt, items: items.filter((item) => String(item.orderId) === String(order._id)).map((item) => ({ name: item.name, quantity: item.quantity, unit: item.unit, lineTotal: item.lineTotal })) })) }, { headers: { "Cache-Control": "private, no-store" } });
}
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "ক্রেতা হিসেবে লগইন করুন।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "buyer-order-create", 20, 60 * 60 * 1000, buyer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many order requests. Try again later.");
  let body: Record<string, unknown>; try { const raw = await request.json(); if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(); body = raw as Record<string, unknown>; } catch { return NextResponse.json({ error: "অর্ডারের তথ্য সঠিক নয়।" }, { status: 400 }); }
  const productId = typeof body.productId === "string" ? body.productId : "";
  const quantity = typeof body.quantity === "number" ? body.quantity : Number(body.quantity);
  const address = typeof body.deliveryAddress === "string" ? body.deliveryAddress.trim().slice(0, 500) : "";
  const district = typeof body.district === "string" ? body.district.trim().slice(0, 100) : "";
  const upazila = typeof body.upazila === "string" ? body.upazila.trim().slice(0, 100) : "";
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : "";
  const offerId = typeof body.offerId === "string" ? body.offerId : "";
  if (!Types.ObjectId.isValid(productId) || !Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000 || !address || !district || !upazila) return NextResponse.json({ error: "পণ্য, পরিমাণ ও ডেলিভারির ঠিকানা সঠিকভাবে দিন।" }, { status: 400 });
  await connectToDatabase();
  const product = await Product.findOne({ _id: productId, status: "active" }).select("farmerId name category slug price unit district upazila availableQuantity");
  if (!product || product.availableQuantity < quantity) return NextResponse.json({ error: "এই পরিমাণ পণ্য এখন উপলব্ধ নেই।" }, { status: 409 });
  const farmer = await User.findOne({ _id: product.farmerId, role: "farmer", accountStatus: "active", isActive: true, isEmailVerified: true }).select("_id name email");
  if (!farmer || await FarmerProfile.exists({ userId: farmer._id, verificationStatus: "rejected" })) return NextResponse.json({ error: "কৃষকের পণ্যটি এখন অর্ডার করা যাচ্ছে না।" }, { status: 409 });
  let acceptedOffer: Awaited<ReturnType<typeof Message.findOne>> = null;
  let unitPrice = product.price;
  if (offerId) {
    if (!Types.ObjectId.isValid(offerId)) return NextResponse.json({ error: "দর প্রস্তাবটি পাওয়া যায়নি।" }, { status: 404 });
    acceptedOffer = await Message.findOne({ _id: offerId, kind: "offer", "offer.status": "accepted", "offer.quantity": quantity, $or: [{ senderId: buyer._id, recipientId: farmer._id }, { senderId: farmer._id, recipientId: buyer._id }], "offer.orderId": { $exists: false } });
    if (!acceptedOffer?.offer) return NextResponse.json({ error: "গৃহীত দর প্রস্তাবটি আর ব্যবহার করা যাচ্ছে না।" }, { status: 409 });
    const offerConversation = await Conversation.findOne({ _id: acceptedOffer.conversationId, productId: product._id, participants: { $all: [buyer._id, farmer._id], $size: 2 } }).select("_id");
    if (!offerConversation) return NextResponse.json({ error: "এই প্রস্তাবটি পণ্যের সঙ্গে মেলেনি।" }, { status: 409 });
    unitPrice = acceptedOffer.offer.amount;
  }
  const subtotal = Math.round(unitPrice * quantity * 100) / 100;
  if (subtotal <= 0) return NextResponse.json({ error: "অর্ডারের মোট মূল্য শূন্যের বেশি হতে হবে।" }, { status: 400 });
  const orderNumber = `KB-${Date.now().toString(36).toUpperCase()}-${randomBytes(5).toString("hex").toUpperCase()}`;
  let order: { _id: Types.ObjectId; orderNumber: string };
  let reservedWithoutTx = 0;
  try {
    const created = await withMongoTransaction(async (session) => {
      reservedWithoutTx = 0;
      const reserved = await Product.findOneAndUpdate({ _id: product._id, farmerId: farmer._id, status: "active", availableQuantity: { $gte: quantity } }, { $inc: { availableQuantity: -quantity } }, { new: true, ...(session ? { session } : {}) }).select("availableQuantity");
      if (!reserved) throw new Error("INSUFFICIENT_STOCK");
      if (!session) reservedWithoutTx = quantity;
      const [newOrder] = await Order.create([{ buyerId: buyer._id, farmerId: farmer._id, orderNumber, status: "pending", subtotal, deliveryFee: 0, total: subtotal, currency: "BDT", paymentStatus: "unpaid", paymentProvider: "cash_on_delivery", deliveryAddress: address, district, upazila, notes, statusHistory: [{ status: "pending", actorId: buyer._id, note: "ক্রেতা ক্যাশ অন ডেলিভারি অর্ডার পাঠিয়েছেন" }] }], session ? { session } : undefined);
      if (acceptedOffer) {
        const claimedOffer = await Message.findOneAndUpdate({ _id: acceptedOffer._id, "offer.status": "accepted", "offer.orderId": { $exists: false } }, { $set: { "offer.orderId": newOrder._id } }, { new: true, ...(session ? { session } : {}) });
        if (!claimedOffer) throw new Error("OFFER_ALREADY_USED");
      }
      await OrderItem.create([{ orderId: newOrder._id, productId: product._id, farmerId: farmer._id, name: product.name, quantity, unit: product.unit, unitPrice, lineTotal: subtotal }], session ? { session } : undefined);
      return { order: newOrder, availableQuantity: reserved.availableQuantity };
    });
    order = created.order;
    if (created.availableQuantity === 0) await Product.updateOne({ _id: product._id, farmerId: farmer._id, availableQuantity: 0 }, { $set: { status: "sold_out" } });
  } catch (err) {
    if (reservedWithoutTx > 0) {
      await Product.updateOne({ _id: product._id, farmerId: farmer._id }, { $inc: { availableQuantity: reservedWithoutTx } }).catch(() => undefined);
    }
    if (err instanceof Error && err.message === "INSUFFICIENT_STOCK") return NextResponse.json({ error: "অন্য ক্রেতা এই পণ্য কিনেছেন। উপলব্ধ পরিমাণ আবার দেখুন।" }, { status: 409 });
    return NextResponse.json({ error: "অর্ডার তৈরি হয়নি। আবার চেষ্টা করুন।" }, { status: 500 });
  }
  await Promise.allSettled([
    Notification.create({ userId: farmer._id, type: "new_order", title: "নতুন ক্রয় অনুরোধ", body: `${buyer.name} ${product.name} পণ্যের জন্য ${quantity} ${product.unit} অর্ডার করেছেন।`, link: "/farmer/dashboard#orders" }),
    (async () => { const conversationId = await ensureConversation(buyer._id, farmer._id, product._id); const orderMessage = await Message.create({ conversationId, senderId: buyer._id, recipientId: farmer._id, body: `${product.name} — ${quantity} ${product.unit} অর্ডার অনুরোধ পাঠিয়েছি।` }); await Conversation.updateOne({ _id: conversationId, participants: buyer._id }, { $set: { lastMessageId: orderMessage._id, lastMessageAt: orderMessage.createdAt } }); })(),
  ]);
  void sendOrderConfirmationEmail({ email: buyer.email, name: buyer.name, orderNumber, total: `৳${subtotal}` }).catch(() => undefined);
  return NextResponse.json({ success: true, orderId: String(order._id), orderNumber }, { status: 201 });
}

async function ensureConversation(buyerId: Types.ObjectId, farmerId: Types.ObjectId, productId: Types.ObjectId) {
  let conversation = await Conversation.findOne({ productId, participants: { $all: [buyerId, farmerId], $size: 2 }, status: "open" });
  if (!conversation) conversation = await Conversation.create({ productId, participants: [buyerId, farmerId], status: "open" });
  return conversation._id;
}

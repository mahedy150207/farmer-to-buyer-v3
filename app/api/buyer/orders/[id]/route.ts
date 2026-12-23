import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import { withMongoTransaction } from "@/lib/mongo-transaction";
import Order from "@/models/Order";
import OrderItem from "@/models/OrderItem";
import Product from "@/models/Product";
import Notification from "@/models/Notification";
import User from "@/models/User";
import { sendOrderStatusEmail } from "@/services/email-service";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const labels: Record<string, string> = { negotiating: "দরদাম চলছে", confirmed: "নিশ্চিত", cancelled: "বাতিল", delivered: "পৌঁছেছে" };

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "buyer-order-read", 60, 60 * 60 * 1000, buyer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many requests. Try again later.");
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "অর্ডারটি পাওয়া যায়নি।" }, { status: 404 });
  await connectToDatabase();
  const order = await Order.findOne({ _id: id, buyerId: buyer._id }).lean();
  if (!order) return NextResponse.json({ error: "অর্ডারটি পাওয়া যায়নি।" }, { status: 404 });
  const [items, farmer] = await Promise.all([OrderItem.find({ orderId: order._id, farmerId: order.farmerId }).lean(), User.findById(order.farmerId).select("name phone").lean()]);
  return NextResponse.json({ order: { id: String(order._id), orderNumber: order.orderNumber, status: order.status, subtotal: order.subtotal, deliveryFee: order.deliveryFee, total: order.total, paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus, deliveryAddress: order.deliveryAddress, district: order.district, upazila: order.upazila, notes: order.notes, receivedAt: order.receivedAt ?? null, createdAt: order.createdAt, updatedAt: order.updatedAt, farmer: farmer ? { name: farmer.name, phone: farmer.phone } : null, items: items.map((item) => ({ id: String(item._id), productId: String(item.productId), name: item.name, quantity: item.quantity, unit: item.unit, unitPrice: item.unitPrice, lineTotal: item.lineTotal })) } }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "buyer-order-update", 60, 60 * 60 * 1000, buyer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many order changes. Try again later.");
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "অর্ডারটি পাওয়া যায়নি।" }, { status: 404 });
  let body: Record<string, unknown>; try { const raw = await request.json(); if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(); body = raw; } catch { return NextResponse.json({ error: "তথ্য সঠিক নয়।" }, { status: 400 }); }
  const status = typeof body.status === "string" ? body.status : "";
  if (!["negotiating", "confirmed", "cancelled", "delivered"].includes(status)) return NextResponse.json({ error: "এই কাজটি অনুমোদিত নয়।" }, { status: 400 });
  const unitPrice = body.unitPrice === undefined ? undefined : Number(body.unitPrice);
  if (unitPrice !== undefined && (!Number.isFinite(unitPrice) || unitPrice < 0.01 || unitPrice > 1_000_000_000)) return NextResponse.json({ error: "দাম ন্যূনতম ৳০.০১ হতে হবে।" }, { status: 400 });
  await connectToDatabase();
  const order = await Order.findOne({ _id: id, buyerId: buyer._id });
  if (!order) return NextResponse.json({ error: "অর্ডারটি পাওয়া যায়নি।" }, { status: 404 });
  if (status === "negotiating" && !["pending", "accepted", "negotiating"].includes(order.status)) return NextResponse.json({ error: "এই পর্যায়ে দরদাম করা যাবে না।" }, { status: 409 });
  if (status === "confirmed" && order.status !== "accepted") return NextResponse.json({ error: "কৃষক অর্ডার গ্রহণ বা প্রস্তাবিত দাম মেনে নেওয়ার পর নিশ্চিত করুন।" }, { status: 409 });
  if (status === "cancelled" && !["pending", "accepted", "negotiating"].includes(order.status)) return NextResponse.json({ error: "নিশ্চিত অর্ডার বাতিল করা যাবে না।" }, { status: 409 });
  if (status === "delivered" && order.status !== "delivered") return NextResponse.json({ error: "কৃষক পণ্য পৌঁছেছে চিহ্নিত করার পর প্রাপ্তি নিশ্চিত করা যাবে।" }, { status: 409 });
  if (unitPrice !== undefined && status !== "negotiating") return NextResponse.json({ error: "দাম প্রস্তাবের সঙ্গে দরদাম চলছে নির্বাচন করুন।" }, { status: 400 });
  if (unitPrice !== undefined && !["pending", "accepted", "negotiating"].includes(order.status)) return NextResponse.json({ error: "এই পর্যায়ে দাম প্রস্তাব করা যাবে না।" }, { status: 409 });
  let changed = order;
  if (status === "delivered") {
    if (order.receivedAt) return NextResponse.json({ success: true, status: order.status, receivedAt: order.receivedAt });
    changed = (await Order.findOneAndUpdate({ _id: order._id, buyerId: buyer._id, status: "delivered", receivedAt: { $exists: false } }, { $set: { receivedAt: new Date() }, $push: { statusHistory: { status: "delivered", actorId: buyer._id, note: "ক্রেতা পণ্য পাওয়া নিশ্চিত করেছেন", createdAt: new Date() } } }, { new: true })) ?? order;
  } else if (status === "cancelled") {
    const cancelled = await withMongoTransaction(async (session) => {
      const updated = await Order.findOneAndUpdate({ _id: order._id, buyerId: buyer._id, status: order.status }, { $set: { status }, $push: { statusHistory: { status, actorId: buyer._id, note: "ক্রেতা অর্ডার বাতিল করেছেন", createdAt: new Date() } } }, { new: true, ...(session ? { session } : {}) });
      if (!updated) return null;
      await restoreStock(updated._id, updated.farmerId, session);
      return updated;
    });
    if (!cancelled) return NextResponse.json({ error: "অর্ডারটি ইতিমধ্যে পরিবর্তিত হয়েছে।" }, { status: 409 });
    changed = cancelled;
  } else {
    const item = unitPrice !== undefined ? await OrderItem.findOne({ orderId: order._id, farmerId: order.farmerId }) : null;
    if (unitPrice !== undefined && !item) return NextResponse.json({ error: "অর্ডারের পণ্য পাওয়া যায়নি।" }, { status: 409 });
    const newTotal = item && unitPrice !== undefined ? Math.round(unitPrice * item.quantity * 100) / 100 : undefined;
    const updated = await withMongoTransaction(async (session) => {
      const next = await Order.findOneAndUpdate({ _id: order._id, buyerId: buyer._id, status: order.status, updatedAt: order.updatedAt }, { $set: { status, ...(newTotal !== undefined ? { subtotal: newTotal, total: newTotal } : {}) }, $push: { statusHistory: { status, actorId: buyer._id, note: unitPrice !== undefined ? `ক্রেতার প্রস্তাবিত একক মূল্য ৳${unitPrice}` : status === "negotiating" ? "ক্রেতা মূল্য আলোচনা শুরু করেছেন" : status === "confirmed" ? "ক্রেতা অর্ডার নিশ্চিত করেছেন" : "ক্রেতা অর্ডার বাতিল করেছেন", createdAt: new Date() } } }, { new: true, ...(session ? { session } : {}) });
      if (next && item && unitPrice !== undefined && newTotal !== undefined) await OrderItem.updateOne({ _id: item._id, orderId: order._id }, { $set: { unitPrice, lineTotal: newTotal }, ...(session ? { session } : {}) });
      return next;
    });
    if (!updated) return NextResponse.json({ error: "অর্ডারটি ইতিমধ্যে পরিবর্তিত হয়েছে।" }, { status: 409 });
    changed = updated;
  }
  const farmer = await User.findById(changed.farmerId).select("email name");
  await Notification.create({ userId: changed.farmerId, type: status === "negotiating" ? "order_negotiation" : "order_update", title: `ক্রেতার অর্ডার ${labels[status] ?? "আপডেট"}`, body: `${changed.orderNumber} অর্ডারটি ${labels[status] ?? status} হয়েছে।`, link: "/farmer/dashboard#orders", metadata: { orderId: String(changed._id), status } }).catch(() => undefined);
  if (farmer && status !== "delivered") void sendOrderStatusEmail({ email: farmer.email, name: farmer.name, orderNumber: changed.orderNumber, status }).catch(() => undefined);
  return NextResponse.json({ success: true, status: changed.status, receivedAt: changed.receivedAt ?? null });
}

async function restoreStock(orderId: Types.ObjectId, farmerId: Types.ObjectId, session?: import("mongoose").ClientSession) {
  const items = await OrderItem.find({ orderId, farmerId }).session(session ?? null).lean();
  for (const item of items) {
    const product = await Product.findOneAndUpdate({ _id: item.productId, farmerId }, { $inc: { availableQuantity: item.quantity } }, { new: true, ...(session ? { session } : {}) }).select("availableQuantity status");
    if (product && product.availableQuantity > 0 && product.status === "sold_out") await Product.updateOne({ _id: item.productId, farmerId, status: "sold_out" }, { $set: { status: "active" }, ...(session ? { session } : {}) });
  }
}

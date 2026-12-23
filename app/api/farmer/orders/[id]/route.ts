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

const allowed: Record<string, string[]> = {
  pending: ["accepted", "rejected", "negotiating"],
  accepted: ["negotiating", "confirmed", "rejected"],
  negotiating: ["accepted", "rejected"],
  confirmed: ["processing"],
  processing: ["shipped"],
  shipped: ["delivered"],
};
const labels: Record<string, string> = { accepted: "গৃহীত", rejected: "প্রত্যাখ্যাত", negotiating: "দরদাম চলছে", confirmed: "নিশ্চিত", processing: "প্রস্তুত হচ্ছে", shipped: "পাঠানো হয়েছে", delivered: "পৌঁছে দেওয়া হয়েছে" };

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let farmer; try { farmer = await requireRole("farmer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "farmer-order-update", 60, 60 * 60 * 1000, farmer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many order changes. Try again later.");
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "অর্ডারটি পাওয়া যায়নি।" }, { status: 404 });
  let body: Record<string, unknown>; try { const raw = await request.json(); if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(); body = raw; } catch { return NextResponse.json({ error: "তথ্য সঠিক নয়।" }, { status: 400 }); }
  const status = typeof body.status === "string" ? body.status : "";
  const unitPrice = body.unitPrice === undefined ? undefined : Number(body.unitPrice);
  if (unitPrice !== undefined && (!Number.isFinite(unitPrice) || unitPrice < 0.01 || unitPrice > 1_000_000_000)) return NextResponse.json({ error: "দাম ন্যূনতম ৳০.০১ হতে হবে।" }, { status: 400 });
  await connectToDatabase();
  const order = await Order.findOne({ _id: id, farmerId: farmer._id });
  if (!order) return NextResponse.json({ error: "অর্ডারটি পাওয়া যায়নি।" }, { status: 404 });
  if (!allowed[order.status]?.includes(status)) return NextResponse.json({ error: "এই অর্ডারের অবস্থা পরিবর্তন করা যাবে না।" }, { status: 409 });
  if (unitPrice !== undefined && !["pending", "accepted", "negotiating"].includes(order.status)) return NextResponse.json({ error: "এই পর্যায়ে দাম পরিবর্তন করা যাবে না।" }, { status: 409 });
  const item = await OrderItem.findOne({ orderId: order._id, farmerId: farmer._id }).lean();
  if (!item) return NextResponse.json({ error: "অর্ডারের পণ্য পাওয়া যায়নি।" }, { status: 409 });
  const nextTotal = unitPrice === undefined ? undefined : Math.round(unitPrice * item.quantity * 100) / 100;
  const changed = await withMongoTransaction(async (session) => {
    const updated = await Order.findOneAndUpdate({ _id: order._id, farmerId: farmer._id, status: order.status, updatedAt: order.updatedAt }, { $set: { status, ...(nextTotal !== undefined ? { subtotal: nextTotal, total: nextTotal } : {}) }, $push: { statusHistory: { status, actorId: farmer._id, note: unitPrice !== undefined ? `নতুন একক মূল্য ৳${unitPrice}` : "", createdAt: new Date() } } }, { new: true, ...(session ? { session } : {}) });
    if (!updated) return null;
    if (unitPrice !== undefined && nextTotal !== undefined) await OrderItem.updateOne({ _id: item._id, orderId: updated._id, farmerId: farmer._id }, { $set: { unitPrice, lineTotal: nextTotal }, ...(session ? { session } : {}) });
    if (status === "rejected") await restoreStock(updated._id, farmer._id, session);
    return updated;
  });
  if (!changed) return NextResponse.json({ error: "অর্ডারটি ইতিমধ্যে পরিবর্তিত হয়েছে। আবার হালনাগাদ করুন।" }, { status: 409 });
  const buyer = await User.findById(changed.buyerId).select("email name");
  await Notification.create({ userId: changed.buyerId, type: "order_update", title: `অর্ডার ${labels[status] ?? "আপডেট"}`, body: `${changed.orderNumber} অর্ডারটি ${labels[status] ?? status} হয়েছে।`, link: `/buyer/dashboard#orders`, metadata: { orderId: String(changed._id), status } }).catch(() => undefined);
  if (buyer) void sendOrderStatusEmail({ email: buyer.email, name: buyer.name, orderNumber: changed.orderNumber, status }).catch(() => undefined);
  return NextResponse.json({ success: true, status: changed.status });
}

async function restoreStock(orderId: Types.ObjectId, farmerId: Types.ObjectId, session?: import("mongoose").ClientSession) {
  const items = await OrderItem.find({ orderId, farmerId }).session(session ?? null).lean();
  for (const item of items) {
    const product = await Product.findOneAndUpdate({ _id: item.productId, farmerId }, { $inc: { availableQuantity: item.quantity } }, { new: true, ...(session ? { session } : {}) }).select("availableQuantity status");
    if (product && product.availableQuantity > 0 && product.status === "sold_out") await Product.updateOne({ _id: item.productId, farmerId, status: "sold_out" }, { $set: { status: "active" }, ...(session ? { session } : {}) });
  }
}

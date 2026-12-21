import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import Order from "@/models/Order";
import OrderItem from "@/models/OrderItem";
import Product from "@/models/Product";
import Notification from "@/models/Notification";
import User from "@/models/User";
import { sendOrderStatusEmail } from "@/services/email-service";

export const runtime = "nodejs";
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "অর্ডারটি পাওয়া যায়নি।" }, { status: 404 });
  let status = ""; try { const body = await request.json(); if (body && typeof body.status === "string") status = body.status; } catch { /* reject invalid bodies below */ }
  if (status !== "cancelled") return NextResponse.json({ error: "শুধু অপেক্ষমাণ অর্ডার বাতিল করা যাবে।" }, { status: 400 });
  await connectToDatabase(); const order = await Order.findOneAndUpdate({ _id: id, buyerId: buyer._id, status: "pending" }, { $set: { status: "cancelled" } }, { new: true });
  if (!order) return NextResponse.json({ error: "অর্ডারটি পাওয়া যায়নি বা এখন বাতিল করা যাবে না।" }, { status: 409 });
  const items = await OrderItem.find({ orderId: order._id, farmerId: order.farmerId }).lean();
  for (const item of items) {
    const product = await Product.findOneAndUpdate({ _id: item.productId, farmerId: order.farmerId }, { $inc: { availableQuantity: item.quantity } }, { new: true }).select("availableQuantity status");
    if (product?.availableQuantity && product.status === "sold_out") await Product.updateOne({ _id: item.productId, farmerId: order.farmerId, status: "sold_out", availableQuantity: product.availableQuantity }, { $set: { status: "active" } });
  }
  const farmer = await User.findById(order.farmerId).select("email name");
  await Promise.allSettled([Notification.create({ userId: order.farmerId, type: "order_update", title: "ক্রেতা অর্ডার বাতিল করেছেন", body: `${order.orderNumber} অর্ডারটি বাতিল হয়েছে।`, link: "/farmer/dashboard#orders" })]);
  if (farmer) void sendOrderStatusEmail({ email: farmer.email, name: farmer.name, orderNumber: order.orderNumber, status: "cancelled" }).catch(() => undefined);
  return NextResponse.json({ success: true, status: order.status });
}

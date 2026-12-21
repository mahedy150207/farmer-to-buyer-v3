import { NextResponse, type NextRequest } from "next/server";
import { Types } from "mongoose";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import Order from "@/models/Order";
import { sendOrderStatusEmail } from "@/services/email-service";
import User from "@/models/User";
import Notification from "@/models/Notification";

export const runtime = "nodejs";
const transitions: Record<string, string[]> = { pending: ["confirmed", "rejected"], confirmed: ["processing", "rejected"], processing: ["shipped"], shipped: ["delivered"] };
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let farmer; try { farmer = await requireRole("farmer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "অর্ডারটি পাওয়া যায়নি।" }, { status: 404 });
  let status = ""; try { const body = await request.json(); if (body && typeof body.status === "string") status = body.status; } catch { /* handled as invalid status */ }
  await connectToDatabase(); const order = await Order.findOne({ _id: id, farmerId: farmer._id });
  if (!order) return NextResponse.json({ error: "অর্ডারটি পাওয়া যায়নি।" }, { status: 404 });
  if (!transitions[order.status]?.includes(status)) return NextResponse.json({ error: "এই অর্ডারের অবস্থা পরিবর্তন করা যাবে না।" }, { status: 409 });
  order.status = status as typeof order.status; await order.save();
  const buyer = await User.findById(order.buyerId).select("email name");
  await Notification.create({ userId: order.buyerId, type: "order_update", title: "অর্ডারের অবস্থা পরিবর্তন হয়েছে", body: `${order.orderNumber} অর্ডারটি ${status === "confirmed" ? "গ্রহণ করা হয়েছে" : status === "rejected" ? "বাতিল করা হয়েছে" : "আপডেট হয়েছে"}।`, link: "/dashboard/orders" });
  if (buyer) void sendOrderStatusEmail({ email: buyer.email, name: buyer.name, orderNumber: order.orderNumber, status }).catch(() => undefined);
  return NextResponse.json({ success: true, status });
}

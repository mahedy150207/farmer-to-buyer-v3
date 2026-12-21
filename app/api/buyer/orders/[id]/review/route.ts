import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import Order from "@/models/Order";
import OrderItem from "@/models/OrderItem";
import Review from "@/models/Review";

export const runtime = "nodejs";
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "অর্ডারটি পাওয়া যায়নি।" }, { status: 404 });
  let body: Record<string, unknown>; try { const value = await request.json(); if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(); body = value; } catch { return NextResponse.json({ error: "রিভিউয়ের তথ্য সঠিক নয়।" }, { status: 400 }); }
  const rating = Number(body.rating); const comment = typeof body.comment === "string" ? body.comment.trim() : "";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length > 3000) return NextResponse.json({ error: "১ থেকে ৫ তারকা দিন এবং মন্তব্য ৩০০০ অক্ষরের মধ্যে রাখুন।" }, { status: 400 });
  await connectToDatabase();
  const order = await Order.findOne({ _id: id, buyerId: buyer._id, status: "delivered" }).select("_id farmerId receivedAt");
  if (!order) return NextResponse.json({ error: "পণ্য পৌঁছানোর পর রিভিউ দেওয়া যাবে।" }, { status: 409 });
  const item = await OrderItem.findOne({ orderId: order._id, farmerId: order.farmerId }).lean();
  if (!item) return NextResponse.json({ error: "অর্ডারের পণ্য পাওয়া যায়নি।" }, { status: 409 });
  try {
    const review = await Review.create({ productId: item.productId, orderId: order._id, reviewerId: buyer._id, farmerId: order.farmerId, rating, ...(comment ? { comment } : {}) });
    return NextResponse.json({ success: true, reviewId: String(review._id) }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) return NextResponse.json({ error: "এই অর্ডারের জন্য আগে রিভিউ দিয়েছেন।" }, { status: 409 });
    throw error;
  }
}

import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import FavoriteProduct from "@/models/FavoriteProduct";
import Product from "@/models/Product";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function GET() {
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  await connectToDatabase(); const favorites = await FavoriteProduct.find({ buyerId: buyer._id }).select("productId createdAt").lean();
  return NextResponse.json({ productIds: favorites.map((item) => String(item.productId)) }, { headers: { "Cache-Control": "private, no-store" } });
}
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "buyer-favorite", 120, 60 * 60 * 1000, buyer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many favorite changes. Try again later.");
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "অনুরোধ সঠিক নয়।" }, { status: 400 }); }
  const productId = body && typeof body === "object" && "productId" in body && typeof body.productId === "string" ? body.productId : "";
  if (!Types.ObjectId.isValid(productId)) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি।" }, { status: 404 });
  await connectToDatabase(); if (!await Product.exists({ _id: productId })) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি।" }, { status: 404 });
  await FavoriteProduct.updateOne({ buyerId: buyer._id, productId }, { $setOnInsert: { buyerId: buyer._id, productId } }, { upsert: true, runValidators: true });
  return NextResponse.json({ success: true, saved: true });
}
export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "buyer-favorite", 120, 60 * 60 * 1000, buyer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many favorite changes. Try again later.");
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "অনুরোধ সঠিক নয়।" }, { status: 400 }); }
  const productId = body && typeof body === "object" && "productId" in body && typeof body.productId === "string" ? body.productId : "";
  if (!Types.ObjectId.isValid(productId)) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি।" }, { status: 404 });
  await connectToDatabase(); await FavoriteProduct.deleteOne({ buyerId: buyer._id, productId }); return NextResponse.json({ success: true, saved: false });
}

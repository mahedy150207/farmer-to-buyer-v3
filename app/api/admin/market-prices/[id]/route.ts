import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { AuthorizationError, requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import MarketPrice from "@/models/MarketPrice";
import { PRODUCT_CATEGORIES } from "@/services/market-service";
import { recordAdminActivity } from "@/services/admin-audit";
import { parseBengaliNumber } from "@/lib/bengali-number";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };
function auth(error: unknown) { if (error instanceof AuthorizationError) return NextResponse.json({ error: "অ্যাডমিন প্রবেশাধিকার প্রয়োজন।" }, { status: error.status }); throw error; }
function parse(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>; const productName = typeof body.productName === "string" ? body.productName.trim() : ""; const category = typeof body.category === "string" ? body.category.trim() : ""; const district = typeof body.district === "string" ? body.district.trim() : ""; const upazila = typeof body.upazila === "string" ? body.upazila.trim() : ""; const source = typeof body.source === "string" ? body.source.trim() : ""; const unit = typeof body.unit === "string" ? body.unit : ""; const minPrice = parseBengaliNumber(body.minPrice); const maxPrice = parseBengaliNumber(body.maxPrice); const averagePrice = parseBengaliNumber(body.averagePrice); const recordedAt = typeof body.recordedAt === "string" ? new Date(body.recordedAt) : new Date(Number.NaN);
  if (!productName || productName.length > 160 || !(PRODUCT_CATEGORIES as readonly string[]).includes(category) || !district || district.length > 100 || !upazila || upazila.length > 100 || !source || source.length > 200 || !["kg", "মন", "বস্তা", "টন", "পিস"].includes(unit) || ![minPrice, maxPrice, averagePrice].every((price) => Number.isFinite(price) && price >= 0 && price <= 1_000_000_000) || minPrice > averagePrice || averagePrice > maxPrice || !Number.isFinite(recordedAt.getTime()) || recordedAt.getTime() > Date.now() + 60_000) return null;
  return { productName, category, district, upazila, source, unit, minPrice, maxPrice, averagePrice, recordedAt };
}

export async function PATCH(request: Request, { params }: Context) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let admin; try { admin = await requireRole("admin"); } catch (error) { return auth(error); }
  const rate = await checkRateLimit(request, "admin-market-prices", 60, 60 * 1000, admin.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many administrative changes. Try again shortly.");
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "রেকর্ডটি পাওয়া যায়নি।" }, { status: 404 });
  let raw: unknown; try { raw = await request.json(); } catch { return NextResponse.json({ error: "তথ্য সঠিক নয়।" }, { status: 400 }); }
  const record = parse(raw); if (!record) return NextResponse.json({ error: "পণ্যের তথ্য, দামের সীমা, তারিখ ও নির্ভরযোগ্য উৎস যাচাই করুন।" }, { status: 400 });
  await connectToDatabase(); const updated = await MarketPrice.findByIdAndUpdate(id, { $set: record }, { new: true, runValidators: true });
  if (!updated) return NextResponse.json({ error: "রেকর্ডটি পাওয়া যায়নি।" }, { status: 404 });
  await recordAdminActivity(admin, "market_price.update", "MarketPrice", id, request, { productName: record.productName, source: record.source });
  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request, { params }: Context) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let admin; try { admin = await requireRole("admin"); } catch (error) { return auth(error); }
  const rate = await checkRateLimit(request, "admin-market-prices", 60, 60 * 1000, admin.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many administrative changes. Try again shortly.");
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "রেকর্ডটি পাওয়া যায়নি।" }, { status: 404 });
  await connectToDatabase(); const result = await MarketPrice.deleteOne({ _id: id });
  if (!result.deletedCount) return NextResponse.json({ error: "রেকর্ডটি পাওয়া যায়নি।" }, { status: 404 });
  await recordAdminActivity(admin, "market_price.delete", "MarketPrice", id, request);
  return NextResponse.json({ success: true });
}

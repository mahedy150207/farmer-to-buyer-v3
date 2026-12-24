import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { isSameOriginRequest } from "@/lib/csrf";
import { requireRole } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/mongodb";
import Product from "@/models/Product";
import OrderItem from "@/models/OrderItem";
import UploadAsset from "@/models/UploadAsset";
import { deleteImage } from "@/services/cloudinary-service";
import { PRODUCT_CATEGORIES } from "@/services/market-service";
import { parseBengaliNumber } from "@/lib/bengali-number";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };
const units = ["kg", "মন", "বস্তা", "টন", "পিস"];
export async function PATCH(request: NextRequest, { params }: Context) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let farmer; try { farmer = await requireRole("farmer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "farmer-product-update", 60, 60 * 60 * 1000, farmer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many product changes. Try again later.");
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি।" }, { status: 404 });
  let body: Record<string, unknown>; try { const raw = await request.json(); if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(); body = raw as Record<string, unknown>; } catch { return NextResponse.json({ error: "তথ্য সঠিক নয়।" }, { status: 400 }); }
  await connectToDatabase();
  const product = await Product.findOne({ _id: id, farmerId: farmer._id }); if (!product) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি।" }, { status: 404 });
  const set: Record<string, unknown> = {};
  for (const key of ["name", "description", "district", "upazila"] as const) if (typeof body[key] === "string") set[key] = body[key].trim();
  if ((set.name !== undefined && (!set.name || String(set.name).length > 160)) || (set.description !== undefined && (!set.description || String(set.description).length > 5000)) || ["district", "upazila"].some((key) => set[key] !== undefined && (!set[key] || String(set[key]).length > 100))) return NextResponse.json({ error: "প্রয়োজনীয় তথ্য খালি বা অনুমোদিত সীমার বাইরে।" }, { status: 400 });
  if (body.category !== undefined) { if (typeof body.category !== "string" || !(PRODUCT_CATEGORIES as readonly string[]).includes(body.category)) return NextResponse.json({ error: "পণ্যের বিভাগ সঠিক নয়।" }, { status: 400 }); set.category = body.category; }
  for (const key of ["quantity", "availableQuantity", "price"] as const) if (body[key] !== undefined) { const value = parseBengaliNumber(body[key]); if (!Number.isFinite(value) || value < 0 || value > 1_000_000_000 || ((key === "quantity" || key === "price") && value <= 0)) return NextResponse.json({ error: "পরিমাণ বা দাম সঠিক নয়।" }, { status: 400 }); set[key] = value; }
  if (Number(set.availableQuantity ?? product.availableQuantity) > Number(set.quantity ?? product.quantity)) return NextResponse.json({ error: "উপলব্ধ পরিমাণ মোট পরিমাণের চেয়ে বেশি হতে পারে না।" }, { status: 400 });
  if (body.unit !== undefined) { if (typeof body.unit !== "string" || !units.includes(body.unit)) return NextResponse.json({ error: "একক সঠিক নয়।" }, { status: 400 }); set.unit = body.unit; }
  if (body.harvestDate !== undefined) { if (typeof body.harvestDate !== "string" || (body.harvestDate && !Number.isFinite(Date.parse(body.harvestDate)))) return NextResponse.json({ error: "ফসল তোলার তারিখ সঠিক নয়।" }, { status: 400 }); set.harvestDate = body.harvestDate ? new Date(body.harvestDate) : undefined; }
  if (body.status !== undefined) {
    if (typeof body.status !== "string" || !["active", "inactive", "sold_out"].includes(body.status)) return NextResponse.json({ error: "পণ্যের অবস্থা সঠিক নয়।" }, { status: 400 });
    if (product.status === "draft" || product.status === "rejected") return NextResponse.json({ error: "পর্যালোচনা শেষ হওয়ার আগে পণ্য প্রকাশ বা পুনরায় সক্রিয় করা যাবে না।" }, { status: 409 });
    set.status = body.status;
  }
  if (set.status === "active" && Number(set.availableQuantity ?? product.availableQuantity) <= 0) return NextResponse.json({ error: "বিক্রি চালু করতে আগে উপলব্ধ পরিমাণ যোগ করুন।" }, { status: 400 });
  if (body.imageIds !== undefined) {
    if (!Array.isArray(body.imageIds) || body.imageIds.length > 8 || body.imageIds.some((value) => typeof value !== "string")) return NextResponse.json({ error: "ছবির তালিকা সঠিক নয়।" }, { status: 400 });
    const ids = body.imageIds as string[]; if (new Set(ids).size !== ids.length) return NextResponse.json({ error: "একই ছবি একাধিকবার যোগ করা যাবে না।" }, { status: 400 });
    const assets = await UploadAsset.find({ _id: { $in: ids }, ownerId: farmer._id, folder: "products" }).lean();
    if (assets.length !== ids.length) return NextResponse.json({ error: "শুধু নিজের পণ্যছবি ব্যবহার করুন।" }, { status: 403 });
    const byId = new Map(assets.map((asset) => [String(asset._id), asset])); set.imageAssets = ids.map((assetId) => { const asset = byId.get(assetId)!; return { assetId: asset._id, publicId: asset.publicId, secureUrl: asset.secureUrl, optimizedUrl: asset.optimizedUrl }; });
  }
  if (set.availableQuantity === 0 && product.status !== "draft" && product.status !== "rejected") set.status = "sold_out";
  const updated = await Product.findOneAndUpdate({ _id: id, farmerId: farmer._id }, { $set: set }, { new: true, runValidators: true });
  revalidatePath("/");
  revalidatePath("/market");
  return NextResponse.json({ success: true, status: updated?.status });
}
export async function DELETE(request: NextRequest, { params }: Context) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let farmer; try { farmer = await requireRole("farmer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "farmer-product-update", 60, 60 * 60 * 1000, farmer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many product changes. Try again later.");
  const { id } = await params; if (!Types.ObjectId.isValid(id)) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি।" }, { status: 404 });
  await connectToDatabase(); const product = await Product.findOne({ _id: id, farmerId: farmer._id }); if (!product) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি।" }, { status: 404 });
  if (await OrderItem.exists({ productId: product._id })) return NextResponse.json({ error: "এই পণ্যের অর্ডার আছে, তাই মুছে ফেলা যাবে না। পণ্যটি নিষ্ক্রিয় করুন।" }, { status: 409 });
  await Product.deleteOne({ _id: product._id, farmerId: farmer._id });
  const assets = await UploadAsset.find({ _id: { $in: product.imageAssets.map((image) => image.assetId) }, ownerId: farmer._id, folder: "products" });
  await Promise.allSettled(assets.map(async (asset) => { await deleteImage(asset.publicId); await UploadAsset.deleteOne({ _id: asset._id, ownerId: farmer._id }); }));
  revalidatePath("/");
  revalidatePath("/market");
  return NextResponse.json({ success: true });
}

import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { isSameOriginRequest } from "@/lib/csrf";
import { requireRole } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/mongodb";
import Product from "@/models/Product";
import UploadAsset from "@/models/UploadAsset";
import { PRODUCT_CATEGORIES } from "@/services/market-service";
import { parseBengaliNumber } from "@/lib/bengali-number";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const units = ["kg", "মন", "বস্তা", "টন", "পিস"];
type ProductInput = { name: string; category: string; description: string; quantity: number; availableQuantity: number; unit: string; price: number; district: string; upazila: string; harvestDate?: string; status?: string; imageIds: string[] };
function parseInput(value: unknown): ProductInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  const text = (key: string, max: number) => typeof body[key] === "string" ? (body[key] as string).trim().slice(0, max) : "";
  const number = (key: string) => parseBengaliNumber(body[key]);
  const name = text("name", 160), category = text("category", 100), description = text("description", 5000), unit = text("unit", 20), district = text("district", 100), upazila = text("upazila", 100);
  const quantity = number("quantity"), availableQuantity = number("availableQuantity"), price = number("price");
  const imageIds = Array.isArray(body.imageIds) ? body.imageIds.filter((id): id is string => typeof id === "string").slice(0, 8) : [];
  const harvestDate = typeof body.harvestDate === "string" ? body.harvestDate : "";
  if (!name || !description || !(PRODUCT_CATEGORIES as readonly string[]).includes(category) || !units.includes(unit) || !district || !upazila || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(availableQuantity) || availableQuantity < 0 || availableQuantity > quantity || !Number.isFinite(price) || price <= 0 || imageIds.length !== (Array.isArray(body.imageIds) ? body.imageIds.length : 0) || (harvestDate && !Number.isFinite(Date.parse(harvestDate)))) return null;
  const status = body.status === "inactive" ? "inactive" : "active";
  return { name, category, description, quantity, availableQuantity, unit, price, district, upazila, harvestDate, status, imageIds };
}
function slugFor(name: string) { return `${name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120) || "fasol"}-${randomUUID().slice(0, 8)}`; }
async function assetsFor(ids: string[], ownerId: unknown) {
  if (!ids.length) return [];
  const assets = await UploadAsset.find({ _id: { $in: ids }, ownerId, folder: "products" }).lean();
  if (assets.length !== ids.length || new Set(ids).size !== ids.length) return null;
  const byId = new Map(assets.map((asset) => [String(asset._id), asset]));
  return ids.map((id) => { const asset = byId.get(id)!; return { assetId: asset._id, publicId: asset.publicId, secureUrl: asset.secureUrl, optimizedUrl: asset.optimizedUrl }; });
}
export async function GET() {
  try { const farmer = await requireRole("farmer"); await connectToDatabase(); return NextResponse.json({ products: await Product.find({ farmerId: farmer._id }).sort({ updatedAt: -1 }).lean() }); }
  catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
}
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let farmer; try { farmer = await requireRole("farmer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  const rate = await checkRateLimit(request, "farmer-product-create", 30, 60 * 60 * 1000, farmer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many product changes. Try again later.");
  let raw: unknown; try { raw = await request.json(); } catch { return NextResponse.json({ error: "তথ্য সঠিক নয়।" }, { status: 400 }); }
  const input = parseInput(raw); if (!input) return NextResponse.json({ error: "সব তথ্য সঠিকভাবে পূরণ করুন।" }, { status: 400 });
  await connectToDatabase(); const imageAssets = await assetsFor(input.imageIds, farmer._id); if (!imageAssets) return NextResponse.json({ error: "শুধু নিজের আপলোড করা পণ্যছবি ব্যবহার করুন।" }, { status: 403 });
  const product = await Product.create({ farmerId: farmer._id, name: input.name, slug: slugFor(input.name), category: input.category, description: input.description, quantity: input.quantity, availableQuantity: input.availableQuantity, unit: input.unit, price: input.price, district: input.district, upazila: input.upazila, harvestDate: input.harvestDate ? new Date(input.harvestDate) : undefined, status: input.status, imageAssets });
  revalidatePath("/");
  revalidatePath("/market");
  return NextResponse.json({ success: true, id: product.id }, { status: 201 });
}

import { connectToDatabase } from "@/lib/mongodb";
import Product from "@/models/Product";
import User from "@/models/User";
import FarmerProfile from "@/models/FarmerProfile";

export const PRODUCT_CATEGORIES = ["ধান", "চাল", "গম", "ভুট্টা", "আলু", "পেঁয়াজ", "রসুন", "মরিচ", "শাকসবজি", "ফলমূল", "ডাল", "অন্যান্য ফসল"] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];
export type MarketSort = "latest" | "price-asc" | "price-desc";
export type MarketFilters = { q: string; category: ProductCategory | ""; district: string; upazila: string; minPrice?: number; maxPrice?: number; minQuantity?: number; sort: MarketSort; page: number };
export const MARKET_PAGE_SIZE = 12;

type SearchParams = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] ?? "" : value ?? "";
const validLocation = (value: string) => value.trim().slice(0, 100);
function parseAmount(value: string, key: string, errors: string[]): number | undefined {
  if (!value) return undefined;
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(value)) { errors.push(`${key} সঠিক সংখ্যা নয়।`); return undefined; }
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) { errors.push(`${key} গ্রহণযোগ্য সীমার বাইরে।`); return undefined; }
  return amount;
}

export function parseMarketFilters(params: SearchParams) {
  const errors: string[] = [];
  const q = one(params.q).trim().slice(0, 100);
  const rawCategory = one(params.category);
  const category = (PRODUCT_CATEGORIES as readonly string[]).includes(rawCategory) ? rawCategory as ProductCategory : "";
  if (rawCategory && !category) errors.push("পণ্যের বিভাগটি সঠিক নয়।");
  const district = validLocation(one(params.district));
  const upazila = validLocation(one(params.upazila));
  const minPrice = parseAmount(one(params.minPrice), "সর্বনিম্ন দাম", errors);
  const maxPrice = parseAmount(one(params.maxPrice), "সর্বোচ্চ দাম", errors);
  const minQuantity = parseAmount(one(params.minQuantity), "সর্বনিম্ন পরিমাণ", errors);
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) errors.push("সর্বনিম্ন দাম সর্বোচ্চ দামের চেয়ে বেশি হতে পারে না।");
  const sortValue = one(params.sort);
  const sort: MarketSort = sortValue === "price-asc" || sortValue === "price-desc" ? sortValue : "latest";
  if (sortValue && !["latest", "price-asc", "price-desc"].includes(sortValue)) errors.push("সাজানোর ধরনটি সঠিক নয়।");
  const rawPage = one(params.page);
  const parsedPage = rawPage && /^\d{1,6}$/.test(rawPage) ? Number(rawPage) : 1;
  const page = Math.min(10_000, Math.max(1, parsedPage || 1));
  if (rawPage && (!/^\d{1,6}$/.test(rawPage) || parsedPage < 1)) errors.push("পাতার নম্বরটি সঠিক নয়।");
  return { filters: { q, category, district, upazila, minPrice, maxPrice, minQuantity, sort, page }, errors };
}

function escapeRegex(value: string) { return [...value].map((character) => "\\.^$|?*+()[]{}".includes(character) ? `\\${character}` : character).join(""); }

export async function getMarketplaceData(filters: MarketFilters) {
  await connectToDatabase();
  const match: Record<string, unknown> = { status: "active", availableQuantity: { $gt: 0 } };
  if (filters.q) match.name = { $regex: escapeRegex(filters.q), $options: "i" };
  if (filters.category) match.category = filters.category;
  if (filters.district) match.district = filters.district;
  if (filters.upazila) match.upazila = filters.upazila;
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) match.price = { ...(filters.minPrice !== undefined ? { $gte: filters.minPrice } : {}), ...(filters.maxPrice !== undefined ? { $lte: filters.maxPrice } : {}) };
  if (filters.minQuantity !== undefined) match.availableQuantity = { $gt: 0, $gte: filters.minQuantity };
  const sort = filters.sort === "price-asc" ? { price: 1, createdAt: -1 } : filters.sort === "price-desc" ? { price: -1, createdAt: -1 } : { createdAt: -1, _id: -1 };
  const [result, districts, upazilas] = await Promise.all([
    Product.aggregate<{ items: Array<Record<string, unknown>>; meta: Array<{ total: number }> }>([
      { $match: match },
      { $lookup: { from: User.collection.name, localField: "farmerId", foreignField: "_id", as: "farmer" } },
      { $unwind: "$farmer" },
      { $match: { "farmer.role": "farmer", "farmer.accountStatus": "active", "farmer.isActive": true, "farmer.isEmailVerified": true } },
      { $lookup: { from: FarmerProfile.collection.name, let: { farmerId: "$farmer._id" }, pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$userId", "$$farmerId"] }, { $eq: ["$verificationStatus", "verified"] }] } } }, { $limit: 1 }], as: "verifiedProfile" } },
      { $match: { "verifiedProfile.0": { $exists: true } } },
      { $facet: {
        items: [
          { $sort: sort }, { $skip: (filters.page - 1) * MARKET_PAGE_SIZE }, { $limit: MARKET_PAGE_SIZE },
          { $project: { name: 1, slug: 1, category: 1, description: 1, imageAssets: 1, images: 1, price: 1, quantity: 1, availableQuantity: 1, unit: 1, district: 1, upazila: 1, harvestDate: 1, status: 1, farmer: { _id: 1, name: 1, profileImage: 1 } } },
        ],
        meta: [{ $count: "total" }],
      } },
    ]),
    Product.distinct("district", { status: "active", availableQuantity: { $gt: 0 } }),
    filters.district ? Product.distinct("upazila", { status: "active", availableQuantity: { $gt: 0 }, district: filters.district }) : Promise.resolve([]),
  ]);
  const total = result[0]?.meta[0]?.total ?? 0;
  const totalPages = Math.ceil(total / MARKET_PAGE_SIZE);
  const page = totalPages ? Math.min(filters.page, totalPages) : 1;
  const items = page === filters.page ? result[0]?.items ?? [] : await Product.aggregate<Record<string, unknown>>([
    { $match: match },
    { $lookup: { from: User.collection.name, localField: "farmerId", foreignField: "_id", as: "farmer" } },
    { $unwind: "$farmer" },
    { $match: { "farmer.role": "farmer", "farmer.accountStatus": "active", "farmer.isActive": true, "farmer.isEmailVerified": true } },
    { $lookup: { from: FarmerProfile.collection.name, let: { farmerId: "$farmer._id" }, pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$userId", "$$farmerId"] }, { $eq: ["$verificationStatus", "verified"] }] } } }, { $limit: 1 }], as: "verifiedProfile" } },
    { $match: { "verifiedProfile.0": { $exists: true } } },
    { $sort: sort }, { $skip: (page - 1) * MARKET_PAGE_SIZE }, { $limit: MARKET_PAGE_SIZE },
    { $project: { name: 1, slug: 1, category: 1, description: 1, imageAssets: 1, images: 1, price: 1, quantity: 1, availableQuantity: 1, unit: 1, district: 1, upazila: 1, harvestDate: 1, status: 1, farmer: { _id: 1, name: 1, profileImage: 1 } } },
  ]);
  return {
    items: items.map((item) => {
      const farmer = item.farmer as { _id: unknown; name?: string; profileImage?: string };
      const imageAssets = item.imageAssets as Array<{ publicId: string; secureUrl: string; optimizedUrl: string }> | undefined;
      const images = item.images as string[] | undefined;
      return { id: String(item._id), name: String(item.name), slug: String(item.slug), category: String(item.category), description: String(item.description ?? ""), image: imageAssets?.[0]?.optimizedUrl ?? images?.[0] ?? "", price: Number(item.price), quantity: Number(item.quantity), availableQuantity: Number(item.availableQuantity), unit: String(item.unit), district: String(item.district), upazila: String(item.upazila), status: String(item.status), farmer: { id: String(farmer._id), name: farmer.name ?? "", profileImage: farmer.profileImage ?? "" } };
    }),
    total, totalPages, page, districts: districts.filter((value): value is string => typeof value === "string").sort((a, b) => a.localeCompare(b, "bn")),
    upazilas: upazilas.filter((value): value is string => typeof value === "string").sort((a, b) => a.localeCompare(b, "bn")),
  };
}

export async function getMarketplaceProduct(slug: string) {
  await connectToDatabase();
  const product = await Product.findOne({ slug, status: { $in: ["active", "sold_out"] } }).populate({ path: "farmerId", select: "name profileImage role accountStatus isActive isEmailVerified district upazila" }).lean();
  if (!product || !product.farmerId || typeof product.farmerId !== "object") return null;
  const farmer = product.farmerId as unknown as { _id: unknown; name?: string; profileImage?: string; role?: string; accountStatus?: string; isActive?: boolean; isEmailVerified?: boolean; district?: string; upazila?: string };
  if (farmer.role !== "farmer" || farmer.accountStatus !== "active" || farmer.isActive === false || !farmer.isEmailVerified) return null;
  const profile = await FarmerProfile.findOne({ userId: farmer._id, verificationStatus: "verified" }).select("farmName farmAddress district upazila farmingExperience description verificationStatus").lean();
  const assetImages = product.imageAssets?.map((image) => ({ url: image.optimizedUrl, alt: product.name })) ?? [];
  const legacyImages = product.images?.map((url) => ({ url, alt: product.name })) ?? [];
  return {
    id: String(product._id), name: product.name, slug: product.slug, category: product.category, description: product.description,
    images: assetImages.length ? assetImages : legacyImages, price: product.price, quantity: product.quantity, availableQuantity: product.availableQuantity, unit: product.unit,
    district: product.district, upazila: product.upazila, harvestDate: product.harvestDate?.toISOString() ?? null, status: product.status,
    farmer: { id: String(farmer._id), name: farmer.name ?? "", profileImage: farmer.profileImage ?? "", district: profile?.district ?? farmer.district ?? product.district, upazila: profile?.upazila ?? farmer.upazila ?? product.upazila, farmName: profile?.farmName ?? "", farmAddress: profile?.farmAddress ?? "", farmingExperience: profile?.farmingExperience ?? 0, description: profile?.description ?? "" },
  };
}

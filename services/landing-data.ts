import { connection } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Product from "@/models/Product";
import FarmerProfile from "@/models/FarmerProfile";
import MarketPrice from "@/models/MarketPrice";
import Order from "@/models/Order";
import User from "@/models/User";

export async function getFeaturedProducts() {
  try {
    await connection();
    await connectToDatabase();
    const activeFarmers = await User.find({ role: "farmer", accountStatus: "active", isActive: { $ne: false } }).distinct("_id");
    const rows = await Product.find({ status: "active", availableQuantity: { $gt: 0 }, farmerId: { $in: activeFarmers } }).sort({ createdAt: -1 }).limit(8).select("name slug category description imageAssets images price unit district upazila availableQuantity").lean();
    return { available: true, items: rows.map((item) => ({ id: String(item._id), name: item.name, slug: item.slug, category: item.category, description: item.description, image: item.imageAssets?.[0]?.secureUrl || item.imageAssets?.[0]?.optimizedUrl || item.images?.[0] || "", price: item.price, unit: item.unit, district: item.district, upazila: item.upazila, availableQuantity: item.availableQuantity })) };
  } catch { return { available: false, items: [] as Array<{ id: string; name: string; slug: string; category: string; description: string; image: string; price: number; unit: string; district: string; upazila: string; availableQuantity: number }> }; }
}

export async function getFeaturedFarmers() {
  try {
    await connection();
    await connectToDatabase();
    const users = await User.find({ role: "farmer", accountStatus: "active", isActive: { $ne: false } }).sort({ createdAt: -1 }).limit(4).select("name profileImage district upazila").lean();
    const profiles = await FarmerProfile.find({ userId: { $in: users.map((user) => user._id) } }).lean();
    const profilesByUser = new Map(profiles.map((profile) => [String(profile.userId), profile]));
    return { available: true, items: users.map((user) => {
      const profile = profilesByUser.get(String(user._id));
      return { id: String(user._id), name: user.name ?? "", image: user.profileImage ?? "", farmName: profile?.farmName ?? "", district: profile?.district ?? user.district ?? "", upazila: profile?.upazila ?? user.upazila ?? "", experience: profile?.farmingExperience ?? 0 };
    }) };
  } catch { return { available: false, items: [] as Array<{ id: string; name: string; image: string; farmName: string; district: string; upazila: string; experience: number }> }; }
}

function bangladeshDayStart() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "00";
  return new Date(`${get("year")}-${get("month")}-${get("day")}T00:00:00+06:00`);
}

export async function getTodayMarketPrices() {
  try {
    await connection();
    await connectToDatabase();
    const dayStart = bangladeshDayStart();
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const rows = await MarketPrice.aggregate<{ productName: string; unit: string; minPrice: number; maxPrice: number; averagePrice: number; district: string; upazila: string; source: string; recordedAt: Date }>([
      { $match: { recordedAt: { $gte: dayStart, $lt: dayEnd }, source: { $type: "string", $ne: "" } } },
      { $sort: { recordedAt: -1 } },
      { $group: { _id: { productName: "$productName", district: "$district", upazila: "$upazila" }, productName: { $first: "$productName" }, unit: { $first: "$unit" }, minPrice: { $first: "$minPrice" }, maxPrice: { $first: "$maxPrice" }, averagePrice: { $first: "$averagePrice" }, district: { $first: "$district" }, upazila: { $first: "$upazila" }, source: { $first: "$source" }, recordedAt: { $first: "$recordedAt" } } },
      { $sort: { productName: 1 } }, { $limit: 6 },
    ]);
    return { available: true, items: rows.map(({ productName, unit, minPrice, maxPrice, averagePrice, district, upazila, source, recordedAt }) => ({ productName, unit, minPrice, maxPrice, averagePrice, district, upazila, source, recordedAt: recordedAt.toISOString() })) };
  } catch { return { available: false, items: [] as Array<{ productName: string; unit: string; minPrice: number; maxPrice: number; averagePrice: number; district: string; upazila: string; source: string; recordedAt: string }> }; }
}

export async function getMarketplaceStats() {
  try {
    await connection();
    await connectToDatabase();
    const [products, farmers, orders, districts] = await Promise.all([
      Product.countDocuments({ status: "active", availableQuantity: { $gt: 0 } }),
      User.countDocuments({ role: "farmer" }),
      Order.countDocuments({ status: "delivered" }),
      Product.distinct("district", { status: "active" }),
    ]);
    return { available: true, products, farmers, orders, districts: districts.length };
  } catch { return { available: false, products: 0, farmers: 0, orders: 0, districts: 0 }; }
}

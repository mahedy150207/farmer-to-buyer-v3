import { connectToDatabase } from "@/lib/mongodb";
import FarmerProfile from "@/models/FarmerProfile";

function escapeRegex(value: string) { return [...value].map((character) => "\\.^$|?*+()[]{}".includes(character) ? `\\${character}` : character).join(""); }

export async function getPublicFarmers(filters: { q?: string; district?: string; upazila?: string; category?: string } = {}) {
  await connectToDatabase();
  const district = filters.district?.trim().slice(0, 100) ?? ""; const upazila = filters.upazila?.trim().slice(0, 100) ?? ""; const q = filters.q?.trim().slice(0, 100) ?? ""; const category = filters.category?.trim().slice(0, 100) ?? "";
  const match: Record<string, unknown> = { verificationStatus: "verified" };
  if (district) match.district = district;
  if (upazila) match.upazila = upazila;
  const users = User.collection.name;
  const products = Product.collection.name;
  const farmers = await FarmerProfile.aggregate([{ $match: match }, { $lookup: { from: users, localField: "userId", foreignField: "_id", as: "publicUser" } }, { $unwind: "$publicUser" }, { $match: { "publicUser.role": "farmer", "publicUser.accountStatus": "active", "publicUser.isActive": true, "publicUser.isEmailVerified": true, ...(q ? { $or: [{ "publicUser.name": { $regex: escapeRegex(q), $options: "i" } }, { farmName: { $regex: escapeRegex(q), $options: "i" } }] } : {}) } }, { $lookup: { from: products, let: { farmerId: "$userId" }, pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$farmerId", "$$farmerId"] }, { $eq: ["$status", "active"] }, { $gt: ["$availableQuantity", 0] }, ...(category ? [{ $eq: ["$category", category] }] : [])] } } }, { $sort: { createdAt: -1 } }, { $project: { name: 1, slug: 1 } }, { $group: { _id: null, count: { $sum: 1 }, names: { $push: "$name" } } }, { $project: { count: 1, names: { $slice: ["$names", 4] } } }], as: "productSummary" } }, { $sort: { "publicUser.name": 1, _id: 1 } }, { $limit: 120 }, { $project: { userId: 1, farmName: 1, district: 1, upazila: 1, farmingExperience: 1, description: 1, verificationStatus: 1, userName: "$publicUser.name", profileImage: "$publicUser.profileImage", availableProductCount: { $ifNull: [{ $arrayElemAt: ["$productSummary.count", 0] }, 0] }, availableProductNames: { $ifNull: [{ $arrayElemAt: ["$productSummary.names", 0] }, []] } } }]);
  const districts = await FarmerProfile.distinct("district", { verificationStatus: "verified" });
  const upazilas = district ? await FarmerProfile.distinct("upazila", { verificationStatus: "verified", district }) : await FarmerProfile.distinct("upazila", { verificationStatus: "verified" });
  return { filters: { q, district, upazila, category }, farmers: farmers.map((farmer) => ({ id: String(farmer.userId), name: String(farmer.userName ?? ""), profileImage: String(farmer.profileImage ?? ""), farmName: String(farmer.farmName), district: String(farmer.district), upazila: String(farmer.upazila), farmingExperience: Number(farmer.farmingExperience ?? 0), description: String(farmer.description ?? ""), availableProductCount: Number(farmer.availableProductCount ?? 0), availableProductNames: Array.isArray(farmer.availableProductNames) ? farmer.availableProductNames as string[] : [], verificationStatus: String(farmer.verificationStatus) })), districts: districts.filter((value): value is string => typeof value === "string").sort((a, b) => a.localeCompare(b, "bn")), upazilas: upazilas.filter((value): value is string => typeof value === "string").sort((a, b) => a.localeCompare(b, "bn")) };
}
import Product from "@/models/Product";
import User from "@/models/User";

export async function getPublicFarmer(id: string) {
  await connectToDatabase();
  const farmer = await User.findOne({ _id: id, role: "farmer", accountStatus: "active", isActive: true, isEmailVerified: true }).select("name profileImage district upazila createdAt").lean();
  if (!farmer) return null;
  const profile = await FarmerProfile.findOne({ userId: farmer._id, verificationStatus: "verified" }).select("farmName farmAddress district upazila farmingExperience description verificationStatus").lean();
  if (!profile) return null;
  const products = await Product.find({ farmerId: farmer._id, status: "active", availableQuantity: { $gt: 0 } }).sort({ createdAt: -1 }).limit(30).select("name slug category imageAssets images price availableQuantity unit district upazila").lean();
  return { id: String(farmer._id), name: farmer.name, profileImage: farmer.profileImage ?? "", district: profile.district, upazila: profile.upazila, farmName: profile.farmName, farmAddress: profile.farmAddress, farmingExperience: profile.farmingExperience, description: profile.description ?? "", products: products.map((product) => ({ name: product.name, slug: product.slug, category: product.category, image: product.imageAssets[0]?.optimizedUrl ?? product.images[0] ?? "", price: product.price, quantity: product.availableQuantity, unit: product.unit, district: product.district, upazila: product.upazila })) };
}

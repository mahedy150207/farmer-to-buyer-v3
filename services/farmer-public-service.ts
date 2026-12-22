import { connectToDatabase } from "@/lib/mongodb";
import FarmerProfile from "@/models/FarmerProfile";
import Product from "@/models/Product";
import User from "@/models/User";

function escapeRegex(value: string) { return [...value].map((character) => "\\.^$|?*+()[]{}".includes(character) ? `\\${character}` : character).join(""); }

export async function getPublicFarmers(filters: { q?: string; district?: string; upazila?: string; category?: string } = {}) {
  await connectToDatabase();
  const district = filters.district?.trim().slice(0, 100) ?? ""; const upazila = filters.upazila?.trim().slice(0, 100) ?? ""; const q = filters.q?.trim().slice(0, 100) ?? ""; const category = filters.category?.trim().slice(0, 100) ?? "";
  const users = await User.find({ role: "farmer", accountStatus: "active", isActive: { $ne: false } }).select("name profileImage district upazila").sort({ name: 1 }).lean();
  const profiles = await FarmerProfile.find({ userId: { $in: users.map((user) => user._id) } }).lean();
  const profileByUser = new Map(profiles.map((profile) => [String(profile.userId), profile]));
  const products = await Product.find({ farmerId: { $in: users.map((user) => user._id) }, status: "active", availableQuantity: { $gt: 0 }, ...(category ? { category } : {}) }).select("farmerId name").sort({ createdAt: -1 }).lean();
  const productsByFarmer = new Map<string, Array<{ name: string }>>();
  for (const product of products) {
    const farmerId = String(product.farmerId);
    const list = productsByFarmer.get(farmerId) ?? [];
    list.push({ name: product.name });
    productsByFarmer.set(farmerId, list);
  }
  const qRegex = q ? new RegExp(escapeRegex(q), "i") : null;
  let farmers = users.map((user) => {
    const profile = profileByUser.get(String(user._id));
    const farmerProducts = productsByFarmer.get(String(user._id)) ?? [];
    return {
      id: String(user._id),
      name: String(user.name ?? ""),
      profileImage: String(user.profileImage ?? ""),
      farmName: String(profile?.farmName ?? ""),
      district: String(profile?.district ?? user.district ?? ""),
      upazila: String(profile?.upazila ?? user.upazila ?? ""),
      farmingExperience: Number(profile?.farmingExperience ?? 0),
      description: String(profile?.description ?? ""),
      availableProductCount: farmerProducts.length,
      availableProductNames: farmerProducts.slice(0, 4).map((product) => product.name),
      verificationStatus: String(profile?.verificationStatus ?? "pending"),
    };
  });
  if (qRegex) farmers = farmers.filter((farmer) => qRegex.test(farmer.name) || qRegex.test(farmer.farmName));
  if (district) farmers = farmers.filter((farmer) => farmer.district === district);
  if (upazila) farmers = farmers.filter((farmer) => farmer.upazila === upazila);
  farmers = farmers.slice(0, 120);
  const districts = [...new Set(users.map((user) => {
    const profile = profileByUser.get(String(user._id));
    return String(profile?.district ?? user.district ?? "");
  }).filter(Boolean))].sort((a, b) => a.localeCompare(b, "bn"));
  const upazilas = [...new Set(users.map((user) => {
    const profile = profileByUser.get(String(user._id));
    const farmerDistrict = String(profile?.district ?? user.district ?? "");
    return district && farmerDistrict !== district ? "" : String(profile?.upazila ?? user.upazila ?? "");
  }).filter(Boolean))].sort((a, b) => a.localeCompare(b, "bn"));
  return { filters: { q, district, upazila, category }, farmers, districts, upazilas };
}

export async function getPublicFarmer(id: string) {
  await connectToDatabase();
  const farmer = await User.findOne({ _id: id, role: "farmer", accountStatus: "active", isActive: { $ne: false } }).select("name profileImage district upazila createdAt").lean();
  if (!farmer) return null;
  const profile = await FarmerProfile.findOne({ userId: farmer._id }).select("farmName farmAddress district upazila farmingExperience description verificationStatus").lean();
  const products = await Product.find({ farmerId: farmer._id, status: "active", availableQuantity: { $gt: 0 } }).sort({ createdAt: -1 }).limit(30).select("name slug category imageAssets images price availableQuantity unit district upazila").lean();
  return { id: String(farmer._id), name: farmer.name, profileImage: farmer.profileImage ?? "", district: profile?.district ?? farmer.district ?? "", upazila: profile?.upazila ?? farmer.upazila ?? "", farmName: profile?.farmName ?? "", farmAddress: profile?.farmAddress ?? "", farmingExperience: profile?.farmingExperience ?? 0, description: profile?.description ?? "", verificationStatus: profile?.verificationStatus ?? "pending", products: products.map((product) => ({ name: product.name, slug: product.slug, category: product.category, image: product.imageAssets[0]?.optimizedUrl ?? product.images[0] ?? "", price: product.price, quantity: product.availableQuantity, unit: product.unit, district: product.district, upazila: product.upazila })) };
}

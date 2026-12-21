import { connectToDatabase } from "@/lib/mongodb";
import FarmerProfile from "@/models/FarmerProfile";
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

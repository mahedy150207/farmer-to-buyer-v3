import { requireRole } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/mongodb";
import ActivityLog from "@/models/ActivityLog";
import ContactRequest from "@/models/ContactRequest";
import Message from "@/models/Message";
import Order from "@/models/Order";
import Product from "@/models/Product";
import User from "@/models/User";

export async function getAdminDashboardData() {
  await requireRole("admin");
  await connectToDatabase();
  const now = new Date(); const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const [totalUsers, totalFarmers, totalBuyers, totalProducts, pendingProducts, totalOrders, completedOrders, productInquiries, contactRequests, monthlyRows, recentRows] = await Promise.all([
    User.countDocuments(), User.countDocuments({ role: "farmer" }), User.countDocuments({ role: "buyer" }), Product.countDocuments(), Product.countDocuments({ status: "draft" }), Order.countDocuments(), Order.countDocuments({ status: "delivered" }), Message.countDocuments({ kind: "inquiry" }), ContactRequest.countDocuments(), User.aggregate<{ _id: string; count: number }>([{ $match: { createdAt: { $gte: start } } }, { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "Asia/Dhaka" } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]), ActivityLog.find().sort({ createdAt: -1 }).limit(10).populate({ path: "actorId", select: "name role" }).lean(),
  ]);
  const monthKeys: string[] = []; for (let offset = 5; offset >= 0; offset -= 1) { const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1)); monthKeys.push(`${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`); }
  const counts = new Map(monthlyRows.map((row) => [row._id, row.count]));
  return { stats: { totalUsers, totalFarmers, totalBuyers, totalProducts, pendingProducts, totalOrders, completedOrders, totalInquiries: productInquiries + contactRequests }, registrations: monthKeys.map((month) => ({ month, count: counts.get(month) ?? 0 })), recentActivities: recentRows.map((row) => ({ id: String(row._id), actor: row.actorId && typeof row.actorId === "object" ? (row.actorId as { name?: string }).name ?? "অ্যাকাউন্ট বন্ধ" : "সিস্টেম", role: row.actorId && typeof row.actorId === "object" ? (row.actorId as { role?: string }).role ?? "" : "", action: row.action, entityType: row.entityType, entityId: row.entityId ? String(row.entityId) : "", createdAt: row.createdAt.toISOString() })) };
}

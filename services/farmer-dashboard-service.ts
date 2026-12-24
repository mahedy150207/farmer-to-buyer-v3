import { connectToDatabase } from "@/lib/mongodb";
import { requireRole } from "@/lib/authorization";
import Product from "@/models/Product";
import Order from "@/models/Order";
import OrderItem from "@/models/OrderItem";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Notification from "@/models/Notification";
import FarmerProfile from "@/models/FarmerProfile";

const iso = (date?: Date | string | null) => date ? new Date(date).toISOString() : null;

export async function getFarmerDashboardData() {
  const farmer = await requireRole("farmer");
  await connectToDatabase();
  const farmerId = farmer._id;
  const [products, productCount, activeProducts, sales, newOrders, conversations, conversationCount, totalMessages, notifications, profile, salesByMonth] = await Promise.all([
    Product.find({ farmerId }).sort({ updatedAt: -1 }).limit(100).lean(),
    Product.countDocuments({ farmerId }),
    Product.countDocuments({ farmerId, status: "active", availableQuantity: { $gt: 0 } }),
    Order.aggregate([{ $match: { farmerId, status: "delivered" } }, { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } }]),
    Order.countDocuments({ farmerId, status: "pending" }),
    Conversation.find({ participants: farmerId }).sort({ lastMessageAt: -1, updatedAt: -1 }).limit(50).populate({ path: "participants", select: "name role profileImage phone email" }).populate({ path: "productId", select: "name slug" }).lean(),
    Conversation.countDocuments({ participants: farmerId }),
    Message.countDocuments({ recipientId: farmerId }),
    Notification.find({ userId: farmerId }).sort({ createdAt: -1 }).limit(20).lean(),
    FarmerProfile.findOne({ userId: farmerId }).lean(),
    Order.aggregate([{ $match: { farmerId, status: "delivered", createdAt: { $gte: new Date(new Date().getFullYear(), new Date().getMonth() - 5, 1) } } }, { $group: { _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } }, total: { $sum: "$total" }, count: { $sum: 1 } } }, { $sort: { "_id.year": 1, "_id.month": 1 } }]),
  ]);
  const orders = await Order.find({ farmerId }).sort({ createdAt: -1 }).limit(50).populate({ path: "buyerId", select: "name phone" }).lean();
  const orderItems = orders.length ? await OrderItem.find({ orderId: { $in: orders.map((order) => order._id) }, farmerId }).sort({ createdAt: 1 }).lean() : [];
  const itemsByOrder = new Map<string, typeof orderItems>();
  for (const item of orderItems) itemsByOrder.set(String(item.orderId), [...(itemsByOrder.get(String(item.orderId)) ?? []), item]);
  const conversationIds = conversations.map((conversation) => conversation._id);
  const latestMessages = conversationIds.length ? await Message.aggregate([{ $match: { conversationId: { $in: conversationIds } } }, { $sort: { createdAt: -1 } }, { $group: { _id: "$conversationId", message: { $first: "$$ROOT" } } }]) : [];
  const messageByConversation = new Map(latestMessages.map((entry) => [String(entry._id), entry.message]));

  return {
    farmer: { id: String(farmer._id), name: farmer.name, email: farmer.email, phone: farmer.phone ?? "", profileImage: farmer.profileImage ?? "", profileImageAssetId: farmer.profileImageAssetId ? String(farmer.profileImageAssetId) : "", profileImagePublicId: farmer.profileImagePublicId ?? "" },
    stats: { products: productCount, activeProducts, totalSales: sales[0]?.total ?? 0, completedOrders: sales[0]?.count ?? 0, newOrders, interests: conversationCount, messages: totalMessages, unread: await Message.countDocuments({ recipientId: farmerId, readAt: { $exists: false } }) },
    products: products.map((product) => ({ id: String(product._id), name: product.name, slug: product.slug, category: product.category, description: product.description, images: product.imageAssets.map((image) => ({ id: String(image.assetId), publicId: image.publicId, secureUrl: image.secureUrl, optimizedUrl: image.optimizedUrl || image.secureUrl, format: "", bytes: 0, width: 0, height: 0 })), price: product.price, quantity: product.quantity, availableQuantity: product.availableQuantity, unit: product.unit, district: product.district, upazila: product.upazila, harvestDate: iso(product.harvestDate), status: product.status })),
    orders: orders.map((order) => ({ id: String(order._id), orderNumber: order.orderNumber, status: order.status, total: order.total, createdAt: iso(order.createdAt), items: (itemsByOrder.get(String(order._id)) ?? []).map((item) => ({ name: item.name, quantity: item.quantity, unit: item.unit })), buyer: order.buyerId && typeof order.buyerId === "object" ? { name: (order.buyerId as { name?: string }).name ?? "ক্রেতা", phone: (order.buyerId as { phone?: string }).phone ?? "" } : { name: "ক্রেতা", phone: "" } })),
    conversations: conversations.map((conversation) => {
      const participant = (conversation.participants as Array<{ _id: unknown; name?: string; role?: string; profileImage?: string; phone?: string; email?: string }>).find((item) => String(item._id) !== String(farmerId));
      const product = conversation.productId && typeof conversation.productId === "object" ? conversation.productId as { name?: string; slug?: string } : null;
      const latest = messageByConversation.get(String(conversation._id));
      return { id: String(conversation._id), buyerName: participant?.name ?? "ক্রেতা", buyerImage: participant?.profileImage ?? "", buyerPhone: participant?.phone ?? "", buyerEmail: participant?.email ?? "", productName: product?.name ?? "পণ্য সম্পর্কে", productSlug: product?.slug ?? "", lastMessage: latest?.body ?? "", lastMessageAt: iso(latest?.createdAt) };
    }),
    notifications: notifications.map((item) => {
      const meta = item.metadata && typeof item.metadata === "object" ? item.metadata as Record<string, unknown> : null;
      const conversationId = typeof meta?.conversationId === "string" && /^[a-f\d]{24}$/i.test(meta.conversationId) ? meta.conversationId : "";
      const link = conversationId ? `/messages?conversation=${conversationId}` : (item.link || (item.type.includes("order") ? "/farmer/dashboard#orders" : item.type.includes("message") || item.type.includes("offer") || item.type.includes("inquiry") ? "/messages" : ""));
      return { id: String(item._id), title: item.title, body: item.body, link, read: Boolean(item.readAt), createdAt: iso(item.createdAt) };
    }),
    profile: profile ? { farmName: profile.farmName, farmAddress: profile.farmAddress, district: profile.district, upazila: profile.upazila, farmingExperience: profile.farmingExperience, description: profile.description ?? "", verificationStatus: profile.verificationStatus } : null,
    salesByMonth: salesByMonth.map((item) => ({ month: `${item._id.year}-${String(item._id.month).padStart(2, "0")}`, total: item.total, count: item.count })),
  };
}

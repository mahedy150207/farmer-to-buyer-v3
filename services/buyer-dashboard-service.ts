import { requireRole } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/mongodb";
import BuyerProfile from "@/models/BuyerProfile";
import Conversation from "@/models/Conversation";
import FavoriteProduct from "@/models/FavoriteProduct";
import Message from "@/models/Message";
import Notification from "@/models/Notification";
import Order from "@/models/Order";
import OrderItem from "@/models/OrderItem";

const iso = (value?: Date | string | null) => value ? new Date(value).toISOString() : null;

export async function getBuyerDashboardData() {
  const buyer = await requireRole("buyer");
  await connectToDatabase();
  const buyerId = buyer._id;
  const [orders, orderCount, pendingCount, completedCount, favorites, conversations, notifications, profile] = await Promise.all([
    Order.find({ buyerId }).sort({ createdAt: -1 }).limit(100).populate({ path: "farmerId", select: "name phone profileImage" }).lean(),
    Order.countDocuments({ buyerId }),
    Order.countDocuments({ buyerId, status: "pending" }),
    Order.countDocuments({ buyerId, status: "delivered" }),
    FavoriteProduct.find({ buyerId }).sort({ createdAt: -1 }).populate({ path: "productId", select: "name slug category price unit availableQuantity district upazila imageAssets images status farmerId" }).lean(),
    Conversation.find({ participants: buyerId }).sort({ lastMessageAt: -1, updatedAt: -1 }).limit(50).populate({ path: "participants", select: "name role profileImage" }).populate({ path: "productId", select: "name slug" }).lean(),
    Notification.find({ userId: buyerId }).sort({ createdAt: -1 }).limit(30).lean(),
    BuyerProfile.findOne({ userId: buyerId }).lean(),
  ]);
  const safeConversations = conversations.filter((conversation) => (conversation.participants as Array<{ role?: string }>).some((participant) => participant.role === "farmer"));
  const items = orders.length ? await OrderItem.find({ orderId: { $in: orders.map((order) => order._id) } }).sort({ createdAt: 1 }).lean() : [];
  const itemsByOrder = new Map<string, typeof items>();
  for (const item of items) itemsByOrder.set(String(item.orderId), [...(itemsByOrder.get(String(item.orderId)) ?? []), item]);
  const conversationIds = safeConversations.map((conversation) => conversation._id);
  const latestMessages = conversationIds.length ? await Message.aggregate([{ $match: { conversationId: { $in: conversationIds } } }, { $sort: { createdAt: -1 } }, { $group: { _id: "$conversationId", message: { $first: "$$ROOT" } } }]) : [];
  const messageMap = new Map(latestMessages.map((entry) => [String(entry._id), entry.message]));
  const unreadCount = conversationIds.length ? await Message.countDocuments({ conversationId: { $in: conversationIds }, recipientId: buyerId, readAt: { $exists: false } }) : 0;
  return {
    buyer: { id: String(buyer._id), name: buyer.name, email: buyer.email, phone: buyer.phone ?? "", address: buyer.address ?? "", district: buyer.district ?? "", upazila: buyer.upazila ?? "", profileImage: buyer.profileImage ?? "", profileImageAssetId: buyer.profileImageAssetId ? String(buyer.profileImageAssetId) : "", profileImagePublicId: buyer.profileImagePublicId ?? "" },
    stats: { orders: orderCount, pending: pendingCount, completed: completedCount, favorites: favorites.length, newMessages: unreadCount },
    orders: orders.map((order) => ({ id: String(order._id), orderNumber: order.orderNumber, status: order.status, subtotal: order.subtotal, deliveryFee: order.deliveryFee, total: order.total, deliveryAddress: order.deliveryAddress, district: order.district, upazila: order.upazila, notes: order.notes ?? "", createdAt: iso(order.createdAt), farmer: order.farmerId && typeof order.farmerId === "object" ? { name: (order.farmerId as { name?: string }).name ?? "কৃষক", phone: (order.farmerId as { phone?: string }).phone ?? "", profileImage: (order.farmerId as { profileImage?: string }).profileImage ?? "" } : { name: "কৃষক", phone: "", profileImage: "" }, items: (itemsByOrder.get(String(order._id)) ?? []).map((item) => ({ name: item.name, quantity: item.quantity, unit: item.unit, unitPrice: item.unitPrice, lineTotal: item.lineTotal })) })),
    favorites: favorites.flatMap((favorite) => favorite.productId && typeof favorite.productId === "object" ? [{ id: String(favorite._id), productId: String((favorite.productId as { _id: unknown })._id), name: (favorite.productId as { name?: string }).name ?? "", slug: (favorite.productId as { slug?: string }).slug ?? "", category: (favorite.productId as { category?: string }).category ?? "", price: (favorite.productId as { price?: number }).price ?? 0, unit: (favorite.productId as { unit?: string }).unit ?? "kg", availableQuantity: (favorite.productId as { availableQuantity?: number }).availableQuantity ?? 0, district: (favorite.productId as { district?: string }).district ?? "", upazila: (favorite.productId as { upazila?: string }).upazila ?? "", image: (favorite.productId as { imageAssets?: Array<{ optimizedUrl?: string }>; images?: string[] }).imageAssets?.[0]?.optimizedUrl ?? (favorite.productId as { images?: string[] }).images?.[0] ?? "", status: (favorite.productId as { status?: string }).status ?? "inactive" }] : []),
    conversations: safeConversations.map((conversation) => {
      const farmer = (conversation.participants as Array<{ _id: unknown; name?: string; role?: string; profileImage?: string }>).find((participant) => String(participant._id) !== String(buyerId));
      const product = conversation.productId && typeof conversation.productId === "object" ? conversation.productId as { name?: string; slug?: string } : null;
      const latest = messageMap.get(String(conversation._id));
      return { id: String(conversation._id), farmerName: farmer?.name ?? "কৃষক", farmerImage: farmer?.profileImage ?? "", productName: product?.name ?? "পণ্য সম্পর্কে", productSlug: product?.slug ?? "", lastMessage: latest?.body ?? "", lastMessageAt: iso(latest?.createdAt) };
    }),
    notifications: notifications.map((notification) => {
      const meta = notification.metadata && typeof notification.metadata === "object" ? notification.metadata as Record<string, unknown> : null;
      const conversationId = typeof meta?.conversationId === "string" && /^[a-f\d]{24}$/i.test(meta.conversationId) ? meta.conversationId : "";
      const link = conversationId ? `/messages?conversation=${conversationId}` : (notification.link || (notification.type.includes("order") ? "/buyer/dashboard#orders" : notification.type.includes("message") || notification.type.includes("offer") || notification.type.includes("inquiry") ? "/messages" : ""));
      return { id: String(notification._id), title: notification.title, body: notification.body, link, read: Boolean(notification.readAt), createdAt: iso(notification.createdAt) };
    }),
    profile: profile ? { businessName: profile.businessName, businessType: profile.businessType, businessAddress: profile.businessAddress, district: profile.district } : null,
  };
}

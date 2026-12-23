import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { AuthorizationError, requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import { withMongoTransaction } from "@/lib/mongo-transaction";
import ActivityLog from "@/models/ActivityLog";
import BuyerProfile from "@/models/BuyerProfile";
import Category from "@/models/Category";
import ContactRequest from "@/models/ContactRequest";
import Conversation from "@/models/Conversation";
import EmailTemplate from "@/models/EmailTemplate";
import FarmerProfile from "@/models/FarmerProfile";
import Message from "@/models/Message";
import Notification from "@/models/Notification";
import Order from "@/models/Order";
import OrderItem from "@/models/OrderItem";
import Product from "@/models/Product";
import Review from "@/models/Review";
import User from "@/models/User";
import WebsiteSetting from "@/models/WebsiteSetting";
import { recordAdminActivity } from "@/services/admin-audit";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const PAGE_SIZE = 20;
const resources = ["users", "farmers", "buyers", "products", "orders", "conversations", "reviews", "contacts", "notifications", "activities", "categories", "email-templates", "website-settings"] as const;
type Resource = (typeof resources)[number];
const esc = (value: string) => [...value].map((char) => "\\.^$|?*+()[]{}".includes(char) ? `\\${char}` : char).join("");
function auth(error: unknown) { if (error instanceof AuthorizationError) return NextResponse.json({ error: "অ্যাডমিন প্রবেশাধিকার প্রয়োজন।" }, { status: error.status }); throw error; }
function bad(message: string, status = 400) { return NextResponse.json({ error: message }, { status }); }
async function readBody(request: Request) { try { const value = await request.json(); return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null; } catch { return null; } }
function text(body: Record<string, unknown>, key: string, max: number) { return typeof body[key] === "string" ? (body[key] as string).trim().slice(0, max) : ""; }
function pageData(items: unknown[], total: number, page: number) { return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) }; }

export async function GET(request: NextRequest) {
  let admin; try { admin = await requireRole("admin"); } catch (error) { return auth(error); }
  const resource = request.nextUrl.searchParams.get("resource") as Resource | null;
  if (!resource || !resources.includes(resource)) return bad("মডিউলটি পাওয়া যায়নি।");
  await connectToDatabase();
  const page = Math.max(1, Math.min(10_000, Number(request.nextUrl.searchParams.get("page")) || 1)); const skip = (page - 1) * PAGE_SIZE;
  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100) ?? ""; const status = request.nextUrl.searchParams.get("status")?.slice(0, 40) ?? ""; const regex = q ? new RegExp(esc(q), "i") : null;
  if (["users", "farmers", "buyers"].includes(resource)) {
    const role = resource === "farmers" ? "farmer" : resource === "buyers" ? "buyer" : "";
    const query: Record<string, unknown> = { ...(role ? { role } : {}), ...(status ? { accountStatus: status } : {}), ...(regex ? { $or: [{ name: regex }, { email: regex }, { phone: regex }] } : {}) };
    const [users, total] = await Promise.all([User.find(query).select("name email phone role accountStatus isActive isEmailVerified createdAt profileImage district upazila").sort({ createdAt: -1 }).skip(skip).limit(PAGE_SIZE).lean(), User.countDocuments(query)]);
    const ids = users.filter((user) => user.role !== "admin").map((user) => user._id);
    const [farmProfiles, buyerProfiles] = await Promise.all([FarmerProfile.find({ userId: { $in: ids } }).select("userId farmName district upazila verificationStatus farmingExperience").lean(), BuyerProfile.find({ userId: { $in: ids } }).select("userId businessName district verificationStatus").lean()]);
    const farmers = new Map(farmProfiles.map((profile) => [String(profile.userId), profile])); const buyers = new Map(buyerProfiles.map((profile) => [String(profile.userId), profile]));
    return NextResponse.json(pageData(users.map((user) => { const profile = user.role === "farmer" ? farmers.get(String(user._id)) ?? null : buyers.get(String(user._id)) ?? null; return { id: String(user._id), name: user.name, email: user.email, phone: user.phone ?? "", role: user.role, accountStatus: user.accountStatus, isActive: user.isActive, isEmailVerified: user.isEmailVerified, profileVerification: profile?.verificationStatus ?? "missing", createdAt: user.createdAt.toISOString(), profileImage: user.profileImage ?? "", profile }; }), total, page), { headers: { "Cache-Control": "no-store" } });
  }
  if (resource === "products") {
    const query: Record<string, unknown> = { ...(status ? { status } : {}), ...(regex ? { $or: [{ name: regex }, { category: regex }, { slug: regex }] } : {}) };
    const [rows, total] = await Promise.all([Product.find(query).sort({ createdAt: -1 }).skip(skip).limit(PAGE_SIZE).populate({ path: "farmerId", select: "name email" }).lean(), Product.countDocuments(query)]);
    return NextResponse.json(pageData(rows.map((row) => ({ id: String(row._id), name: row.name, category: row.category, status: row.status, price: row.price, availableQuantity: row.availableQuantity, unit: row.unit, district: row.district, farmer: row.farmerId && typeof row.farmerId === "object" ? (row.farmerId as { name?: string }).name ?? "" : "", createdAt: row.createdAt.toISOString() })), total, page), { headers: { "Cache-Control": "no-store" } });
  }
  if (resource === "orders") {
    const query: Record<string, unknown> = { ...(status ? { status } : {}), ...(regex ? { orderNumber: regex } : {}) };
    const [rows, total] = await Promise.all([Order.find(query).sort({ createdAt: -1 }).skip(skip).limit(PAGE_SIZE).populate({ path: "buyerId", select: "name email" }).populate({ path: "farmerId", select: "name email" }).lean(), Order.countDocuments(query)]);
    return NextResponse.json(pageData(rows.map((row) => ({ id: String(row._id), orderNumber: row.orderNumber, status: row.status, total: row.total, createdAt: row.createdAt.toISOString(), buyer: row.buyerId && typeof row.buyerId === "object" ? (row.buyerId as { name?: string; email?: string }).name ?? "" : "", farmer: row.farmerId && typeof row.farmerId === "object" ? (row.farmerId as { name?: string; email?: string }).name ?? "" : "" })), total, page), { headers: { "Cache-Control": "no-store" } });
  }
  if (resource === "conversations") {
    const conversationId = request.nextUrl.searchParams.get("conversationId") ?? "";
    if (conversationId) {
      if (!Types.ObjectId.isValid(conversationId)) return bad("কথোপকথনটি পাওয়া যায়নি।", 404);
      const conversation = await Conversation.findById(conversationId).populate({ path: "participants", select: "name role profileImage" }).populate({ path: "productId", select: "name slug" }).lean();
      if (!conversation) return bad("কথোপকথনটি পাওয়া যায়নি।", 404);
      const messages = await Message.find({ conversationId: conversation._id, deletedAt: { $exists: false } }).sort({ createdAt: -1 }).limit(100).populate({ path: "senderId", select: "name role" }).lean();
      await recordAdminActivity(admin, "private_conversation.view", "Conversation", conversationId, request, { messageCount: messages.length });
      return NextResponse.json({ conversation: { id: String(conversation._id), status: conversation.status, participants: conversation.participants, product: conversation.productId }, messages: messages.reverse().map((message) => ({ id: String(message._id), body: message.body, kind: message.kind, createdAt: message.createdAt.toISOString(), sender: message.senderId && typeof message.senderId === "object" ? { name: (message.senderId as { name?: string }).name, role: (message.senderId as { role?: string }).role } : null })) }, { headers: { "Cache-Control": "no-store" } });
    }
    const query: Record<string, unknown> = status ? { status } : {};
    const [rows, total] = await Promise.all([Conversation.find(query).sort({ lastMessageAt: -1, updatedAt: -1 }).skip(skip).limit(PAGE_SIZE).populate({ path: "participants", select: "name role" }).populate({ path: "productId", select: "name" }).lean(), Conversation.countDocuments(query)]);
    return NextResponse.json(pageData(rows.map((row) => ({ id: String(row._id), status: row.status, updatedAt: row.lastMessageAt?.toISOString() ?? row.updatedAt.toISOString(), participants: (row.participants as Array<{ name?: string; role?: string }>).map((participant) => `${participant.name ?? ""} (${participant.role ?? ""})`), product: row.productId && typeof row.productId === "object" ? (row.productId as { name?: string }).name ?? "" : "সাধারণ কথোপকথন" })), total, page), { headers: { "Cache-Control": "no-store" } });
  }
  if (resource === "reviews") {
    const query: Record<string, unknown> = { ...(status ? { status } : {}) };
    const [rows, total] = await Promise.all([Review.find(query).sort({ createdAt: -1 }).skip(skip).limit(PAGE_SIZE).populate({ path: "reviewerId", select: "name" }).populate({ path: "productId", select: "name" }).lean(), Review.countDocuments(query)]);
    return NextResponse.json(pageData(rows.map((row) => ({ id: String(row._id), status: row.status, rating: row.rating, comment: row.comment ?? "", createdAt: row.createdAt.toISOString(), reviewer: row.reviewerId && typeof row.reviewerId === "object" ? (row.reviewerId as { name?: string }).name ?? "" : "", product: row.productId && typeof row.productId === "object" ? (row.productId as { name?: string }).name ?? "" : "" })), total, page), { headers: { "Cache-Control": "no-store" } });
  }
  if (resource === "contacts") {
    const query: Record<string, unknown> = { ...(status ? { status } : {}), ...(regex ? { $or: [{ name: regex }, { email: regex }, { subject: regex }] } : {}) };
    const [rows, total] = await Promise.all([ContactRequest.find(query).sort({ createdAt: -1 }).skip(skip).limit(PAGE_SIZE).lean(), ContactRequest.countDocuments(query)]);
    return NextResponse.json(pageData(rows.map((row) => ({ id: String(row._id), name: row.name, email: row.email, phone: row.phone ?? "", subject: row.subject, message: row.message, status: row.status, createdAt: row.createdAt.toISOString() })), total, page), { headers: { "Cache-Control": "no-store" } });
  }
  if (resource === "notifications") {
    const query: Record<string, unknown> = regex ? { $or: [{ title: regex }, { body: regex }] } : {};
    const [rows, total] = await Promise.all([Notification.find(query).sort({ createdAt: -1 }).skip(skip).limit(PAGE_SIZE).populate({ path: "userId", select: "name email role" }).lean(), Notification.countDocuments(query)]);
    return NextResponse.json(pageData(rows.map((row) => ({ id: String(row._id), title: row.title, body: row.body, type: row.type, read: Boolean(row.readAt), createdAt: row.createdAt.toISOString(), recipient: row.userId && typeof row.userId === "object" ? (row.userId as { name?: string; role?: string }).name ?? "" : "" })), total, page), { headers: { "Cache-Control": "no-store" } });
  }
  if (resource === "activities") {
    const [rows, total] = await Promise.all([ActivityLog.find(regex ? { $or: [{ action: regex }, { entityType: regex }] } : {}).sort({ createdAt: -1 }).skip(skip).limit(PAGE_SIZE).populate({ path: "actorId", select: "name role" }).lean(), ActivityLog.countDocuments(regex ? { $or: [{ action: regex }, { entityType: regex }] } : {})]);
    return NextResponse.json(pageData(rows.map((row) => ({ id: String(row._id), action: row.action, entityType: row.entityType, entityId: row.entityId ? String(row.entityId) : "", actor: row.actorId && typeof row.actorId === "object" ? (row.actorId as { name?: string }).name ?? "" : "সিস্টেম", createdAt: row.createdAt.toISOString() })), total, page), { headers: { "Cache-Control": "no-store" } });
  }
  const [modelRows, total] = await Promise.all([
    resource === "categories" ? Category.find(regex ? { name: regex } : {}).sort({ sortOrder: 1, name: 1 }).skip(skip).limit(PAGE_SIZE).lean() : resource === "email-templates" ? EmailTemplate.find(regex ? { $or: [{ name: regex }, { key: regex }] } : {}).sort({ name: 1 }).skip(skip).limit(PAGE_SIZE).lean() : WebsiteSetting.find(regex ? { $or: [{ key: regex }, { description: regex }] } : {}).sort({ key: 1 }).skip(skip).limit(PAGE_SIZE).lean(),
    resource === "categories" ? Category.countDocuments(regex ? { name: regex } : {}) : resource === "email-templates" ? EmailTemplate.countDocuments(regex ? { $or: [{ name: regex }, { key: regex }] } : {}) : WebsiteSetting.countDocuments(regex ? { $or: [{ key: regex }, { description: regex }] } : {}),
  ]);
  return NextResponse.json(pageData(modelRows.map((row) => ({ ...row, id: String(row._id), _id: undefined })), total, page), { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: NextRequest) {
  if (!isSameOriginRequest(request)) return bad("অনুরোধ গ্রহণ করা যায়নি।", 403);
  let admin; try { admin = await requireRole("admin"); } catch (error) { return auth(error); }
  const rate = await checkRateLimit(request, "admin-mutation", 120, 60 * 1000, admin.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many administrative changes. Try again shortly.");
  const body = await readBody(request); if (!body) return bad("তথ্য সঠিক নয়।");
  const resource = typeof body.resource === "string" ? body.resource as Resource : null; const id = typeof body.id === "string" ? body.id : ""; const action = text(body, "action", 40);
  if (!resource || !resources.includes(resource) || !Types.ObjectId.isValid(id)) return bad("রেকর্ডটি পাওয়া যায়নি।", 404);
  await connectToDatabase();
  if (resource === "users" || resource === "farmers" || resource === "buyers") {
    const user = await User.findById(id).select("role accountStatus isActive"); if (!user) return bad("ব্যবহারকারী পাওয়া যায়নি।", 404);
    if (resource === "farmers" && user.role !== "farmer" || resource === "buyers" && user.role !== "buyer") return bad("ভূমিকা মিলছে না।", 409);
    if (action === "suspend" || action === "restore") {
      if (action === "suspend" && String(admin._id) === String(id)) return bad("নিজের অ্যাডমিন অ্যাকাউন্ট স্থগিত করা যাবে না।", 409);
      if (action === "suspend" && user.role === "admin" && await User.countDocuments({ role: "admin", accountStatus: "active", isActive: true }) <= 1) return bad("শেষ সক্রিয় প্রশাসককে স্থগিত করা যাবে না।", 409);
      const next = action === "suspend" ? { accountStatus: "suspended", isActive: false } : { accountStatus: "active", isActive: true };
      await User.updateOne({ _id: id, role: user.role }, { $set: next });
      await recordAdminActivity(admin, `user.${action}`, "User", id, request, { role: user.role });
      return NextResponse.json({ success: true });
    }
    if (action === "verify" || action === "reject-verification") {
      let profileResult: { matchedCount: number } | undefined;
      if (resource === "farmers" && user.role === "farmer") profileResult = await FarmerProfile.updateOne({ userId: id }, { $set: { verificationStatus: action === "verify" ? "verified" : "rejected" } });
      else if (resource === "buyers" && user.role === "buyer") profileResult = await BuyerProfile.updateOne({ userId: id }, { $set: { verificationStatus: action === "verify" ? "verified" : "rejected" } });
      else return bad("এই ব্যবহারকারীর যাচাই প্রযোজ্য নয়।", 409);
      if (!profileResult?.matchedCount) return bad("প্রোফাইল পাওয়া যায়নি।", 404);
      await recordAdminActivity(admin, `profile.${action}`, user.role === "farmer" ? "FarmerProfile" : "BuyerProfile", id, request);
      return NextResponse.json({ success: true });
    }
    return bad("এই ব্যবহারকারী পরিবর্তনটি অনুমোদিত নয়।", 400);
  }
  if (resource === "products") {
    if (!["approve", "reject"].includes(action)) return bad("অনুমোদন বা প্রত্যাখ্যান বেছে নিন।");
    const product = await Product.findById(id).select("availableQuantity status"); if (!product) return bad("পণ্য পাওয়া যায়নি।", 404);
    if (action === "approve" && product.availableQuantity <= 0) return bad("মজুত না থাকায় পণ্যটি প্রকাশ করা যাচ্ছে না।", 409);
    await Product.updateOne({ _id: id }, { $set: { status: action === "approve" ? "active" : "rejected" } });
    await recordAdminActivity(admin, `product.${action}`, "Product", id, request);
    revalidatePath("/");
    revalidatePath("/market");
    return NextResponse.json({ success: true });
  }
  if (resource === "orders") {
    const nextStatus = text(body, "status", 40); if (!["pending", "accepted", "rejected", "negotiating", "confirmed", "processing", "shipped", "delivered", "cancelled"].includes(nextStatus)) return bad("অর্ডারের অবস্থা সঠিক নয়।");
    const order = await Order.findById(id); if (!order) return bad("অর্ডার পাওয়া যায়নি।", 404);
    if (["cancelled", "rejected", "delivered"].includes(order.status) && order.status !== nextStatus) return bad("চূড়ান্ত বা বাতিল হওয়া অর্ডারের অবস্থা আর পরিবর্তন করা যাবে না।", 409);
    const updated = await withMongoTransaction(async (session) => {
      const next = await Order.findOneAndUpdate({ _id: id, status: order.status }, { $set: { status: nextStatus }, $push: { statusHistory: { status: nextStatus, actorId: admin._id, note: "প্রশাসক প্যানেল থেকে আপডেট", createdAt: new Date() } } }, { new: true, ...(session ? { session } : {}) });
      if (!next) return null;
      if (["cancelled", "rejected"].includes(nextStatus) && !["cancelled", "rejected"].includes(order.status)) {
        const items = await OrderItem.find({ orderId: next._id, farmerId: next.farmerId }).session(session ?? null).lean();
        for (const item of items) {
          const product = await Product.findOneAndUpdate({ _id: item.productId, farmerId: next.farmerId }, { $inc: { availableQuantity: item.quantity } }, { new: true, ...(session ? { session } : {}) }).select("availableQuantity status");
          if (product && product.availableQuantity > 0 && product.status === "sold_out") await Product.updateOne({ _id: item.productId, farmerId: next.farmerId, status: "sold_out" }, { $set: { status: "active" }, ...(session ? { session } : {}) });
        }
      }
      return next;
    });
    if (!updated) return bad("অর্ডারটি পরিবর্তিত হয়েছে। আবার চেষ্টা করুন।", 409);
    await recordAdminActivity(admin, "order.status_update", "Order", id, request, { from: order.status, to: nextStatus });
    await Promise.allSettled([Notification.create({ userId: updated.buyerId, type: "order_update", title: "প্রশাসক অর্ডার হালনাগাদ করেছেন", body: `${updated.orderNumber} অর্ডারের অবস্থা: ${nextStatus}`, link: "/buyer/dashboard#orders" }), Notification.create({ userId: updated.farmerId, type: "order_update", title: "প্রশাসক অর্ডার হালনাগাদ করেছেন", body: `${updated.orderNumber} অর্ডারের অবস্থা: ${nextStatus}`, link: "/farmer/dashboard#orders" })]);
    return NextResponse.json({ success: true });
  }
  if (resource === "conversations") {
    const status = text(body, "status", 40); if (!["open", "archived", "blocked"].includes(status)) return bad("কথোপকথনের অবস্থা সঠিক নয়।");
    const updated = await Conversation.findByIdAndUpdate(id, { $set: { status } }, { new: true }); if (!updated) return bad("কথোপকথন পাওয়া যায়নি।", 404);
    await recordAdminActivity(admin, "private_conversation.moderate", "Conversation", id, request, { status });
    return NextResponse.json({ success: true });
  }
  if (resource === "reviews") {
    const status = text(body, "status", 40); if (!["published", "hidden", "pending"].includes(status)) return bad("রিভিউয়ের অবস্থা সঠিক নয়।");
    const updated = await Review.findByIdAndUpdate(id, { $set: { status } }, { new: true }); if (!updated) return bad("রিভিউ পাওয়া যায়নি।", 404);
    await recordAdminActivity(admin, "review.moderate", "Review", id, request, { status }); return NextResponse.json({ success: true });
  }
  if (resource === "contacts") {
    const status = text(body, "status", 40); if (!["new", "in_progress", "resolved", "spam"].includes(status)) return bad("যোগাযোগ অনুরোধের অবস্থা সঠিক নয়।");
    const updated = await ContactRequest.findByIdAndUpdate(id, { $set: { status, assignedTo: admin._id, ...(status === "resolved" ? { resolvedAt: new Date() } : {}) } }, { new: true }); if (!updated) return bad("অনুরোধ পাওয়া যায়নি।", 404);
    await recordAdminActivity(admin, "contact_request.update", "ContactRequest", id, request, { status }); return NextResponse.json({ success: true });
  }
  if (resource === "notifications") {
    const read = body.read === true; const updated = await Notification.findByIdAndUpdate(id, read ? { $set: { readAt: new Date() } } : { $unset: { readAt: 1 } }, { new: true }); if (!updated) return bad("নোটিফিকেশন পাওয়া যায়নি।", 404);
    await recordAdminActivity(admin, "notification.update", "Notification", id, request, { read }); return NextResponse.json({ success: true });
  }
  if (resource === "categories") {
    const name = text(body, "name", 100); const slug = text(body, "slug", 120).toLowerCase(); const description = text(body, "description", 500); const isActive = body.isActive !== false; const sortOrder = Number(body.sortOrder ?? 0);
    if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !Number.isInteger(sortOrder) || sortOrder < 0) return bad("বিভাগের তথ্য যাচাই করুন।");
    try { const updated = await Category.findByIdAndUpdate(id, { $set: { name, slug, description, isActive, sortOrder } }, { new: true, runValidators: true }); if (!updated) return bad("বিভাগ পাওয়া যায়নি।", 404); } catch (error) { if (error && typeof error === "object" && "code" in error && error.code === 11000) return bad("এই slug আগে থেকেই আছে।", 409); throw error; }
    await recordAdminActivity(admin, "category.update", "Category", id, request); return NextResponse.json({ success: true });
  }
  if (resource === "email-templates") {
    const subject = text(body, "subject", 200); const title = text(body, "title", 200); const content = text(body, "body", 5000); const buttonText = text(body, "buttonText", 100); const isActive = body.isActive !== false;
    if (!subject || !title || !content) return bad("ইমেইল টেমপ্লেটের বিষয়, শিরোনাম ও বার্তা প্রয়োজন।");
    const updated = await EmailTemplate.findByIdAndUpdate(id, { $set: { subject, title, body: content, buttonText, isActive } }, { new: true, runValidators: true }); if (!updated) return bad("টেমপ্লেট পাওয়া যায়নি।", 404);
    await recordAdminActivity(admin, "email_template.update", "EmailTemplate", id, request); return NextResponse.json({ success: true });
  }
  if (resource === "website-settings") {
    const key = text(body, "key", 100); const value = body.value; const description = text(body, "description", 300);
    if (!key || value === undefined || value === null || (typeof value === "string" && value.length > 2000)) return bad("ওয়েবসাইট সেটিংসের তথ্য সঠিক নয়।");
    const updated = await WebsiteSetting.findByIdAndUpdate(id, { $set: { key, value, description } }, { new: true, runValidators: true }); if (!updated) return bad("সেটিংস পাওয়া যায়নি।", 404);
    await recordAdminActivity(admin, "website_setting.update", "WebsiteSetting", id, request); return NextResponse.json({ success: true });
  }
  return bad("এই মডিউলে আপডেট সমর্থিত নয়।", 400);
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return bad("অনুরোধ গ্রহণ করা যায়নি।", 403);
  let admin; try { admin = await requireRole("admin"); } catch (error) { return auth(error); }
  const rate = await checkRateLimit(request, "admin-mutation", 120, 60 * 1000, admin.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many administrative changes. Try again shortly.");
  const body = await readBody(request); if (!body) return bad("তথ্য সঠিক নয়।");
  const resource = typeof body.resource === "string" ? body.resource as Resource : null; if (!resource) return bad("মডিউলটি পাওয়া যায়নি।");
  await connectToDatabase();
  if (resource === "categories") {
    const name = text(body, "name", 100); const slug = text(body, "slug", 120).toLowerCase(); const description = text(body, "description", 500);
    if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return bad("বিভাগের নাম ও ইংরেজি slug দিন।");
    try { const row = await Category.create({ name, slug, description }); await recordAdminActivity(admin, "category.create", "Category", String(row._id), request); return NextResponse.json({ success: true }, { status: 201 }); } catch (error) { if (error && typeof error === "object" && "code" in error && error.code === 11000) return bad("এই slug আগে থেকেই আছে।", 409); throw error; }
  }
  if (resource === "email-templates") {
    const key = text(body, "key", 100).toLowerCase(); const name = text(body, "name", 160); const subject = text(body, "subject", 200); const title = text(body, "title", 200); const content = text(body, "body", 5000);
    if (!/^[a-z0-9_-]{2,100}$/.test(key) || !name || !subject || !title || !content) return bad("টেমপ্লেটের সব তথ্য দিন।");
    try { const row = await EmailTemplate.create({ key, name, subject, title, body: content }); await recordAdminActivity(admin, "email_template.create", "EmailTemplate", String(row._id), request); return NextResponse.json({ success: true }, { status: 201 }); } catch (error) { if (error && typeof error === "object" && "code" in error && error.code === 11000) return bad("এই টেমপ্লেট key আগে থেকেই আছে।", 409); throw error; }
  }
  if (resource === "website-settings") {
    const key = text(body, "key", 100); const value = body.value; const description = text(body, "description", 300);
    if (!key || value === undefined || value === null) return bad("সেটিংসের key ও value দিন।");
    const row = await WebsiteSetting.findOneAndUpdate({ key }, { $set: { value, description } }, { upsert: true, new: true, runValidators: true }); await recordAdminActivity(admin, "website_setting.upsert", "WebsiteSetting", String(row._id), request); return NextResponse.json({ success: true }, { status: 201 });
  }
  if (resource === "notifications") {
    const title = text(body, "title", 160); const content = text(body, "body", 1000); const audience = text(body, "audience", 20);
    if (!title || !content || !["all", "farmers", "buyers"].includes(audience)) return bad("শিরোনাম, বার্তা ও প্রাপক বেছে নিন।");
    const query = audience === "all" ? { accountStatus: "active", isActive: true } : { role: audience === "farmers" ? "farmer" : "buyer", accountStatus: "active", isActive: true };
    const recipients = await User.find(query).select("_id").limit(50_000).lean();
    if (recipients.length) await Notification.insertMany(recipients.map((user) => ({ userId: user._id, type: "admin_announcement", title, body: content, link: "/" })), { ordered: false });
    await recordAdminActivity(admin, "notification.broadcast", "Notification", undefined, request, { audience, count: recipients.length });
    return NextResponse.json({ success: true, count: recipients.length }, { status: 201 });
  }
  return bad("এই মডিউলে নতুন রেকর্ড যোগ করা যায় না।", 400);
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) return bad("অনুরোধ গ্রহণ করা যায়নি।", 403);
  let admin; try { admin = await requireRole("admin"); } catch (error) { return auth(error); }
  const rate = await checkRateLimit(request, "admin-mutation", 120, 60 * 1000, admin.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many administrative changes. Try again shortly.");
  const resource = request.nextUrl.searchParams.get("resource") as Resource | null; const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!resource || !resources.includes(resource) || !Types.ObjectId.isValid(id)) return bad("রেকর্ডটি পাওয়া যায়নি।", 404);
  await connectToDatabase();
  if (resource === "categories") { const category = await Category.findById(id); if (!category) return bad("বিভাগ পাওয়া যায়নি।", 404); if (await Product.exists({ category: category.name })) return bad("এই বিভাগে পণ্য আছে, তাই মুছবেন না। আগে পণ্যের বিভাগ বদলান।", 409); await category.deleteOne(); }
  else if (resource === "reviews") { const result = await Review.deleteOne({ _id: id }); if (!result.deletedCount) return bad("রিভিউ পাওয়া যায়নি।", 404); }
  else if (resource === "notifications") { const result = await Notification.deleteOne({ _id: id }); if (!result.deletedCount) return bad("নোটিফিকেশন পাওয়া যায়নি।", 404); }
  else if (resource === "email-templates") { const result = await EmailTemplate.deleteOne({ _id: id }); if (!result.deletedCount) return bad("টেমপ্লেট পাওয়া যায়নি।", 404); }
  else if (resource === "website-settings") { const result = await WebsiteSetting.deleteOne({ _id: id }); if (!result.deletedCount) return bad("সেটিংস পাওয়া যায়নি।", 404); }
  else return bad("এই মডিউলে মুছে ফেলা নিষিদ্ধ।", 403);
  await recordAdminActivity(admin, `${resource}.delete`, resource, id, request);
  return NextResponse.json({ success: true });
}

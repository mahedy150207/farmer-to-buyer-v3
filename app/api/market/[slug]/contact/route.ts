import { NextResponse } from "next/server";
import { AuthorizationError, requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import Product from "@/models/Product";
import User from "@/models/User";
import FarmerProfile from "@/models/FarmerProfile";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Notification from "@/models/Notification";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";


export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  let buyer: Awaited<ReturnType<typeof requireRole>>;
  try { buyer = await requireRole("buyer"); }
  catch (error) { if (error instanceof AuthorizationError) return NextResponse.json({ error: "কৃষকের সঙ্গে যোগাযোগ করতে ক্রেতা হিসেবে লগইন করুন।" }, { status: error.status }); throw error; }
  const rate = await checkRateLimit(request, "product-inquiry", 15, 60 * 60 * 1000, buyer.id);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds, "Too many inquiries. Try again later.");
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 180) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি।" }, { status: 404 });
  let raw: unknown;
  try { raw = await request.json(); } catch { return NextResponse.json({ error: "বার্তাটি সঠিকভাবে লিখুন।" }, { status: 400 }); }
  const messageText = raw && typeof raw === "object" && !Array.isArray(raw) && "message" in raw && typeof raw.message === "string" ? raw.message.trim() : "";
  if (messageText.length < 5 || messageText.length > 2000) return NextResponse.json({ error: "বার্তা ৫ থেকে ২০০০ অক্ষরের মধ্যে লিখুন।" }, { status: 400 });
  await connectToDatabase();
  const product = await Product.findOne({ slug, status: "active", availableQuantity: { $gt: 0 } }).select("farmerId");
  if (!product) return NextResponse.json({ error: "পণ্যটি এখন পাওয়া যাচ্ছে না।" }, { status: 404 });
  const farmer = await User.findOne({ _id: product.farmerId, role: "farmer", accountStatus: "active", isActive: true, isEmailVerified: true }).select("_id");
  if (!farmer) return NextResponse.json({ error: "কৃষকের অ্যাকাউন্টটি এখন সক্রিয় নয়।" }, { status: 404 });
  const rejectedProfile = await FarmerProfile.exists({ userId: farmer._id, verificationStatus: "rejected" });
  if (rejectedProfile) return NextResponse.json({ error: "কৃষকের প্রোফাইলটি এখন যোগাযোগের জন্য অনুমোদিত নয়।" }, { status: 403 });
  let conversation = await Conversation.findOne({ productId: product._id, participants: { $all: [buyer._id, farmer._id], $size: 2 }, status: "open" });
  if (!conversation) conversation = await Conversation.create({ participants: [buyer._id, farmer._id], productId: product._id, status: "open" });
  const message = await Message.create({ conversationId: conversation._id, senderId: buyer._id, recipientId: farmer._id, body: messageText, kind: "inquiry" });
  await Conversation.updateOne({ _id: conversation._id }, { $set: { lastMessageId: message._id, lastMessageAt: message.createdAt } });
  await Notification.create({ userId: farmer._id, type: "new_inquiry", title: "ক্রেতার নতুন পণ্য জিজ্ঞাসা", body: messageText.slice(0, 180), link: `/messages?conversation=${conversation._id}`, metadata: { conversationId: String(conversation._id), messageId: String(message._id), productId: String(product._id) } }).catch(() => undefined);
  return NextResponse.json({ success: true, conversationId: conversation.id }, { status: 201 });
}

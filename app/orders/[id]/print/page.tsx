import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Types } from "mongoose";
import { requireRoleOrRedirect } from "@/lib/authorization";
import { connectToDatabase } from "@/lib/mongodb";
import Order from "@/models/Order";
import OrderItem from "@/models/OrderItem";
import User from "@/models/User";
import PrintButton from "./print-button";

const statusLabels: Record<string, string> = { pending: "অপেক্ষমাণ", accepted: "কৃষক গ্রহণ করেছেন", rejected: "প্রত্যাখ্যাত", negotiating: "দরদাম চলছে", confirmed: "নিশ্চিত", processing: "প্রস্তুত হচ্ছে", shipped: "পাঠানো হয়েছে", delivered: "পৌঁছে দেওয়া হয়েছে", cancelled: "বাতিল" };
const money = (value: number) => `৳${new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 2 }).format(value)}`;

async function PrintOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRoleOrRedirect("buyer", "farmer");
  if (!Types.ObjectId.isValid(id)) notFound();
  await connectToDatabase();
  const ownership = user.role === "buyer" ? { buyerId: user._id } : { farmerId: user._id };
  const order = await Order.findOne({ _id: id, ...ownership }).lean();
  if (!order) notFound();
  const [items, buyer, farmer] = await Promise.all([
    OrderItem.find({ orderId: order._id }).sort({ createdAt: 1 }).lean(),
    User.findById(order.buyerId).select("name phone email").lean(),
    User.findById(order.farmerId).select("name phone email").lean(),
  ]);
  return <main className="print-order"><nav className="print-order-actions"><a href={user.role === "buyer" ? "/buyer/dashboard#orders" : "/farmer/dashboard#orders"}>← অর্ডারে ফিরুন</a><PrintButton /></nav><article><header><span>কৃষিবন্ধু · সরাসরি কৃষি বাজার</span><h1>অর্ডার বিবরণ</h1><strong>#{order.orderNumber}</strong><p>তারিখ: {new Intl.DateTimeFormat("bn-BD", { dateStyle: "long", timeZone: "Asia/Dhaka" }).format(new Date(order.createdAt))}</p><b className={`print-status status-${order.status}`}>{statusLabels[order.status] ?? order.status}</b></header><section className="print-parties"><div><h2>ক্রেতা</h2><strong>{buyer?.name ?? "—"}</strong><p>{buyer?.phone ?? ""}</p><p>{buyer?.email ?? ""}</p><p>{order.deliveryAddress}</p><p>{order.upazila}, {order.district}</p></div><div><h2>কৃষক</h2><strong>{farmer?.name ?? "—"}</strong><p>{farmer?.phone ?? ""}</p><p>{farmer?.email ?? ""}</p></div></section><table><thead><tr><th>পণ্য</th><th>পরিমাণ</th><th>একক মূল্য</th><th>মোট</th></tr></thead><tbody>{items.map((item) => <tr key={String(item._id)}><td>{item.name}</td><td>{item.quantity} {item.unit}</td><td>{money(item.unitPrice)}</td><td>{money(item.lineTotal)}</td></tr>)}</tbody></table><section className="print-total"><p>পণ্যের মূল্য <strong>{money(order.subtotal)}</strong></p><p>ডেলিভারি <strong>{money(order.deliveryFee)}</strong></p><p className="print-grand-total">সর্বমোট <strong>{money(order.total)}</strong></p><small>পেমেন্ট: সরাসরি ক্রেতা ও কৃষকের মধ্যে · পেমেন্ট অবস্থা: {order.paymentStatus === "unpaid" ? "পরিশোধ বাকি" : order.paymentStatus}</small></section><section className="print-history"><h2>অর্ডারের অগ্রগতি</h2>{order.statusHistory?.length ? order.statusHistory.map((entry, index) => <p key={`${entry.status}-${index}`}><b>{statusLabels[entry.status] ?? entry.status}</b><span>{entry.note}</span><time>{new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(entry.createdAt))}</time></p>) : <p>প্রাথমিক অবস্থা: {statusLabels[order.status] ?? order.status}</p>}</section><footer>এই বিবরণীটি কৃষিবন্ধুর অর্ডার রেকর্ড থেকে তৈরি।</footer></article></main>;
}

export default function PrintOrderPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<main className="print-order">অর্ডার বিবরণ লোড হচ্ছে…</main>}><PrintOrder params={params} /></Suspense>;
}

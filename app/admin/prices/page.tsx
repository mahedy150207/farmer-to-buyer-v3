import Link from "next/link";
import MarketPricesManager from "@/components/admin/market-prices-manager";

export const metadata = { title: "বাজারদর পরিচালনা | কৃষিবন্ধু" };
export default function AdminPricesPage() {
  return <main className="admin-prices-page"><nav className="admin-prices-nav"><Link href="/admin/dashboard">← ড্যাশবোর্ড</Link><Link href="/admin/prices">বাজারদর</Link><Link href="/admin/settings/email">ইমেইল সেটিংস</Link></nav><header><span>প্রশাসক প্যানেল</span><h1>বাজারদর পরিচালনা</h1><p>উৎস যাচাই করে এলাকাভিত্তিক বাজারদর যোগ, সম্পাদনা ও মুছে ফেলুন।</p></header><MarketPricesManager /></main>;
}

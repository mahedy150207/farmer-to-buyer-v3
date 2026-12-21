import { Suspense } from "react";
import BuyerDashboard from "@/components/buyer/buyer-dashboard";
import { getBuyerDashboardData } from "@/services/buyer-dashboard-service";
import { getMarketplaceData, parseMarketFilters } from "@/services/market-service";

export const metadata = { title: "ক্রেতা ড্যাশবোর্ড | কৃষিবন্ধু", description: "ফসল খুঁজুন, কৃষকের সঙ্গে যোগাযোগ করুন এবং আপনার অর্ডার পরিচালনা করুন।" };

async function DashboardData() {
  const [buyerData, marketData] = await Promise.all([getBuyerDashboardData(), getMarketplaceData(parseMarketFilters({}).filters)]);
  return <BuyerDashboard initialData={buyerData} initialMarket={marketData} />;
}

export default function BuyerDashboardPage() {
  return <Suspense fallback={<main className="buyer-loading">ক্রেতা ড্যাশবোর্ড লোড হচ্ছে…</main>}><DashboardData /></Suspense>;
}

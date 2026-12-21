import { Suspense } from "react";
import FarmerDashboard from "@/components/farmer/farmer-dashboard";
import { getFarmerDashboardData } from "@/services/farmer-dashboard-service";

export const metadata = { title: "কৃষক ড্যাশবোর্ড | কৃষিবন্ধু", description: "আপনার পণ্য, অর্ডার, বার্তা এবং বিক্রয় পরিচালনা করুন।" };

async function DashboardData() {
  return <FarmerDashboard data={await getFarmerDashboardData()} />;
}

export default function FarmerDashboardPage() {
  return <Suspense fallback={<main className="farmer-loading">কৃষক ড্যাশবোর্ড লোড হচ্ছে…</main>}><DashboardData /></Suspense>;
}

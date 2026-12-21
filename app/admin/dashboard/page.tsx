import { Suspense } from "react";
import AdminDashboard from "@/components/admin/admin-dashboard";
import { getAdminDashboardData } from "@/services/admin-dashboard-service";

export const metadata = { title: "অ্যাডমিন ড্যাশবোর্ড | কৃষিবন্ধু", description: "ব্যবহারকারী, পণ্য, অর্ডার এবং সাইট কার্যক্রম পরিচালনা করুন।" };
async function DashboardData() { return <AdminDashboard initialData={await getAdminDashboardData()} />; }
export default function AdminDashboardPage() { return <Suspense fallback={<main className="admin-loading">অ্যাডমিন ড্যাশবোর্ড লোড হচ্ছে…</main>}><DashboardData /></Suspense>; }

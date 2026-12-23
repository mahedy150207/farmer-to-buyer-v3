import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/authorization";

export const instant = false;

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "farmer") redirect("/farmer/dashboard");
  if (user.role === "buyer") redirect("/buyer/dashboard");
  redirect("/admin/dashboard");
}

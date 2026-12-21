import { requireUser } from "@/lib/authorization";
import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireUser();
  return children;
}

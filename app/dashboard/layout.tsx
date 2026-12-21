import { requireUser } from "@/lib/authorization";
import type { ReactNode } from "react";

export const instant = false;

export default async function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireUser();
  return children;
}

import type { ReactNode } from "react";
import { requireRoleOrRedirect } from "@/lib/authorization";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireRoleOrRedirect("admin");
  return children;
}

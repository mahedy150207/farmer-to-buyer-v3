import type { ReactNode } from "react";
import { requireRoleOrRedirect } from "@/lib/authorization";

export const dynamic = "force-dynamic";

export default async function FarmerLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireRoleOrRedirect("farmer");
  return children;
}

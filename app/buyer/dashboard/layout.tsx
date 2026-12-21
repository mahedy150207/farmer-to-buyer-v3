import type { ReactNode } from "react";
import { requireRoleOrRedirect } from "@/lib/authorization";

export const instant = false;

export default async function BuyerLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireRoleOrRedirect("buyer");
  return children;
}

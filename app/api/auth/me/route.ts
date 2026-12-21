import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/authorization";
export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthenticated." }, { status: 401 });
  return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, profileImage: user.profileImage, district: user.district } }, { headers: { "Cache-Control": "no-store" } });
}

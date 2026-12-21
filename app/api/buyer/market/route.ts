import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/authorization";
import { parseMarketFilters, getMarketplaceData } from "@/services/market-service";

export async function GET(request: NextRequest) {
  try { await requireRole("buyer"); } catch { return NextResponse.json({ error: "ক্রেতা হিসেবে লগইন করুন।" }, { status: 401 }); }
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = parseMarketFilters(params);
  if (parsed.errors.length) return NextResponse.json({ error: parsed.errors[0] }, { status: 400 });
  try { return NextResponse.json(await getMarketplaceData(parsed.filters), { headers: { "Cache-Control": "private, no-store" } }); }
  catch { return NextResponse.json({ error: "বাজারের পণ্য এই মুহূর্তে পাওয়া যাচ্ছে না।" }, { status: 503 }); }
}

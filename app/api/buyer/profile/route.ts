import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import BuyerProfile from "@/models/BuyerProfile";
import User from "@/models/User";

export async function PATCH(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let buyer; try { buyer = await requireRole("buyer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  let body: Record<string, unknown>; try { const raw = await request.json(); if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(); body = raw as Record<string, unknown>; } catch { return NextResponse.json({ error: "তথ্য সঠিক নয়।" }, { status: 400 }); }
  const limits = { businessName: 160, businessType: 100, businessAddress: 500, district: 100, upazila: 100, phone: 32, address: 500 };
  const result: Record<string, string> = {};
  for (const key of Object.keys(limits) as Array<keyof typeof limits>) {
    if (body[key] === undefined && key === "upazila") continue;
    if (typeof body[key] !== "string") return NextResponse.json({ error: "প্রয়োজনীয় প্রোফাইল তথ্য পূরণ করুন।" }, { status: 400 });
    const value = (body[key] as string).trim(); if ((["businessName", "businessType", "businessAddress", "district"] as string[]).includes(key) && !value || value.length > limits[key]) return NextResponse.json({ error: "প্রোফাইলের তথ্য সঠিক নয়।" }, { status: 400 }); result[key] = value;
  }
  await connectToDatabase();
  await BuyerProfile.updateOne({ userId: buyer._id }, { $set: { businessName: result.businessName, businessType: result.businessType, businessAddress: result.businessAddress, district: result.district } }, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
  await User.updateOne({ _id: buyer._id }, { $set: { phone: result.phone, address: result.address, district: result.district, ...(result.upazila !== undefined ? { upazila: result.upazila } : {}) } });
  return NextResponse.json({ success: true });
}

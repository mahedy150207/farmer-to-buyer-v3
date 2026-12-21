import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/authorization";
import { isSameOriginRequest } from "@/lib/csrf";
import { connectToDatabase } from "@/lib/mongodb";
import FarmerProfile from "@/models/FarmerProfile";
import User from "@/models/User";

export async function PATCH(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "অনুরোধ গ্রহণ করা যায়নি।" }, { status: 403 });
  let farmer; try { farmer = await requireRole("farmer"); } catch { return NextResponse.json({ error: "অনুমতি নেই।" }, { status: 401 }); }
  let body: Record<string, unknown>; try { const raw = await request.json(); if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(); body = raw as Record<string, unknown>; } catch { return NextResponse.json({ error: "তথ্য সঠিক নয়।" }, { status: 400 }); }
  const fields = ["farmName", "farmAddress", "district", "upazila", "description"] as const; const values: Record<string, string> = {};
  const limits: Record<string, number> = { farmName: 160, farmAddress: 500, district: 100, upazila: 100, description: 3000 };
  for (const key of fields) { if (typeof body[key] !== "string") return NextResponse.json({ error: "সব প্রোফাইল তথ্য পূরণ করুন।" }, { status: 400 }); values[key] = body[key].trim(); if (values[key].length > limits[key] || (key !== "description" && !values[key])) return NextResponse.json({ error: "প্রোফাইলের তথ্য সঠিক নয়।" }, { status: 400 }); }
  const farmingExperience = Number(body.farmingExperience); if (!Number.isInteger(farmingExperience) || farmingExperience < 0 || farmingExperience > 100) return NextResponse.json({ error: "অভিজ্ঞতার বছর সঠিক নয়।" }, { status: 400 });
  await connectToDatabase();
  await FarmerProfile.updateOne({ userId: farmer._id }, { $set: { ...values, farmingExperience } }, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
  await User.updateOne({ _id: farmer._id }, { $set: { district: values.district, upazila: values.upazila, address: values.farmAddress } });
  return NextResponse.json({ success: true });
}

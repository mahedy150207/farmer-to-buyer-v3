import { connectToDatabase } from "@/lib/mongodb";
import MarketPrice from "@/models/MarketPrice";

export type PriceFilters = { district: string; upazila: string; category: string };
const validFilter = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 100) : "";

export async function getMarketPriceData(raw: Partial<PriceFilters> = {}) {
  await connectToDatabase();
  const filters = { district: validFilter(raw.district), upazila: validFilter(raw.upazila), category: validFilter(raw.category) };
  const query: Record<string, unknown> = { source: { $type: "string", $ne: "" } };
  if (filters.district) query.district = filters.district;
  if (filters.upazila) query.upazila = filters.upazila;
  if (filters.category) query.category = filters.category;
  const [records, districts, upazilas] = await Promise.all([
    MarketPrice.aggregate([{ $match: query }, { $sort: { recordedAt: -1, _id: -1 } }, { $group: { _id: { productName: "$productName", district: "$district", upazila: "$upazila" }, record: { $first: "$$ROOT" } } }, { $replaceRoot: { newRoot: "$record" } }, { $sort: { category: 1, productName: 1, district: 1, upazila: 1 } }, { $limit: 200 }]),
    MarketPrice.distinct("district", { source: { $type: "string", $ne: "" } }),
    filters.district ? MarketPrice.distinct("upazila", { district: filters.district, source: { $type: "string", $ne: "" } }) : MarketPrice.distinct("upazila", { source: { $type: "string", $ne: "" } }),
  ]);
  return {
    filters,
    records: records.map((record) => ({ id: String(record._id), productName: record.productName, category: record.category, district: record.district, upazila: record.upazila, unit: record.unit, minPrice: record.minPrice, maxPrice: record.maxPrice, averagePrice: record.averagePrice, source: record.source, recordedAt: record.recordedAt.toISOString() })),
    districts: districts.filter((value): value is string => typeof value === "string").sort((a, b) => a.localeCompare(b, "bn")),
    upazilas: upazilas.filter((value): value is string => typeof value === "string").sort((a, b) => a.localeCompare(b, "bn")),
  };
}

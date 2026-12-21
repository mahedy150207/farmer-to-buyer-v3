import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ productName: { type: String, required: true, trim: true, maxlength: 160 }, category: { type: String, required: true, trim: true, maxlength: 100 }, district: { type: String, required: true, trim: true, maxlength: 100 }, upazila: { type: String, required: true, trim: true, maxlength: 100 }, unit: { type: String, enum: ["kg", "মন", "বস্তা", "টন", "পিস"], required: true }, minPrice: { type: Number, required: true, min: 0 }, maxPrice: { type: Number, required: true, min: 0 }, averagePrice: { type: Number, required: true, min: 0 }, recordedAt: { type: Date, required: true, default: Date.now }, source: { type: String, required: true, trim: true, minlength: 2, maxlength: 200 } }, { timestamps: true });
schema.pre("validate", function () { if (this.minPrice > this.maxPrice || this.averagePrice < this.minPrice || this.averagePrice > this.maxPrice) this.invalidate("averagePrice", "দামগুলোতে সর্বনিম্ন ≤ গড় ≤ সর্বোচ্চ হতে হবে।"); });
schema.index({ district: 1, upazila: 1, category: 1, productName: 1, recordedAt: -1 }); schema.index({ recordedAt: -1 });
export type MarketPriceDocument = InferSchemaType<typeof schema>;
export default getModel<MarketPriceDocument>("MarketPrice", schema);

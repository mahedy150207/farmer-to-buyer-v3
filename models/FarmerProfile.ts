import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true }, farmName: { type: String, required: true, trim: true, maxlength: 160 }, farmAddress: { type: String, required: true, trim: true, maxlength: 500 }, district: { type: String, required: true, trim: true, maxlength: 100 }, upazila: { type: String, required: true, trim: true, maxlength: 100 }, farmingExperience: { type: Number, min: 0, max: 100, default: 0 }, description: { type: String, trim: true, maxlength: 3000 }, verificationStatus: { type: String, enum: ["pending", "verified", "rejected"], default: "pending" } }, { timestamps: true });
schema.index({ userId: 1 }, { unique: true }); schema.index({ district: 1, upazila: 1, verificationStatus: 1 });
export type FarmerProfileDocument = InferSchemaType<typeof schema>;
export default getModel<FarmerProfileDocument>("FarmerProfile", schema);

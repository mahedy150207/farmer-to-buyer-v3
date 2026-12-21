import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true }, businessName: { type: String, required: true, trim: true, maxlength: 160 }, businessType: { type: String, required: true, trim: true, maxlength: 100 }, businessAddress: { type: String, required: true, trim: true, maxlength: 500 }, district: { type: String, required: true, trim: true, maxlength: 100 }, verificationStatus: { type: String, enum: ["pending", "verified", "rejected"], default: "pending", index: true } }, { timestamps: true });
schema.index({ userId: 1 }, { unique: true }); schema.index({ district: 1, businessType: 1 });
export type BuyerProfileDocument = InferSchemaType<typeof schema>;
export default getModel<BuyerProfileDocument>("BuyerProfile", schema);

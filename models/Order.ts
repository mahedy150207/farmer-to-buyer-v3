import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ buyerId: { type: Schema.Types.ObjectId, ref: "User", required: true }, farmerId: { type: Schema.Types.ObjectId, ref: "User", required: true }, orderNumber: { type: String, required: true, unique: true, trim: true }, status: { type: String, enum: ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "rejected"], default: "pending" }, subtotal: { type: Number, required: true, min: 0 }, deliveryFee: { type: Number, min: 0, default: 0 }, total: { type: Number, required: true, min: 0 }, deliveryAddress: { type: String, required: true, trim: true, maxlength: 500 }, district: { type: String, required: true, trim: true }, upazila: { type: String, required: true, trim: true }, notes: { type: String, maxlength: 2000 } }, { timestamps: true });
schema.index({ buyerId: 1, createdAt: -1 }); schema.index({ farmerId: 1, status: 1, createdAt: -1 });
export type OrderDocument = InferSchemaType<typeof schema>;
export default getModel<OrderDocument>("Order", schema);

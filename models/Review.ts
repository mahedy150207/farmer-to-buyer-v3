import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ productId: { type: Schema.Types.ObjectId, ref: "Product", required: true }, orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true }, reviewerId: { type: Schema.Types.ObjectId, ref: "User", required: true }, farmerId: { type: Schema.Types.ObjectId, ref: "User", required: true }, rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger }, comment: { type: String, trim: true, maxlength: 3000 }, status: { type: String, enum: ["published", "hidden", "pending"], default: "published" } }, { timestamps: true });
schema.index({ orderId: 1, reviewerId: 1, productId: 1 }, { unique: true }); schema.index({ productId: 1, status: 1, createdAt: -1 });
export type ReviewDocument = InferSchemaType<typeof schema>;
export default getModel<ReviewDocument>("Review", schema);

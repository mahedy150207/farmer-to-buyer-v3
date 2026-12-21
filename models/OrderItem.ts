import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true }, productId: { type: Schema.Types.ObjectId, ref: "Product", required: true }, farmerId: { type: Schema.Types.ObjectId, ref: "User", required: true }, name: { type: String, required: true, trim: true, maxlength: 160 }, quantity: { type: Number, required: true, min: 0.001 }, unit: { type: String, enum: ["kg", "মন", "বস্তা", "টন", "পিস"], required: true }, unitPrice: { type: Number, required: true, min: 0 }, lineTotal: { type: Number, required: true, min: 0 } }, { timestamps: true });
schema.index({ orderId: 1, productId: 1 }, { unique: true }); schema.index({ farmerId: 1, createdAt: -1 });
export type OrderItemDocument = InferSchemaType<typeof schema>;
export default getModel<OrderItemDocument>("OrderItem", schema);

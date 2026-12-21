import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const offerSchema = new Schema({ amount: { type: Number, min: 0.01, required: true }, quantity: { type: Number, min: 0.001, required: true }, status: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" }, respondedBy: { type: Schema.Types.ObjectId, ref: "User" }, respondedAt: Date, orderId: { type: Schema.Types.ObjectId, ref: "Order" } }, { _id: false });
const schema = new Schema({ conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true }, senderId: { type: Schema.Types.ObjectId, ref: "User", required: true }, recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true }, body: { type: String, required: true, trim: true, maxlength: 5000 }, kind: { type: String, enum: ["text", "inquiry", "offer", "offer-response"], default: "text", index: true }, offer: { type: offerSchema }, relatedMessageId: { type: Schema.Types.ObjectId, ref: "Message" }, attachments: { type: [{ type: String, maxlength: 2048 }], default: [] }, readAt: Date, deletedAt: Date }, { timestamps: true });
schema.index({ conversationId: 1, createdAt: -1 }); schema.index({ recipientId: 1, readAt: 1, createdAt: -1 });
schema.index({ conversationId: 1, kind: 1, createdAt: -1 });
export type MessageDocument = InferSchemaType<typeof schema>;
export default getModel<MessageDocument>("Message", schema);

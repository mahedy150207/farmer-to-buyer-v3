import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true }, senderId: { type: Schema.Types.ObjectId, ref: "User", required: true }, recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true }, body: { type: String, required: true, trim: true, maxlength: 5000 }, attachments: { type: [{ type: String, maxlength: 2048 }], default: [] }, readAt: Date, deletedAt: Date }, { timestamps: true });
schema.index({ conversationId: 1, createdAt: -1 }); schema.index({ recipientId: 1, readAt: 1, createdAt: -1 });
export type MessageDocument = InferSchemaType<typeof schema>;
export default getModel<MessageDocument>("Message", schema);

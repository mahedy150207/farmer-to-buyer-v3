import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ participants: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], required: true, validate: [(v: unknown[]) => v.length === 2, "A conversation has two participants"] }, productId: { type: Schema.Types.ObjectId, ref: "Product" }, lastMessageId: { type: Schema.Types.ObjectId, ref: "Message" }, lastMessageAt: Date, status: { type: String, enum: ["open", "archived", "blocked"], default: "open" } }, { timestamps: true });
schema.index({ participants: 1, lastMessageAt: -1 });
schema.index({ productId: 1, participants: 1, status: 1 });
export type ConversationDocument = InferSchemaType<typeof schema>;
export default getModel<ConversationDocument>("Conversation", schema);

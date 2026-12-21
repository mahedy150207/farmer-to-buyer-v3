import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ userId: { type: Schema.Types.ObjectId, ref: "User", required: true }, type: { type: String, required: true, trim: true, maxlength: 80 }, title: { type: String, required: true, trim: true, maxlength: 160 }, body: { type: String, required: true, trim: true, maxlength: 2000 }, link: { type: String, maxlength: 2048 }, readAt: Date, metadata: { type: Schema.Types.Mixed, default: {} } }, { timestamps: true });
schema.index({ userId: 1, readAt: 1, createdAt: -1 });
export type NotificationDocument = InferSchemaType<typeof schema>;
export default getModel<NotificationDocument>("Notification", schema);

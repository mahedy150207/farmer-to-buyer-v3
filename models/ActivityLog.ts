import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ actorId: { type: Schema.Types.ObjectId, ref: "User" }, action: { type: String, required: true, trim: true, maxlength: 120 }, entityType: { type: String, required: true, trim: true, maxlength: 100 }, entityId: Schema.Types.ObjectId, metadata: { type: Schema.Types.Mixed, default: {} }, ipAddress: { type: String, maxlength: 64 }, userAgent: { type: String, maxlength: 512 } }, { timestamps: { createdAt: true, updatedAt: false } });
schema.index({ actorId: 1, createdAt: -1 }); schema.index({ entityType: 1, entityId: 1, createdAt: -1 });
export type ActivityLogDocument = InferSchemaType<typeof schema>;
export default getModel<ActivityLogDocument>("ActivityLog", schema);

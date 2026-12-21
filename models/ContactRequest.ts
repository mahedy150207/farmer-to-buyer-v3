import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ name: { type: String, required: true, trim: true, maxlength: 120 }, email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 }, phone: { type: String, trim: true, maxlength: 32 }, subject: { type: String, required: true, trim: true, maxlength: 200 }, message: { type: String, required: true, trim: true, maxlength: 5000 }, status: { type: String, enum: ["new", "in_progress", "resolved", "spam"], default: "new" }, assignedTo: { type: Schema.Types.ObjectId, ref: "User" }, resolvedAt: Date }, { timestamps: true });
schema.index({ status: 1, createdAt: -1 }); schema.index({ email: 1, createdAt: -1 });
export type ContactRequestDocument = InferSchemaType<typeof schema>;
export default getModel<ContactRequestDocument>("ContactRequest", schema);

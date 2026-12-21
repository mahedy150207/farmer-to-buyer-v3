import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ name: { type: String, required: true, trim: true, maxlength: 100 }, slug: { type: String, required: true, lowercase: true, trim: true, maxlength: 120, unique: true }, description: { type: String, trim: true, maxlength: 500 }, isActive: { type: Boolean, default: true, index: true }, sortOrder: { type: Number, default: 0, min: 0 } }, { timestamps: true });
export type CategoryDocument = InferSchemaType<typeof schema>;
export default getModel<CategoryDocument>("Category", schema);

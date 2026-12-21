import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ key: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 100 }, name: { type: String, required: true, trim: true, maxlength: 160 }, subject: { type: String, required: true, trim: true, maxlength: 200 }, title: { type: String, required: true, trim: true, maxlength: 200 }, body: { type: String, required: true, trim: true, maxlength: 5000 }, buttonText: { type: String, trim: true, maxlength: 100 }, isActive: { type: Boolean, default: true } }, { timestamps: true });
export type EmailTemplateDocument = InferSchemaType<typeof schema>;
export default getModel<EmailTemplateDocument>("EmailTemplate", schema);

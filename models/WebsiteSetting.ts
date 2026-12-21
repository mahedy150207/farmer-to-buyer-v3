import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ key: { type: String, required: true, unique: true, trim: true, maxlength: 100 }, value: { type: Schema.Types.Mixed, required: true }, description: { type: String, trim: true, maxlength: 300 } }, { timestamps: true });
export type WebsiteSettingDocument = InferSchemaType<typeof schema>;
export default getModel<WebsiteSettingDocument>("WebsiteSetting", schema);

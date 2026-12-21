import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({
  key: { type: String, required: true, unique: true, default: "primary" },
  host: { type: String, required: true, trim: true, maxlength: 255 },
  port: { type: Number, required: true, min: 1, max: 65535, default: 587 },
  username: { type: String, required: true, trim: true, maxlength: 255 },
  encryptedPassword: { type: String, required: true, select: false },
  fromEmail: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  fromName: { type: String, required: true, trim: true, maxlength: 160 },
  secure: { type: Boolean, default: false },
  enabled: { type: Boolean, default: false, index: true },
}, { timestamps: true });
export type EmailConfigDocument = InferSchemaType<typeof schema>;
export default getModel<EmailConfigDocument>("EmailConfig", schema);

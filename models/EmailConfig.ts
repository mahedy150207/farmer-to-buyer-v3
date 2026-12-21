import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";
const schema = new Schema({ key: { type: String, required: true, unique: true, default: "primary" }, provider: { type: String, required: true, enum: ["smtp", "sendgrid", "ses", "other"] }, host: String, port: { type: Number, min: 1, max: 65535 }, secure: { type: Boolean, default: true }, username: String, encryptedPassword: { type: String, select: false }, fromName: { type: String, required: true, maxlength: 160 }, fromEmail: { type: String, required: true, lowercase: true, trim: true }, enabled: { type: Boolean, default: false } }, { timestamps: true });
export type EmailConfigDocument = InferSchemaType<typeof schema>;
export default getModel<EmailConfigDocument>("EmailConfig", schema);

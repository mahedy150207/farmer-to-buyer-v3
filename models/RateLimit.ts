import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";

const schema = new Schema({
  key: { type: String, required: true, unique: true, maxlength: 128 },
  count: { type: Number, required: true, min: 1 },
  windowStartedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
}, { versionKey: false });

export type RateLimitDocument = InferSchemaType<typeof schema>;
export default getModel<RateLimitDocument>("RateLimit", schema);

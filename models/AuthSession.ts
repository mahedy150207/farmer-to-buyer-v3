import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";

const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  refreshTokenHash: { type: String, required: true, select: false, unique: true },
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
  rotatedAt: Date,
  userAgent: { type: String, maxlength: 512 },
}, { timestamps: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
schema.index({ userId: 1, revokedAt: 1 });
export type AuthSessionDocument = InferSchemaType<typeof schema>;
export default getModel<AuthSessionDocument>("AuthSession", schema);

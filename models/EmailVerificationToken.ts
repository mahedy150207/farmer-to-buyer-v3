import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";

const schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, select: false, unique: true, minlength: 64, maxlength: 64 },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
schema.index({ userId: 1, usedAt: 1, createdAt: -1 });

export type EmailVerificationTokenDocument = InferSchemaType<typeof schema>;
export default getModel<EmailVerificationTokenDocument>("EmailVerificationToken", schema);

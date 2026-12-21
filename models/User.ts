import { Schema, type InferSchemaType } from "mongoose";
import { USER_ROLES } from "@/utils/auth";
import { getModel } from "@/models/shared";

const schema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  // Persist only a password hash; callers hash plaintext before model creation.
  passwordHash: { type: String, required: true, select: false, minlength: 20 },
  role: { type: String, enum: USER_ROLES, default: "buyer", required: true, index: true },
  phone: { type: String, trim: true, maxlength: 32 }, profileImage: { type: String, trim: true, maxlength: 2048 }, profileImagePublicId: { type: String, trim: true, maxlength: 512 }, profileImageAssetId: { type: Schema.Types.ObjectId, ref: "UploadAsset" },
  address: { type: String, trim: true, maxlength: 500 }, district: { type: String, trim: true, maxlength: 100 }, upazila: { type: String, trim: true, maxlength: 100 },
  location: { district: String, upazila: String, address: String },
  accountStatus: { type: String, enum: ["active", "suspended", "pending", "deactivated"], default: "active", index: true },
  isActive: { type: Boolean, default: true }, emailVerifiedAt: Date, isEmailVerified: { type: Boolean, default: false },
}, { timestamps: true, toJSON: { transform: (_doc, ret) => { delete ret.passwordHash; return ret; } } });
schema.index({ role: 1, accountStatus: 1, createdAt: -1 });
export type UserDocument = InferSchemaType<typeof schema>;
const User = getModel<UserDocument>("User", schema);
export default User;

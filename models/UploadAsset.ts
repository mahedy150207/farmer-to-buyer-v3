import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";

const schema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  folder: { type: String, enum: ["farmers", "products", "profiles", "categories"], required: true, index: true },
  publicId: { type: String, required: true, unique: true, trim: true, maxlength: 512 },
  secureUrl: { type: String, required: true, match: /^https:\/\//, maxlength: 2048 },
  optimizedUrl: { type: String, required: true, match: /^https:\/\//, maxlength: 2048 },
  format: { type: String, required: true, enum: ["jpg", "jpeg", "png", "webp", "avif"] },
  bytes: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
  width: { type: Number, required: true, min: 1 },
  height: { type: Number, required: true, min: 1 },
}, { timestamps: true });
schema.index({ ownerId: 1, folder: 1, createdAt: -1 });
export type UploadAssetDocument = InferSchemaType<typeof schema>;
export default getModel<UploadAssetDocument>("UploadAsset", schema);

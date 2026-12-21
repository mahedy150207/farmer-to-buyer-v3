import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";

const productImageSchema = new Schema({
  assetId: { type: Schema.Types.ObjectId, ref: "UploadAsset", required: true },
  publicId: { type: String, required: true, trim: true, maxlength: 512 },
  secureUrl: { type: String, required: true, match: /^https:\/\//, maxlength: 2048 },
  optimizedUrl: { type: String, required: true, match: /^https:\/\//, maxlength: 2048 },
}, { _id: false });

const schema = new Schema({
  farmerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, lowercase: true, trim: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, maxlength: 180 },
  category: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  // Legacy URL list retained; new writes should use imageAssets to preserve ownership and Cloudinary IDs.
  images: { type: [{ type: String, trim: true, maxlength: 2048 }], default: [], validate: [(v: string[]) => v.length <= 20, "At most 20 images are allowed"] },
  imageAssets: { type: [productImageSchema], default: [], validate: [(v: unknown[]) => v.length <= 20, "At most 20 images are allowed"] },
  quantity: { type: Number, required: true, min: 0.001 },
  availableQuantity: { type: Number, required: true, min: 0 },
  unit: { type: String, enum: ["kg", "মন", "বস্তা", "টন", "পিস"], required: true },
  price: { type: Number, required: true, min: 0 },
  district: { type: String, required: true, trim: true, maxlength: 100 },
  upazila: { type: String, required: true, trim: true, maxlength: 100 },
  harvestDate: Date,
  status: { type: String, enum: ["draft", "active", "sold_out", "inactive", "rejected"], default: "draft" },
}, { timestamps: true });

schema.index({ slug: 1 }, { unique: true });
schema.index({ status: 1, district: 1, category: 1, createdAt: -1 });
schema.index({ name: "text", description: "text", category: "text" });
schema.pre("validate", function () { if (this.availableQuantity > this.quantity) this.invalidate("availableQuantity", "Cannot exceed total quantity"); });
export type ProductDocument = InferSchemaType<typeof schema>;
export default getModel<ProductDocument>("Product", schema);

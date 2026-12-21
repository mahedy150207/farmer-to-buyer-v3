import { Schema, type InferSchemaType } from "mongoose";
import { getModel } from "@/models/shared";

const schema = new Schema({ buyerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true }, productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true } }, { timestamps: true });
schema.index({ buyerId: 1, productId: 1 }, { unique: true });
export type FavoriteProductDocument = InferSchemaType<typeof schema>;
export default getModel<FavoriteProductDocument>("FavoriteProduct", schema);

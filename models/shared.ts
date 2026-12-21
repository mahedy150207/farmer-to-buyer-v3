import { model, models, Schema, type Model } from "mongoose";

/** Reuse compiled models during HMR; never replace a live model registration. */
export function getModel<T extends object>(name: string, schema: Schema): Model<T> {
  return (models[name] as Model<T> | undefined) ?? model<T>(name, schema);
}


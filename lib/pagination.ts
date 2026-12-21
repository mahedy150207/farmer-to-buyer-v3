import type { FilterQuery, Model, ProjectionType, QueryOptions, SortOrder } from "mongoose";

export type PageOptions = { page?: number; limit?: number; sort?: Record<string, SortOrder> };
export type PageResult<T> = { items: T[]; page: number; limit: number; total: number; totalPages: number; hasNextPage: boolean; hasPreviousPage: boolean };

/** Bounded offset pagination for Mongoose models, with a matching total count. */
export async function paginate<T extends object>(
  model: Model<T>, filter: FilterQuery<T> = {}, options: PageOptions = {},
  projection?: ProjectionType<T>, queryOptions?: QueryOptions<T>,
): Promise<PageResult<T>> {
  const page = Number.isFinite(options.page) ? Math.max(1, Math.floor(options.page!)) : 1;
  const limit = Number.isFinite(options.limit) ? Math.min(100, Math.max(1, Math.floor(options.limit!))) : 20;
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    model.find(filter, projection, queryOptions).sort(options.sort ?? { createdAt: -1, _id: -1 }).skip(skip).limit(limit).exec(),
    model.countDocuments(filter).exec(),
  ]);
  const totalPages = Math.ceil(total / limit);
  return { items, page, limit, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 };
}

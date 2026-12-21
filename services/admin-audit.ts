import type { UserDocument } from "@/models/User";
import ActivityLog from "@/models/ActivityLog";

export async function recordAdminActivity(admin: UserDocument, action: string, entityType: string, entityId?: string, request?: Request, metadata: Record<string, unknown> = {}) {
  await ActivityLog.create({ actorId: admin._id, action: action.slice(0, 120), entityType: entityType.slice(0, 100), ...(entityId ? { entityId } : {}), metadata, ipAddress: request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 64) ?? "", userAgent: request?.headers.get("user-agent")?.slice(0, 512) ?? "" });
}

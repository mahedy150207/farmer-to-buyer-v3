export const USER_ROLES=["admin","farmer","buyer"] as const;
export type UserRole=(typeof USER_ROLES)[number];
export function isUserRole(v:unknown):v is UserRole{return typeof v==="string"&&USER_ROLES.includes(v as UserRole)}

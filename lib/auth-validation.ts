export type RegisterInput = { name: string; email: string; password: string };

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export async function readJson(request: Request): Promise<unknown | null> {
  try { return await request.json(); } catch { return null; }
}

export function parseRegistration(value: unknown): RegisterInput | null {
  const input = record(value);
  if (!input || typeof input.name !== "string" || typeof input.email !== "string" || typeof input.password !== "string") return null;
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  if (name.length < 2 || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return null;
  if (password.length < 12 || password.length > 72 || Buffer.byteLength(password, "utf8") > 72) return null;
  if ("confirmPassword" in input && (typeof input.confirmPassword !== "string" || input.confirmPassword !== password)) return null;
  return { name, email, password };
}

export function parseLogin(value: unknown): { email: string; password: string } | null {
  const input = record(value);
  if (!input || typeof input.email !== "string" || typeof input.password !== "string") return null;
  const email = input.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || input.password.length < 1 || input.password.length > 72 || Buffer.byteLength(input.password, "utf8") > 72) return null;
  return { email, password: input.password };
}

export function parseVerificationToken(value: unknown): string | null {
  const input = record(value);
  return typeof input?.token === "string" && /^[a-f0-9]{64}$/i.test(input.token) ? input.token : null;
}

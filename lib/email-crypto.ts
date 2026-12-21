import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function getKey(): Buffer {
  const raw = process.env.EMAIL_ENCRYPTION_KEY?.trim();
  if (!raw) throw new Error("EMAIL_ENCRYPTION_KEY is required to store SMTP credentials");
  let key: Buffer;
  if (/^[a-f\d]{64}$/i.test(raw)) key = Buffer.from(raw, "hex");
  else key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("EMAIL_ENCRYPTION_KEY must encode exactly 32 bytes as 64 hex characters or base64");
  return key;
}

export function encryptEmailSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return ["v1", iv.toString("hex"), cipher.getAuthTag().toString("hex"), ciphertext.toString("hex")].join(":");
}

export function decryptEmailSecret(encrypted: string): string {
  const [version, ivHex, tagHex, ciphertextHex, ...extra] = encrypted.split(":");
  if (version !== "v1" || !ivHex || !tagHex || !ciphertextHex || extra.length || !/^[a-f\d]{24}$/i.test(ivHex) || !/^[a-f\d]{32}$/i.test(tagHex) || !/^(?:[a-f\d]{2})*$/i.test(ciphertextHex)) throw new Error("Invalid encrypted email credential");
  const decipher = createDecipheriv("aes-256-gcm", getKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextHex, "hex")), decipher.final()]).toString("utf8");
}

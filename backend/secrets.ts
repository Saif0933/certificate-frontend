import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
function key() {
  const key = Buffer.from(process.env.MFA_KEY || "", "hex");
  if (key.length !== 32) throw Error("Set MFA_KEY to a 32-byte hex key");
  return key;
}
export function protect(value: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}
export function reveal(value: string) {
  const bytes = Buffer.from(value, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([
    cipher.update(bytes.subarray(28)),
    cipher.final(),
  ]).toString("utf8");
}

import { createHmac, timingSafeEqual } from "node:crypto";

const RAW = /^once_[a-f0-9]{32}$/;
export function identitySecret(): string {
  const secret = process.env.ONCE_IDENTITY_HMAC_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV !== "production") return "project-once-default-dev-pepper";
  throw new Error("Identity secret missing or too short");
}
function signature(raw: string): string {
  return createHmac("sha256", identitySecret()).update("once-cookie:v1:" + raw).digest("hex");
}
export function signIdentity(raw: string): string {
  if (!RAW.test(raw)) throw new Error("Invalid identity format");
  return "v1." + raw + "." + signature(raw);
}
export function verifyIdentity(value: string): string | null {
  const parts = value.split(".");
  if (parts.length !== 3 || parts[0] !== "v1" || !RAW.test(parts[1]) || !/^[a-f0-9]{64}$/.test(parts[2])) return null;
  return timingSafeEqual(Buffer.from(parts[2], "hex"), Buffer.from(signature(parts[1]), "hex")) ? parts[1] : null;
}
export function legacyIdentity(value: string, now = Date.now()): string | null {
  const cutoff = Date.parse(process.env.ONCE_LEGACY_COOKIE_UNTIL || "");
  return RAW.test(value) && Number.isFinite(cutoff) && now < cutoff ? value : null;
}
export function identityMask(raw: string): string {
  return "once_" + raw.slice(5, 9) + "..." + raw.slice(-4);
}

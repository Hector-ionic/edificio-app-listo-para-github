import { createHmac, timingSafeEqual } from "node:crypto";
export function internalToken() {
  if (process.env.AUTOMATION_TOKEN) return process.env.AUTOMATION_TOKEN;
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  return secret
    ? createHmac("sha256", secret)
        .update("edificio-automation-v1")
        .digest("hex")
    : null;
}
export function validInternalToken(header: string | null) {
  const expected = internalToken();
  const provided = header?.replace(/^Bearer /, "");
  return (
    !!expected &&
    !!provided &&
    Buffer.byteLength(expected) === Buffer.byteLength(provided) &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(provided))
  );
}
export function validCronToken(header: string | null) {
  const expected = process.env.CRON_SECRET;
  const provided = header?.startsWith("Bearer ") ? header.slice(7) : null;
  return (
    !!expected &&
    !!provided &&
    Buffer.byteLength(expected) === Buffer.byteLength(provided) &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(provided))
  );
}
export function validBankSignature(
  body: string,
  signature: string | null,
  timestamp: string | null,
) {
  const secret = process.env.BANK_WEBHOOK_SECRET;
  if (!secret || !signature || !timestamp || !/^\d{10,13}$/.test(timestamp))
    return false;
  const instant = Number(timestamp) * (timestamp.length === 10 ? 1000 : 1);
  if (Math.abs(Date.now() - instant) > 300000) return false;
  const expected = createHmac("sha256", secret)
    .update(timestamp + "." + body)
    .digest("hex");
  return (
    /^[a-f0-9]{64}$/.test(signature) &&
    timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  );
}

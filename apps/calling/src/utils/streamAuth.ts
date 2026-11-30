import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

function getStreamSecret(): string {
  return process.env.CALLING_SERVICE_SECRET?.trim() || env.plivoAuthToken;
}

export function signStreamToken(callId: string): string {
  return createHmac("sha256", getStreamSecret())
    .update(callId)
    .digest("hex");
}

export function verifyStreamToken(callId: string, token: string): boolean {
  if (!callId || !token) return false;
  const expected = signStreamToken(callId);
  const expectedBytes = Buffer.from(expected, "utf8");
  const providedBytes = Buffer.from(token, "utf8");
  if (expectedBytes.length !== providedBytes.length) return false;
  return timingSafeEqual(expectedBytes, providedBytes);
}

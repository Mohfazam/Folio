import type { Request, Response, NextFunction } from "express";
import plivo from "plivo";
import { env } from "../config/env.js";

/**
 * Validates Plivo V3 webhook signatures on incoming POST callbacks.
 * Uses env.publicUrl as the base URL so reverse-proxy termination (Railway)
 * matches the exact URL Plivo signed.
 */
export function requirePlivoWebhookAuth(req: Request, res: Response, next: NextFunction) {
  if (!env.publicUrl) {
    // Allow local dev when PUBLIC_URL is unset, but reject unauthenticated calls in production
    if (process.env.NODE_ENV === "production") {
      console.warn(`[messenger/plivo-auth] ❌ PUBLIC_URL not set in production; rejecting webhook ${req.method} ${req.originalUrl}`);
      return res.status(503).json({ ok: false, error: "PUBLIC_URL not configured for Plivo signature verification" });
    }
    return next();
  }

  const signature = req.get("x-plivo-signature-v3");
  const nonce = req.get("x-plivo-signature-v3-nonce");

  if (!signature || !nonce) {
    console.warn(`[messenger/plivo-auth] ❌ Missing Plivo V3 signature headers on ${req.method} ${req.originalUrl}`);
    return res.status(401).json({ ok: false, error: "Missing Plivo signature headers" });
  }

  const fullUrl = new URL(req.originalUrl, env.publicUrl).toString();
  const params = req.body && typeof req.body === "object" ? req.body : {};

  try {
    const valid = (plivo as any).validateV3Signature(
      req.method.toUpperCase(),
      fullUrl,
      nonce,
      env.plivoAuthToken,
      signature,
      params
    );

    if (!valid) {
      console.warn(`[messenger/plivo-auth] ❌ Invalid Plivo V3 signature on ${req.method} ${req.originalUrl}`);
      return res.status(403).json({ ok: false, error: "Invalid Plivo signature" });
    }

    return next();
  } catch (err: unknown) {
    console.error(`[messenger/plivo-auth] Signature validation error:`, err instanceof Error ? err.message : err);
    return res.status(403).json({ ok: false, error: "Signature validation failed" });
  }
}

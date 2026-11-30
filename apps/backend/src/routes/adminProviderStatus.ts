import type { Request, Response } from "express";
import { env } from "../config/env.js";

/**
 * GET /api/admin/provider-status
 * Founder / internal-admin endpoint that proxies to the calling service's
 * /health/providers probe to surface Plivo, Sarvam, and Gemini health,
 * remaining credits/balances, trial status, and model availability.
 */
export async function getAdminProviderStatusRoute(req: Request, res: Response) {
  const callingUrl = env.callingServiceUrl.replace(/\/+$/, "");
  const callingSecret = process.env.CALLING_SERVICE_SECRET?.trim();

  if (!callingSecret) {
    return res.status(503).json({
      ok: false,
      error: "CALLING_SERVICE_SECRET is not configured on backend",
    });
  }

  const refresh = req.query.refresh === "1" || req.query.refresh === "true";
  const targetUrl = `${callingUrl}/health/providers${refresh ? "?refresh=1" : ""}`;

  try {
    const response = await fetch(targetUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${callingSecret}`,
      },
      signal: AbortSignal.timeout(12_000),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      return res.status(response.status || 502).json({
        ok: false,
        error: data?.error || `Calling service returned HTTP ${response.status}`,
      });
    }

    return res.json(data);
  } catch (err: any) {
    console.error("[admin/provider-status] Failed to reach calling service:", err?.message ?? err);
    return res.status(502).json({
      ok: false,
      error: err?.message ?? "Failed to reach calling service",
    });
  }
}

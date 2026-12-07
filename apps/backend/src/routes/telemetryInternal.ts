import { Router, type Request, type Response, type Router as RouterType } from "express";
import { requireWorkerSecret } from "../middleware/auth.js";
import { getBackendRuntimeSnapshot, reportServiceError } from "../monitoring/runtimeMetrics.js";

export const telemetryInternalRouter: RouterType = Router();

telemetryInternalRouter.use(requireWorkerSecret);

/**
 * POST /api/internal/telemetry/error
 * Receives structured fault reports from Calling, Messenger, and Worker services.
 */
telemetryInternalRouter.post("/error", async (req: Request, res: Response) => {
  const { service, severity, category, fingerprint, message, details } = req.body ?? {};
  if (!service || !fingerprint || !message) {
    return res.status(400).json({ ok: false, error: "service, fingerprint, and message are required" });
  }

  await reportServiceError({
    service: String(service),
    severity: severity === "critical" || severity === "warning" ? severity : "error",
    category:
      category === "provider" ||
      category === "webhook" ||
      category === "database" ||
      category === "queue"
        ? category
        : "runtime",
    fingerprint: String(fingerprint).slice(0, 180),
    message: String(message).slice(0, 1000),
    details: details && typeof details === "object" ? details : {},
  });

  return res.status(202).json({ ok: true });
});

/**
 * GET /api/internal/telemetry/metrics
 * Returns Backend runtime metrics snapshot.
 */
telemetryInternalRouter.get("/metrics", (_req: Request, res: Response) => {
  return res.json({ ok: true, ...getBackendRuntimeSnapshot() });
});

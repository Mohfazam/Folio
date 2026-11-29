import type { Express } from "express";
import { dialRoute, activeCallsRoute } from "./dial.js";
import { plivoVoiceRoute } from "./plivo-voice.js";
import { plivoHangupRoute } from "./plivo-hangup.js";
import { plivoRecordingRoute } from "./plivo-recording.js";
import { metricsRoute } from "./metrics.js";
import { activeCallRegistry } from "../session/ActiveCallRegistry.js";
import { requireCallingServiceAuth } from "../middleware/serviceAuth.js";
import { requirePlivoWebhookAuth } from "../middleware/plivoAuth.js";
import { previewAudioRouter } from "./preview-audio.js";
import { getProviderHealthReport } from "../monitoring/providerHealth.js";

export function registerRoutes(app: Express) {
  // Public audio preview endpoint for wideband web playback
  app.use(previewAudioRouter);

  // Voice call webhook (Plivo calls this when recipient answers)
  app.post("/plivo-voice", requirePlivoWebhookAuth, plivoVoiceRoute);

  // Hangup webhook (Plivo calls this when call ends or fails)
  app.post("/plivo-hangup", requirePlivoWebhookAuth, plivoHangupRoute);

  // Recording webhook (Plivo calls this when recording is processed)
  app.post("/plivo-recording", requirePlivoWebhookAuth, plivoRecordingRoute);

  // Dial routes (initiate outbound calls)
  app.post("/dial", requireCallingServiceAuth, dialRoute);

  // Active call monitoring & diagnostics
  app.get("/active-calls", requireCallingServiceAuth, activeCallsRoute);

  // Comprehensive metrics & monitoring
  app.get("/metrics", requireCallingServiceAuth, metricsRoute);

  // Provider health, balance & model availability probe (admin-only via backend)
  app.get("/health/providers", requireCallingServiceAuth, async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === "1" || req.query.refresh === "true";
      const report = await getProviderHealthReport(forceRefresh);
      res.json({ ok: true, ...report });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message ?? "Provider health probe failed" });
    }
  });

  // Health check endpoint
  app.get("/health", (_req, res) => {
    const active = activeCallRegistry.getAllActive();
    res.json({
      status: "healthy",
      uptime: process.uptime(),
      activeCalls: active.length,
      timestamp: new Date().toISOString(),
    });
  });
}

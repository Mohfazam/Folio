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

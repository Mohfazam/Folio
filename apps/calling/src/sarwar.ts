import { createServer } from "node:http";
import express from "express";
import cors from "cors";
import { registerRoutes } from "./routes/index.js";
import { attachMediaStream } from "./routes/media-stream.js";
import { activeCallRegistry } from "./session/ActiveCallRegistry.js";
import { dispatchEndedRecord, finalizeCall } from "./delivery/finalizeCall.js";
import { reportCallingError } from "./monitoring/errorReporter.js";
import { metricsCollector } from "./monitoring/metricsCollector.js";

export function startServer() {
  activeCallRegistry.setAutoEndedHandler((record) => {
    void dispatchEndedRecord(record, {
      hangupCause: "Stale call expired",
    }).catch((err) => {
      console.error(`[server] Stale call delivery error:`, err?.message ?? err);
    });
  });

  const app = express();

  // Trust first proxy hop (Railway, Fly.io, Cloudflare)
  app.set("trust proxy", 1);

  // Middleware for cross-origin requests and webhook body parsing
  app.use(cors());
  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());
  app.use((req, res, next) => {
    const startedAt = performance.now();
    res.on("finish", () => {
      metricsCollector.recordHttpRequest(res.statusCode, performance.now() - startedAt);
      if (res.statusCode < 500) return;
      void reportCallingError({
        category: "runtime",
        fingerprint: `http-5xx:${req.method}:${req.route?.path || req.path}`,
        message: `HTTP ${res.statusCode} on ${req.method} ${req.originalUrl}`,
        details: { statusCode: res.statusCode, method: req.method, path: req.path },
      });
    });
    next();
  });

  registerRoutes(app);

  const server = createServer(app);
  attachMediaStream(server);

  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`[server] 🚀 Calling service running on port ${PORT}`);
  });

  // ── Graceful shutdown ──────────────────────────────────────────────
  // On SIGTERM (Railway/Fly.io deploy), cleanly finalize active calls
  // so transcripts/webhooks are delivered before the process exits.
  let shuttingDown = false;
  const gracefulShutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;

    console.log(`[server] 🛑 ${signal} received — initiating graceful shutdown...`);

    const activeCalls = activeCallRegistry.getAllActive();
    if (activeCalls.length > 0) {
      console.log(`[server] ⚠️ ${activeCalls.length} active call(s) in progress — finalizing and delivering results...`);
      const deliveries = Promise.allSettled(
        activeCalls.map((call) =>
          finalizeCall(call.requestId, "interrupted", `Server shutdown (${signal})`, {
            hangupCause: `Server shutdown (${signal})`,
          })
        )
      );

      // Wait up to 3 seconds for webhook deliveries to complete
      await Promise.race([
        deliveries,
        new Promise((r) => setTimeout(r, 3000)),
      ]);
    }

    server.close(() => {
      console.log(`[server] 👋 HTTP server closed. Goodbye.`);
      process.exit(0);
    });

    // Force exit after 8 seconds if server.close() hangs (WebSocket clients holding connections)
    setTimeout(() => {
      console.warn(`[server] ⚠️ Forced exit after 8s timeout`);
      process.exit(1);
    }, 8000).unref();
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));

  return server;
}
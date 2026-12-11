import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { messengerRouter } from "./routes/messengerRoutes.js";
import { whatsappRouter } from "./routes/whatsappRoutes.js";
import { getMessengerMetricsSnapshot, messengerMetricsMiddleware } from "./monitoring/runtimeMetrics.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(messengerMetricsMiddleware);

// Health probes
app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "messenger", status: "healthy" });
});
app.get("/health/live", (_req, res) => {
  res.json({ ok: true });
});
app.get("/health/ready", (_req, res) => {
  res.json({ ok: true });
});
app.get("/metrics", (req, res) => {
  const secret = req.headers["x-internal-secret"];
  if (!secret || secret !== env.internalSecret) {
    return res.status(401).json({ ok: false, error: "Unauthorized" });
  }
  return res.json({ ok: true, ...getMessengerMetricsSnapshot() });
});

// Messenger API & Webhook routes
app.use("/api/messenger/whatsapp", whatsappRouter);
app.use("/api/messenger", messengerRouter);

const server = app.listen(env.port, "0.0.0.0", () => {
  console.log(`[messenger] 🚀 Messenger service listening on port ${env.port}`);
  console.log(
    `[messenger] 📱 WhatsApp=${env.whatsappEnabled ? "enabled" : "disabled"} | SMS=${env.smsEnabled ? "enabled" : "paused"}`
  );
});

// Graceful shutdown
const shutdown = (signal: string) => {
  console.log(`[messenger] Received ${signal}. Shutting down...`);
  server.close(() => {
    console.log("[messenger] Server closed cleanly.");
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

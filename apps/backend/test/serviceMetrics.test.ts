import assert from "node:assert/strict";
import { test } from "node:test";
import { parseServiceMetrics } from "../src/monitoring/serviceMetrics.js";

test("parses Calling's nested metrics without inventing zero values", () => {
  const metrics = parseServiceMetrics("calling", {
    service: { uptimeSeconds: 86400, status: "healthy" },
    system: {
      memory: { heapUsedMb: 128, rssMb: 256 },
    },
    calls: { active: { totalActive: 3 } },
    requests: { total: 145, last5m: 12, error5xx: 2 },
  });

  assert.equal(metrics.status, "ok");
  assert.equal(metrics.uptimeSeconds, 86400);
  assert.equal(metrics.heapUsedMb, 128);
  assert.equal(metrics.rssMb, 256);
  assert.equal(metrics.activeWork, 3);
  assert.equal(metrics.requestsLast5m, 12);
  assert.equal(metrics.error5xx, 2);
});

test("treats missing telemetry fields as degraded instead of healthy zeros", () => {
  const metrics = parseServiceMetrics("calling", { service: { status: "healthy" } });

  assert.equal(metrics.status, "degraded");
  assert.equal(metrics.activeWork, null);
  assert.equal(metrics.requestsLast5m, null);
  assert.equal(metrics.error, "Metrics response is missing expected runtime fields");
});

test("maps persisted Worker errors to a degraded service state", () => {
  const metrics = parseServiceMetrics("worker", {
    uptimeSeconds: 7200,
    totalCycles: 20,
    requests: { total: 20, last5m: 3, error5xx: 0 },
    recordings: { lastError: "Plivo API returned 503" },
    queue: { lastError: null },
    system: { memoryUsageMb: 42 },
  });

  assert.equal(metrics.status, "degraded");
  assert.equal(metrics.activeWork, 20);
  assert.equal(metrics.heapUsedMb, 42);
  assert.equal(metrics.error, "Plivo API returned 503");
});

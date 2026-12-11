import assert from "node:assert/strict";
import { test } from "node:test";
import { MetricsCollector } from "../metricsCollector.js";

test("tracks real HTTP request and 5xx metrics", () => {
  const metrics = new MetricsCollector();
  metrics.recordHttpRequest(200, 12);
  metrics.recordHttpRequest(503, 28);

  assert.deepEqual(metrics.getSnapshot().requests, {
    total: 2,
    last5m: 2,
    error5xx: 1,
    avgLatencyMs: 20,
  });
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { BACKEND_UPTIME_WINDOW_MS, summarizeBackendAvailability } from "../src/monitoring/uptime.js";

test("summarizes observed backend uptime and leaves probe gaps uncovered", () => {
  const now = new Date("2026-12-11T00:11:00.000Z");
  const firstSample = now.getTime() - 11 * 60_000;
  const summary = summarizeBackendAvailability(
    [
      { checkedAt: new Date(firstSample), healthy: true },
      { checkedAt: new Date(firstSample + 60_000), healthy: true },
      { checkedAt: new Date(firstSample + 120_000), healthy: false },
      { checkedAt: new Date(firstSample + 10 * 60_000), healthy: false },
    ],
    now,
  );

  assert.equal(summary.uptimePercent, 40);
  assert.equal(summary.coveragePercent, Number(((5 * 60_000 / BACKEND_UPTIME_WINDOW_MS) * 100).toFixed(2)));
  assert.equal(summary.lastCheckedAt, new Date(firstSample + 10 * 60_000).toISOString());
});

test("does not claim availability before the monitor has produced samples", () => {
  const summary = summarizeBackendAvailability([], new Date("2026-12-11T00:00:00.000Z"));

  assert.equal(summary.uptimePercent, null);
  assert.equal(summary.coveragePercent, 0);
  assert.equal(summary.lastCheckedAt, null);
});

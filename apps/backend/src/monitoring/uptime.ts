export const BACKEND_UPTIME_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
export const BACKEND_UPTIME_MAX_SAMPLE_GAP_MS = 2 * 60 * 1000;

export type UptimeSample = {
  checkedAt: Date;
  healthy: boolean;
};

export type BackendAvailabilitySummary = {
  uptimePercent: number | null;
  coveragePercent: number;
  lastCheckedAt: string | null;
};

export function summarizeBackendAvailability(
  samples: UptimeSample[],
  now: Date,
): BackendAvailabilitySummary {
  const nowMs = now.getTime();
  const windowStartMs = nowMs - BACKEND_UPTIME_WINDOW_MS;
  const orderedSamples = [...samples]
    .filter((sample) => sample.checkedAt.getTime() <= nowMs)
    .sort((left, right) => left.checkedAt.getTime() - right.checkedAt.getTime());

  let upMs = 0;
  let downMs = 0;

  for (let index = 0; index < orderedSamples.length; index++) {
    const sample = orderedSamples[index]!;
    const sampleAt = sample.checkedAt.getTime();
    const nextSampleAt = orderedSamples[index + 1]?.checkedAt.getTime() ?? nowMs;
    const intervalStart = Math.max(sampleAt, windowStartMs);
    const intervalEnd = Math.min(
      nextSampleAt,
      sampleAt + BACKEND_UPTIME_MAX_SAMPLE_GAP_MS,
      nowMs,
    );
    const observedMs = Math.max(0, intervalEnd - intervalStart);

    if (sample.healthy) upMs += observedMs;
    else downMs += observedMs;
  }

  const observedMs = upMs + downMs;
  const lastCheckedAt = orderedSamples.at(-1)?.checkedAt.toISOString() ?? null;

  return {
    uptimePercent: observedMs > 0 ? Number(((upMs / observedMs) * 100).toFixed(2)) : null,
    coveragePercent: Number(((observedMs / BACKEND_UPTIME_WINDOW_MS) * 100).toFixed(2)),
    lastCheckedAt,
  };
}

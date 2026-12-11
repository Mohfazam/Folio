export type ProbedService = "calling" | "messenger" | "worker";
export type ProbedHealth = "ok" | "degraded" | "down";

export type ParsedServiceMetrics = {
  status: ProbedHealth;
  uptimeSeconds: number | null;
  cpuPercent: number | null;
  heapUsedMb: number | null;
  rssMb: number | null;
  requestsTotal: number | null;
  requestsLast5m: number | null;
  error5xx: number | null;
  activeWork: number | null;
  error: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function parseServiceMetrics(service: ProbedService, input: unknown): ParsedServiceMetrics {
  const data = asRecord(input);
  if (!data) {
    return {
      status: "degraded",
      uptimeSeconds: null,
      cpuPercent: null,
      heapUsedMb: null,
      rssMb: null,
      requestsTotal: null,
      requestsLast5m: null,
      error5xx: null,
      activeWork: null,
      error: "Metrics endpoint returned invalid JSON",
    };
  }

  const serviceInfo = asRecord(data.service);
  const system = asRecord(data.system);
  const resources = asRecord(data.resources);
  const memory = asRecord(data.memory) ?? asRecord(system?.memory);
  const requests = asRecord(data.requests);
  const activeCalls = asRecord(asRecord(data.calls)?.active);
  const recordings = asRecord(data.recordings);
  const queue = asRecord(data.queue);
  const workerErrors = [recordings?.lastError, queue?.lastError]
    .filter((message): message is string => typeof message === "string" && message.length > 0);

  const uptimeValue =
    asNumber(serviceInfo?.uptimeSeconds) ??
    asNumber(data.uptimeSeconds) ??
    asNumber(data.uptime);
  const metricsShapeIsValid = service === "calling"
    ? Boolean(
        serviceInfo &&
        system &&
        asNumber(activeCalls?.totalActive) !== null &&
        uptimeValue !== null,
      )
    : service === "messenger"
      ? Boolean(
          requests &&
          resources &&
          asNumber(requests.last5m) !== null &&
          uptimeValue !== null,
        )
      : Boolean(
          recordings &&
          queue &&
          requests &&
          asNumber(data.totalCycles) !== null &&
          asNumber(requests.last5m) !== null &&
          uptimeValue !== null,
        );

  const rawStatus = serviceInfo?.status ?? data.status;
  const explicitStatus = typeof rawStatus === "string" ? rawStatus : null;
  const hasUnknownStatus =
    explicitStatus !== null &&
    !["healthy", "ok", "high_load", "down", "unhealthy"].includes(explicitStatus);
  const status: ProbedHealth = !metricsShapeIsValid || hasUnknownStatus
    ? "degraded"
    : explicitStatus === "down" || explicitStatus === "unhealthy"
      ? "down"
      : explicitStatus === "high_load" || workerErrors.length > 0
        ? "degraded"
        : "ok";

  const heapUsedBytes = asNumber(memory?.heapUsed);
  const heapUsedMb =
    asNumber(resources?.heapUsedMb) ??
    asNumber(memory?.heapUsedMb) ??
    (heapUsedBytes !== null ? Math.round(heapUsedBytes / 1024 / 1024) : null) ??
    asNumber(system?.memoryUsageMb);
  const rssBytes = asNumber(memory?.rss);
  const rssMb =
    asNumber(resources?.rssMb) ??
    asNumber(memory?.rssMb) ??
    (rssBytes !== null ? Math.round(rssBytes / 1024 / 1024) : null);

  return {
    status,
    uptimeSeconds: uptimeValue !== null ? Math.floor(uptimeValue) : null,
    cpuPercent: asNumber(resources?.cpuPercent),
    heapUsedMb,
    rssMb,
    requestsTotal: asNumber(requests?.total),
    requestsLast5m: asNumber(requests?.last5m),
    error5xx: asNumber(requests?.error5xx),
    activeWork:
      service === "calling"
        ? asNumber(activeCalls?.totalActive)
        : service === "worker"
          ? asNumber(data.totalCycles)
          : asNumber(requests?.last5m),
    error: !metricsShapeIsValid
      ? "Metrics response is missing expected runtime fields"
      : workerErrors.length > 0
        ? workerErrors.join("; ")
        : explicitStatus === "high_load"
          ? "Service is reporting high load"
          : explicitStatus === "down" || explicitStatus === "unhealthy"
            ? `Service reported ${explicitStatus}`
          : hasUnknownStatus
            ? `Unknown service status: ${explicitStatus}`
            : null,
  };
}

export const adminQueryKeys = {
  all: ["admin"] as const,
  overview: () => [...adminQueryKeys.all, "overview"] as const,
  tickets: (params?: { status?: string; search?: string }) =>
    [...adminQueryKeys.all, "tickets", params ?? {}] as const,
  health: () => [...adminQueryKeys.all, "health"] as const,
  organizations: (params?: { search?: string; offset?: number }) =>
    [...adminQueryKeys.all, "organizations", params ?? {}] as const,
  users: (params?: { search?: string; offset?: number }) =>
    [...adminQueryKeys.all, "users", params ?? {}] as const,
  auditLogs: (params?: { search?: string; offset?: number }) =>
    [...adminQueryKeys.all, "audit-logs", params ?? {}] as const,
};

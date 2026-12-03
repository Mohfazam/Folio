export const adminQueryKeys = {
  all: ["admin"] as const,
  tickets: (params?: { status?: string; search?: string }) =>
    [...adminQueryKeys.all, "tickets", params ?? {}] as const,
  health: () => [...adminQueryKeys.all, "health"] as const,
};

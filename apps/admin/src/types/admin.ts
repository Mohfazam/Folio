export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

export type SupportTicketItem = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  contactPhone: string | null;
  status: TicketStatus | string;
  createdAt: string;
  updatedAt: string;
};

export type TicketsApiResponse = {
  ok: boolean;
  tickets?: SupportTicketItem[];
  total?: number;
  openCount?: number;
  error?: string;
};

export type ServiceHealthLevel = "ok" | "degraded" | "down";

export type DependencyCheck = {
  id: string;
  name: string;
  category: "core" | "provider";
  status: ServiceHealthLevel;
  latencyMs: number | null;
  checkedAt: string;
  summary: string;
  details?: Record<string, string | number | boolean | null>;
  error: string | null;
};

export type SystemHealthResponse = {
  ok: boolean;
  overallStatus: ServiceHealthLevel;
  checkedAt: string;
  backendConfigured: boolean;
  backendReachable: boolean;
  dependencies: DependencyCheck[];
  error?: string;
};

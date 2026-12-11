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

export type AdminOverviewResponse = {
  ok: boolean;
  checkedAt: string;
  organizations: {
    total: number;
    active: number;
    trialing: number;
    paused: number;
    suspended: number;
  };
  users: { total: number; unassigned: number };
  support: { total: number; open: number; inProgress: number };
  credits: {
    allowance: number;
    used: number;
    reserved: number;
    remaining: number;
  };
  callsLast30Days: { total: number; creditsCharged: number };
  messagesLast30Days?: {
    total: number;
    delivered: number;
    failed: number;
    creditsCharged: number;
  };
  recentActivity: AdminAuditLogItem[];
  error?: string;
};

export type AdminOrganization = {
  id: string;
  name: string;
  status: string;
  planTier: string;
  monthlyCreditsAllowance: number;
  creditsUsedThisCycle: number;
  creditsReservedThisCycle: number;
  creditsRemaining: number;
  memberCount: number;
  createdAt: string;
};

export type AdminUser = {
  id: string;
  displayName: string | null;
  email: string | null;
  role: string;
  clientId: string | null;
  organizationName: string | null;
  lastLoginAt: string | null;
  createdAt: string;
};

export type AdminAuditLogItem = {
  id: string;
  action: string;
  actorName: string | null;
  actorEmail: string | null;
  organizationName: string | null;
  createdAt: string;
};

type AdminListPage = {
  ok: boolean;
  total: number;
  limit: number;
  offset: number;
  error?: string;
};

export type AdminOrganizationsResponse = AdminListPage & {
  organizations: AdminOrganization[];
};

export type AdminUsersResponse = AdminListPage & {
  users: AdminUser[];
};

export type AdminAuditLogsResponse = AdminListPage & {
  auditLogs: AdminAuditLogItem[];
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

export type ServiceRuntimeCard = {
  service: "backend" | "calling" | "messenger" | "worker";
  label: string;
  status: ServiceHealthLevel;
  uptimeSeconds: number | null;
  cpuPercent: number | null;
  heapUsedMb: number | null;
  rssMb: number | null;
  requestsTotal: number | null;
  requestsLast5m: number | null;
  error5xx: number | null;
  activeWork: number | null;
  activeWorkLabel: string;
  latencyMs: number | null;
  error: string | null;
  availability30d?: {
    uptimePercent: number | null;
    coveragePercent: number;
    lastCheckedAt: string | null;
  };
};

export type PendingWorkSummary = {
  queuedCalls: number;
  callsInProgress: number;
  failedQueueCalls: number;
  queuedSms: number;
  failedSms24h: number;
  openSupportTickets: number;
};

export type ServiceErrorItem = {
  id: string;
  service: string;
  severity: "warning" | "error" | "critical" | string;
  category: string;
  fingerprint: string;
  message: string;
  details: Record<string, unknown> | null;
  occurrenceCount: number;
  resolved: boolean;
  resolvedAt: string | null;
  resolvedBy: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
};

export type AdminTelemetryResponse = {
  ok: boolean;
  checkedAt: string;
  services: ServiceRuntimeCard[];
  pending: PendingWorkSummary;
  errors: ServiceErrorItem[];
  error?: string;
};

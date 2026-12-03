import { FounderGuard } from "@/components/founder-guard";
import { AuditLogsView } from "@/components/audit-logs-view";

export const dynamic = "force-dynamic";

export default function AuditPage() {
  return (
    <FounderGuard sectionTitle="Audit Logs" redirectPath="/audit">
      <AuditLogsView />
    </FounderGuard>
  );
}

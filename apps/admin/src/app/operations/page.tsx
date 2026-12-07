import { FounderGuard } from "@/components/founder-guard";
import { OperationsMonitorView } from "@/components/operations-monitor-view";

export const dynamic = "force-dynamic";

export default function OperationsMonitorPage() {
  return (
    <FounderGuard sectionTitle="Live Monitor & Faults" redirectPath="/operations">
      <OperationsMonitorView />
    </FounderGuard>
  );
}

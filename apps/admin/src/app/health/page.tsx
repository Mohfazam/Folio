import { FounderGuard } from "@/components/founder-guard";
import { SystemHealthView } from "@/components/system-health-view";

export const dynamic = "force-dynamic";

export default function SystemHealthPage() {
  return (
    <FounderGuard sectionTitle="System Health" redirectPath="/health">
      <SystemHealthView />
    </FounderGuard>
  );
}

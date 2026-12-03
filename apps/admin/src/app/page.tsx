import { FounderGuard } from "@/components/founder-guard";
import { OverviewDashboard } from "@/components/overview-dashboard";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return (
    <FounderGuard sectionTitle="Dashboard" redirectPath="/">
      <OverviewDashboard />
    </FounderGuard>
  );
}

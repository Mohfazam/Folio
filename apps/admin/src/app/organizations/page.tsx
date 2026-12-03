import { FounderGuard } from "@/components/founder-guard";
import { OrganizationsView } from "@/components/organizations-view";

export const dynamic = "force-dynamic";

export default function OrganizationsPage() {
  return (
    <FounderGuard sectionTitle="Organizations" redirectPath="/organizations">
      <OrganizationsView />
    </FounderGuard>
  );
}

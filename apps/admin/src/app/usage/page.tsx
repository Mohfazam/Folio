import { FounderGuard } from "@/components/founder-guard";
import { UsageCreditsView } from "@/components/usage-credits-view";

export const dynamic = "force-dynamic";

export default function UsagePage() {
  return (
    <FounderGuard sectionTitle="Usage & Credits" redirectPath="/usage">
      <UsageCreditsView />
    </FounderGuard>
  );
}

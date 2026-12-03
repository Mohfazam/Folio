import { FounderGuard } from "@/components/founder-guard";
import { TicketsWorkspace } from "@/components/tickets-workspace";

export const dynamic = "force-dynamic";

export default function TicketsPage() {
  return (
    <FounderGuard sectionTitle="Tickets" redirectPath="/">
      <TicketsWorkspace />
    </FounderGuard>
  );
}

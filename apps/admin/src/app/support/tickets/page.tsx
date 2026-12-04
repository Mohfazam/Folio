import { FounderGuard } from "@/components/founder-guard";
import { TicketsWorkspace } from "@/components/tickets-workspace";

export const dynamic = "force-dynamic";

export default function SupportTicketsPage() {
  return (
    <FounderGuard sectionTitle="Support Tickets" redirectPath="/support/tickets">
      <TicketsWorkspace />
    </FounderGuard>
  );
}

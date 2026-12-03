import { FounderGuard } from "@/components/founder-guard";
import { UsersView } from "@/components/users-view";

export const dynamic = "force-dynamic";

export default function UsersPage() {
  return (
    <FounderGuard sectionTitle="Users" redirectPath="/users">
      <UsersView />
    </FounderGuard>
  );
}

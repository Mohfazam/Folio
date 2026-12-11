import { MessagesDashboard } from "@/components/dashboard/messages-dashboard";

import { notFound } from "next/navigation";
import { smsEnabled } from "@/lib/features";

export default function MessagesPage() {
  if (!smsEnabled) notFound();
  return <MessagesDashboard />;
}

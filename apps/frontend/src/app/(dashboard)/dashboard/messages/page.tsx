import { MessagesDashboard } from "@/components/dashboard/messages-dashboard";

import { notFound } from "next/navigation";
import { smsEnabled } from "@/lib/features";

import { whatsappPreviewEnabled } from "@/lib/config/messaging";
import { MessagingShell } from "@/components/dashboard/messaging/messaging-shell";

export default function MessagesPage() {
  if (whatsappPreviewEnabled) return <MessagingShell />;
  if (!smsEnabled) notFound();
  return <MessagesDashboard />;
}

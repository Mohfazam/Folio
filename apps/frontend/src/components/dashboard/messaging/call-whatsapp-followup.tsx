"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { NewMessageDialog } from "./new-message-dialog";

export function CallWhatsAppFollowup({ callId, contactId }: { callId: string; contactId: string }) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const queryClient = useQueryClient();
  return <section className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4">
    <h3 className="font-semibold">WhatsApp follow-up</h3>
    <button type="button" className="rounded-md border border-[var(--border-hairline)] px-4 py-2 text-sm" onClick={() => { setNotice(""); setOpen(true); }}>Send WhatsApp template</button>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {open && <NewMessageDialog callId={callId} initialContactId={contactId} onClose={() => setOpen(false)} onSent={() => { setOpen(false); setNotice("WhatsApp accepted the follow-up for sending."); void queryClient.invalidateQueries({ queryKey: ["whatsapp-preview"] }); }} />}
  </section>;
}

"use client";
import { useRef, useState } from "react";
import type { Message } from "./message-model";
export function ReplyComposer({ messages, onSent }: { messages: Message[]; onSent: () => void }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const contactId = messages.find(m => m.contactId)?.contactId;
  const open = messages.some(m => m.direction === "inbound" && Date.now() - Date.parse(m.createdAt) >= 0 && Date.now() - Date.parse(m.createdAt) < 86400000);
  if (!contactId || !open) return <p className="mt-2">No active reply window in this page of history. Use an approved template.</p>;
  async function send() {
    if (lock.current || !body.trim()) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const res = await fetch("/api/messages/whatsapp/reply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contactId, body: body.trim() }) });
      const data = await res.json();
      if (!res.ok || !data.ok) { setError(data.reason || data.error || "Reply could not be confirmed. Check history before retrying."); return; }
      setBody(""); onSent();
    } catch { setError("Reply outcome unknown. Check history before retrying."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <form className="mt-3 space-y-2" onSubmit={e => { e.preventDefault(); void send(); }}><label className="block" htmlFor="whatsapp-reply">Reply within customer service window · 1 credit</label><textarea id="whatsapp-reply" className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-2 text-sm text-[var(--text-primary)]" value={body} onChange={e => setBody(e.target.value)} maxLength={4096} disabled={busy}/><button type="submit" disabled={busy || !body.trim()} className="rounded-md border border-[var(--border-hairline)] px-3 py-2 disabled:opacity-50">{busy ? "Sending…" : "Send reply"}</button>{error && <p role="alert">{error}</p>}</form>;
}

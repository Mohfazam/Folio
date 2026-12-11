"use client";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchDashboardApi } from "@/lib/query/fetcher";

type Contact = { id: string; fullName: string | null; phoneNumber: string };
type Template = { name: string; language: string; body: string; parameterCount: number };
const control = "w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-sm";
export function NewMessageDialog({ onClose, onSent, initialContactId }: { onClose: () => void; onSent: (id: string) => void; initialContactId?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState("");
  const [contact, setContact] = useState<Contact | null>(null);
  const [template, setTemplate] = useState<Template | null>(null);
  const [values, setValues] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const contacts = useQuery({ queryKey: ["whatsapp-contacts", search], queryFn: () => fetchDashboardApi<{ contacts: Contact[] }>(`/contacts?limit=30&search=${encodeURIComponent(search)}`) });
  const initial = useQuery({ queryKey: ["whatsapp-contact", initialContactId], enabled: !!initialContactId, queryFn: () => fetchDashboardApi<{ contact: Contact }>(`/contacts/${encodeURIComponent(initialContactId!)}`) });
  const recipient = contact ?? initial.data?.contact ?? null;
  const templates = useQuery({ queryKey: ["whatsapp-approved-templates"], retry: false, queryFn: async () => { const r = await fetch("/api/messages/whatsapp/templates", { cache: "no-store" }); const d = await r.json(); if (!r.ok || !d.ok || !Array.isArray(d.templates)) throw new Error(d.error || "Templates unavailable"); return d.templates as Template[]; } });
  const preview = template?.body.replace(/\{\{(\d+)\}\}/g, (match, n) => values[Number(n)-1]?.trim() || match);
  async function send() {
    if (busy.current || uncertain || !recipient || !template || values.some(v => !v.trim())) return;
    busy.current = true; setPending(true); setError("");
    try {
      const r = await fetch("/api/messages/whatsapp/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contactId: recipient.id, templateName: template.name, languageCode: template.language, values }) });
      const d = await r.json();
      if (!r.ok || !d.ok || d.status !== "sent") { if (r.status >= 500) setUncertain(true); setError(d.reason || d.error || "Message was not sent."); return; }
      onSent(recipient.id);
    } catch { setUncertain(true); setError("Send outcome unknown. Check history before retrying."); }
    finally { busy.current = false; setPending(false); }
  }
  return <dialog ref={dialog} onCancel={e => { e.preventDefault(); if (!busy.current) onClose(); }} className="m-auto max-h-[90dvh] w-[min(94vw,560px)] overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-0 text-[var(--text-primary)] shadow-xl backdrop:bg-black/40">
    <form onSubmit={e => { e.preventDefault(); void send(); }} className="space-y-4 p-5 sm:p-6">
      <header className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-semibold">New message</h2><p className="text-sm text-[var(--text-muted)]">Send an approved WhatsApp template.</p></div><button type="button" disabled={pending} onClick={onClose} aria-label="Close" className="text-xl">×</button></header>
      <fieldset disabled={pending || uncertain} className="space-y-4">
        <div className="space-y-2"><label htmlFor="wa-contact-search" className="text-sm font-medium">Recipient</label><input id="wa-contact-search" className={control} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or phone number"/>
          {recipient && <p className="rounded-md bg-[var(--surface-subtle)] p-2 text-sm">Selected: {recipient.fullName || recipient.phoneNumber} · {recipient.phoneNumber}</p>}
          <div className="max-h-32 overflow-y-auto rounded-md border border-[var(--border-hairline)]">{contacts.isPending ? <p className="p-2 text-sm">Loading contacts…</p> : contacts.isError ? <button type="button" className="p-2 text-sm" onClick={() => void contacts.refetch()}>Could not load contacts. Retry</button> : contacts.data?.contacts.length ? contacts.data.contacts.map(c => <button type="button" key={c.id} aria-pressed={recipient?.id === c.id} onClick={() => setContact(c)} className="block w-full border-b border-[var(--border-hairline)] p-2 text-left text-sm hover:bg-[var(--surface-subtle)]">{c.fullName || c.phoneNumber} <span className="text-[var(--text-muted)]">{c.phoneNumber}</span></button>) : <p className="p-2 text-sm">No contacts found.</p>}</div></div>
        <div className="space-y-2"><label htmlFor="wa-template" className="text-sm font-medium">Approved template</label><select id="wa-template" className={control} value={template ? JSON.stringify([template.name, template.language]) : ""} onChange={e => { const t = templates.data?.find(t => JSON.stringify([t.name,t.language]) === e.target.value) ?? null; setTemplate(t); setValues(Array(t?.parameterCount ?? 0).fill("")); }}><option value="">{templates.isPending ? "Loading templates…" : "Select a template"}</option>{templates.data?.map(t => <option key={JSON.stringify([t.name,t.language])} value={JSON.stringify([t.name,t.language])}>{t.name} ({t.language})</option>)}</select>{templates.isError && <p role="alert" className="text-sm">{templates.error.message} <button type="button" className="underline" onClick={() => void templates.refetch()}>Retry</button></p>}{templates.data?.length === 0 && <p className="text-sm">No supported approved text templates found.</p>}</div>
        {values.map((v,i) => <div key={i} className="space-y-1"><label htmlFor={`wa-var-${i}`} className="text-sm">Variable {i+1}</label><input id={`wa-var-${i}`} className={control} maxLength={1024} required value={v} onChange={e => setValues(old => old.map((x,j) => i===j?e.target.value:x))}/></div>)}
        <div className="space-y-2"><p className="text-sm font-medium">Message preview</p><div className="rounded-lg bg-[var(--surface-subtle)] p-4"><p className="whitespace-pre-wrap break-words rounded-lg bg-green-50 p-3 text-sm text-green-950">{preview || "Select a template to preview your message."}</p></div></div>
      </fieldset>
      <p className="text-xs text-[var(--text-muted)]">Estimated cost: 1 credit if accepted. Recipient opt-outs and credits are checked before sending.</p>
      {error && <p role="alert" className="rounded-md border border-red-400 p-3 text-sm">{error}</p>}
      <footer className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-4"><button type="button" disabled={pending} onClick={onClose} className="rounded-md border border-[var(--border-hairline)] px-4 py-2 text-sm">Cancel</button><button disabled={pending || uncertain || !recipient || !template || values.some(v => !v.trim())} className="rounded-md bg-[var(--text-primary)] px-4 py-2 text-sm font-semibold text-[var(--surface-canvas)] disabled:opacity-40">{pending ? "Sending…" : "Send message"}</button></footer>
    </form>
  </dialog>;
}

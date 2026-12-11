"use client";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchDashboardApi } from "@/lib/query/fetcher";

type Contact = { id: string; fullName: string | null; phoneNumber: string };
import { filterTemplates, renderTemplate, templateKey, variablesComplete, type Template } from "./template-model";
const control = "w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-sm";
export function NewMessageDialog({ onClose, onSent, initialContactId, callId }: { onClose: () => void; onSent: (id: string) => void; initialContactId?: string; callId?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState("");
  const [contact, setContact] = useState<Contact | null>(null);
  const [template, setTemplate] = useState<Template | null>(null);
  const [templateSearch, setTemplateSearch] = useState("");
  const [language, setLanguage] = useState("");
  const [values, setValues] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const contacts = useQuery({ queryKey: ["whatsapp-contacts", search], queryFn: () => fetchDashboardApi<{ contacts: Contact[] }>(`/contacts?limit=30&search=${encodeURIComponent(search)}`) });
  const initial = useQuery({ queryKey: ["whatsapp-contact", initialContactId], enabled: !!initialContactId, queryFn: () => fetchDashboardApi<{ contact: Contact }>(`/contacts/${encodeURIComponent(initialContactId!)}`) });
  const recipient = contact ?? initial.data?.contact ?? null;
  const templates = useQuery({ queryKey: ["whatsapp-approved-templates"], retry: false, queryFn: async () => { const r = await fetch("/api/messages/whatsapp/templates", { cache: "no-store" }); const d = await r.json(); if (!r.ok || !d.ok || !Array.isArray(d.templates)) throw new Error(d.error || "Templates unavailable"); return d.templates as Template[]; } });
  const catalogue = templates.data ?? [];
  const currentTemplate = template && catalogue.find(t => templateKey(t) === templateKey(template));
  const visibleTemplates = filterTemplates(catalogue, templateSearch, language);
  const preview = currentTemplate ? renderTemplate(currentTemplate, values) : undefined;
  const ready = !!currentTemplate && !templates.isFetching && !templates.isError && variablesComplete(currentTemplate, values);
  async function send() {
    if (busy.current || uncertain || !recipient || !currentTemplate || !ready || !consent) return;
    busy.current = true; setPending(true); setError("");
    try {
      const r = await fetch("/api/messages/whatsapp/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contactId: recipient.id, callId, consentConfirmed: consent, templateName: currentTemplate.name, languageCode: currentTemplate.language, values }) });
      const d = await r.json();
      if (!r.ok || !d.ok || d.status !== "sent") { if (r.status >= 500) setUncertain(true); setError(d.reason || d.error || "Message was not sent."); return; }
      onSent(recipient.id);
    } catch { setUncertain(true); setError("Send outcome unknown. Check history before retrying."); }
    finally { busy.current = false; setPending(false); }
  }
  return <dialog ref={dialog} onCancel={e => { e.preventDefault(); if (!busy.current) onClose(); }} className="m-auto max-h-[90dvh] w-[min(94vw,560px)] overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-0 text-[var(--text-primary)] shadow-xl backdrop:bg-black/40">
    <form onSubmit={e => { e.preventDefault(); void send(); }} className="space-y-4 p-5 sm:p-6">
      <header className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-semibold">{callId ? "WhatsApp follow-up" : "New message"}</h2><p className="text-sm text-[var(--text-muted)]">Send an approved WhatsApp template.</p></div><button type="button" disabled={pending} onClick={onClose} aria-label="Close" className="text-xl">×</button></header>
      <fieldset disabled={pending || uncertain} className="space-y-4">
        <div className="space-y-2"><label htmlFor="wa-contact-search" className="text-sm font-medium">Recipient</label><input id="wa-contact-search" className={control} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or phone number"/>
          {recipient && <p className="rounded-md bg-[var(--surface-subtle)] p-2 text-sm">Selected: {recipient.fullName || recipient.phoneNumber} · {recipient.phoneNumber}</p>}
          <div className="max-h-32 overflow-y-auto rounded-md border border-[var(--border-hairline)]">{contacts.isPending ? <p className="p-2 text-sm">Loading contacts…</p> : contacts.isError ? <button type="button" className="p-2 text-sm" onClick={() => void contacts.refetch()}>Could not load contacts. Retry</button> : contacts.data?.contacts.length ? contacts.data.contacts.map(c => <button type="button" key={c.id} aria-pressed={recipient?.id === c.id} disabled={!!callId} onClick={() => { setContact(c); setConsent(false); }} className="block w-full border-b border-[var(--border-hairline)] p-2 text-left text-sm hover:bg-[var(--surface-subtle)]">{c.fullName || c.phoneNumber} <span className="text-[var(--text-muted)]">{c.phoneNumber}</span></button>) : <p className="p-2 text-sm">No contacts found.</p>}</div></div>
        <div className="space-y-2">
          <div className="flex items-center justify-between"><label htmlFor="wa-template-search" className="text-sm font-medium">Approved templates</label><button type="button" disabled={templates.isFetching} className="text-xs underline disabled:opacity-50" onClick={() => void templates.refetch()}>Refresh</button></div>
          <input id="wa-template-search" className={control} placeholder="Search templates" value={templateSearch} onChange={e => setTemplateSearch(e.target.value)}/>
          <select aria-label="Filter template language" className={control} value={language} onChange={e => setLanguage(e.target.value)}><option value="">All languages</option>{[...new Set(catalogue.map(t => t.language))].sort().map(l => <option key={l}>{l}</option>)}</select>
          <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-[var(--border-hairline)] p-1" aria-busy={templates.isFetching}>
            {templates.isPending ? <div role="status" className="space-y-2 p-2"><span className="sr-only">Loading templates</span>{[0,1,2].map(i => <div key={i} className="h-12 animate-pulse rounded bg-[var(--surface-subtle)]"/>)}</div> : templates.isError ? <p role="alert" className="p-2 text-sm">Unable to load templates. <button type="button" className="underline" onClick={() => void templates.refetch()}>Retry</button></p> : !visibleTemplates.length ? <p className="p-2 text-sm text-[var(--text-muted)]">{catalogue.length ? "No matching templates." : "No supported approved text templates found."}</p> : visibleTemplates.map(t => <button type="button" key={templateKey(t)} aria-pressed={!!template && templateKey(template) === templateKey(t)} onClick={() => { setTemplate(t); setValues(Array(t.parameterCount).fill("")); }} className="block w-full rounded-md border border-transparent p-2 text-left hover:bg-[var(--surface-subtle)] aria-pressed:border-[var(--text-primary)] aria-pressed:bg-[var(--surface-subtle)]"><span className="block break-words text-sm font-medium">{t.name}</span><span className="block text-xs text-[var(--text-muted)]">{t.language} · Approved{t.category ? ` · ${t.category}` : ""}</span><span className="block truncate text-xs text-[var(--text-muted)]">{t.body}</span></button>)}
          </div>
          {currentTemplate && <p className="break-words text-xs text-[var(--text-muted)]">Selected: {currentTemplate.name} · {currentTemplate.language}</p>}
          {template && !currentTemplate && !templates.isFetching && <p role="alert" className="text-sm">This template is no longer available. Select another template.</p>}
        </div>
        {values.map((v,i) => <div key={i} className="space-y-1"><label htmlFor={`wa-var-${i}`} className="text-sm">Variable {i+1}</label><input id={`wa-var-${i}`} className={control} maxLength={1024} required value={v} onChange={e => setValues(old => old.map((x,j) => i===j?e.target.value:x))}/></div>)}
        <div className="space-y-2"><p className="text-sm font-medium">Message preview</p><div className="rounded-lg bg-[var(--surface-subtle)] p-4"><p className="whitespace-pre-wrap break-words rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-hairline)] p-3 text-sm text-[var(--text-primary)]">{preview || "Select a template to preview your message."}</p></div></div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/>I confirm this recipient has agreed to receive WhatsApp messages.</label>
      </fieldset>
      <p className="text-xs text-[var(--text-muted)]">Estimated cost: 1 credit if accepted. Recipient opt-outs and credits are checked before sending.</p>
      {error && <p role="alert" className="rounded-md border border-red-400 p-3 text-sm">{error}</p>}
      <footer className="flex justify-end gap-2 border-t border-[var(--border-hairline)] pt-4"><button type="button" disabled={pending} onClick={onClose} className="rounded-md border border-[var(--border-hairline)] px-4 py-2 text-sm">Cancel</button><button disabled={pending || uncertain || !recipient || !currentTemplate || !ready || !consent} className="rounded-md bg-[var(--text-primary)] px-4 py-2 text-sm font-semibold text-[var(--surface-canvas)] disabled:opacity-40">{pending ? "Sending…" : "Send message"}</button></footer>
    </form>
  </dialog>;
}

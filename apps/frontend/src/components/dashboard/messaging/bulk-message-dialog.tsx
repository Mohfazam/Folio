"use client";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchDashboardApi } from "@/lib/query/fetcher";
import { renderTemplate, templateKey, variablesComplete, type Template } from "./template-model";
type Contact = { id: string; fullName: string | null; phoneNumber: string; optOut?: boolean };
type Result = { pending: number; total: number; sent: number; failed: number; suppressed: number; unknown: number; results: { contactId: string; status: string; reason?: string }[] };
const control = "w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-2 text-sm";
export function BulkMessageDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const campaignId = useRef<string | null>(null);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Contact[]>([]);
  const [key, setKey] = useState("");
  const [mapping, setMapping] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const tracking = useQuery({ queryKey: ["whatsapp-campaign", trackingId], enabled: !!trackingId, refetchInterval: q => q.state.data?.pending === 0 ? false : 3000, queryFn: async () => { const r = await fetch(`/api/messages/whatsapp/campaign/${trackingId}`, { cache: "no-store" }); if (!r.ok) throw new Error("Campaign status unavailable"); return await r.json() as Result; } });
  useEffect(() => { if (tracking.data) setResult(tracking.data); }, [tracking.data]);
  const contacts = useQuery({ queryKey: ["whatsapp-contacts", search], queryFn: () => fetchDashboardApi<{ contacts: Contact[] }>(`/contacts?limit=30&search=${encodeURIComponent(search)}`) });
  const templates = useQuery({ queryKey: ["whatsapp-approved-templates"], retry: false, queryFn: async () => { const r = await fetch("/api/messages/whatsapp/templates", { cache: "no-store" }); const d = await r.json(); if (!r.ok || !d.ok || !Array.isArray(d.templates)) throw new Error("Templates unavailable"); return d.templates as Template[]; } });
  const template = templates.data?.find(t => templateKey(t) === key);
  const values = (c: Contact) => mapping.map(v => v === "$name" ? c.fullName ?? "" : v === "$phone" ? c.phoneNumber : v.startsWith("=") ? v.slice(1) : "");
  const ready = !!template && !templates.isFetching && !templates.isError && selected.length > 0 && selected.every(c => variablesComplete(template, values(c))) && consent;
  async function send() {
    if (!ready || !template || busy.current || locked) return;
    campaignId.current ??= crypto.randomUUID();
    busy.current = true; setPending(true); setLocked(true); setError("");
    try {
      const r = await fetch("/api/messages/whatsapp/campaign", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ campaignId: campaignId.current, templateName: template.name, languageCode: template.language, consentConfirmed: consent, recipients: selected.map(c => ({ contactId: c.id, values: values(c) })) }) });
      const d = await r.json();
      if (!r.ok || d.campaignId !== campaignId.current) { setError(d.error || "Campaign outcome unknown. Check history before retrying."); if (r.status >= 400 && r.status < 500) { setLocked(false); campaignId.current = null; } else setTrackingId(campaignId.current); return; }
      setTrackingId(d.campaignId);
    } catch { setTrackingId(campaignId.current); setError("Campaign outcome unknown. Checking campaign status."); }
    finally { busy.current = false; setPending(false); }
  }
  return <dialog ref={dialog} onCancel={e => { e.preventDefault(); if (!busy.current) onClose(); }} className="m-auto max-h-[90dvh] w-[min(94vw,680px)] overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 text-[var(--text-primary)] shadow-xl backdrop:bg-black/40">
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); void send(); }}>
      <header><h2 className="text-xl font-semibold">Bulk WhatsApp message</h2><p className="text-sm text-[var(--text-muted)]">Send an approved template to up to 100 contacts per batch.</p></header>
      <fieldset disabled={pending || locked} className="space-y-3">
        <label className="block text-sm">Find contacts<input className={control} value={search} onChange={e => setSearch(e.target.value)} /></label>
        <div className="max-h-40 overflow-y-auto border rounded-md border-[var(--border-hairline)]">{contacts.isPending ? <p className="p-2">Loading contacts…</p> : contacts.isError ? <button type="button" onClick={() => void contacts.refetch()}>Retry contacts</button> : !contacts.data?.contacts.length ? <p className="p-2">No contacts found.</p> : contacts.data.contacts.map(c => <label key={c.id} className="flex gap-2 p-2 text-sm"><input type="checkbox" checked={selected.some(s => s.id === c.id)} disabled={c.optOut || (selected.length >= 100 && !selected.some(s => s.id === c.id))} onChange={e => { setSelected(old => e.target.checked ? [...old, c] : old.filter(s => s.id !== c.id)); setConsent(false); }}/>{c.fullName || c.phoneNumber} · {c.phoneNumber}{c.optOut ? " · Opted out" : ""}</label>)}</div>
        <p className="text-sm">{selected.length} selected · Up to {selected.length} credits</p>
        <div className="flex flex-wrap gap-2">{selected.map(c => <button type="button" key={c.id} className="rounded border px-2 py-1 text-xs" onClick={() => { setSelected(old => old.filter(s => s.id !== c.id)); setConsent(false); }}>{c.fullName || c.phoneNumber} ×</button>)}</div>
        <label className="block text-sm">Approved template<select className={control} value={key} onChange={e => { setKey(e.target.value); setMapping(Array(templates.data?.find(t => templateKey(t) === e.target.value)?.parameterCount ?? 0).fill("=")); }}><option value="">Select template</option>{templates.data?.map(t => <option key={templateKey(t)} value={templateKey(t)}>{t.name} · {t.language}</option>)}</select></label>
        {templates.isPending && <p>Loading templates…</p>}{templates.isError && <button type="button" onClick={() => void templates.refetch()}>Retry templates</button>}
        {mapping.map((v,i) => <div key={i} className="space-y-1"><label className="block text-sm">Variable {i+1}<select className={control} value={v.startsWith("=") ? "=" : v} onChange={e => setMapping(old => old.map((x,j) => j===i ? e.target.value : x))}><option value="=">Custom text</option><option value="$name">Contact name</option><option value="$phone">Phone number</option></select></label>{v.startsWith("=") && <input aria-label={`Custom text for variable ${i+1}`} className={control} maxLength={1024} value={v.slice(1)} onChange={e => setMapping(old => old.map((x,j) => j===i ? "="+e.target.value : x))}/>}</div>)}
        {template && selected.length > 0 && <div className="max-h-40 overflow-y-auto space-y-2 rounded border p-3 text-sm">{selected.map(c => <div key={c.id}><strong>{c.fullName || c.phoneNumber}</strong><p className="whitespace-pre-wrap break-words">{renderTemplate(template, values(c))}</p></div>)}</div>}
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/>All selected recipients have agreed to receive WhatsApp messages.</label>
      </fieldset>
      {error && <p role="alert" className="text-sm">{error}</p>}
      {trackingId && <p role="status" className="text-sm">Campaign ID: {trackingId}{tracking.isError ? " · Status temporarily unavailable" : " · Queued for background delivery"}</p>}
      {result && <div role="status" className="space-y-2 text-sm"><p>{result.pending} pending · {result.sent} accepted · {result.failed} failed · {result.suppressed} suppressed · {result.unknown} unknown</p>{result.results.map((r,i) => <p key={i}>{selected.find(c => c.id === r.contactId)?.phoneNumber || r.contactId}: {r.status}{r.reason ? ` · ${r.reason}` : ""}</p>)}</div>}
      <footer className="flex justify-end gap-2"><button type="button" disabled={pending} onClick={onClose} className="rounded border px-4 py-2">{locked ? "Close" : "Cancel"}</button><button disabled={!ready || locked || pending} className="rounded bg-[var(--text-primary)] px-4 py-2 text-[var(--surface-canvas)] disabled:opacity-40">{pending ? "Queuing…" : `Send to ${selected.length} contacts`}</button></footer>
    </form>
  </dialog>;
}

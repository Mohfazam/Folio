"use client";

import { ReplyComposer } from "./reply-composer";
import { useState } from "react";
import { BulkMessageDialog } from "./bulk-message-dialog";
import { NewMessageDialog } from "./new-message-dialog";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { fetchDashboardApi } from "@/lib/query/fetcher";
import { groupMessages, type Message } from "./message-model";

const panel = "border-[var(--border-hairline)] bg-[var(--surface-elevated)]";
const muted = "text-[var(--text-muted)]";
const control = "rounded-md border border-[var(--border-hairline)] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#7852D6]";
function ChatIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.8-4A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8 10h9M8 14h6"/></svg>;
}
function date(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toLocaleString();
}
export function MessagingShell() {
  const [bulk, setBulk] = useState(false);
  const [composer, setComposer] = useState<{ contactId?: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const [offset, setOffset] = useState(0);
  const query = useQuery({ queryKey: ["whatsapp-preview", offset], refetchInterval: 10000, queryFn: () => fetchDashboardApi<{ messages: Message[]; total: number }>(`/messages/whatsapp?limit=100&offset=${offset}`) });
  const groups = groupMessages(query.data?.messages ?? []);
  const filtered = groups.filter(group => group.phone.toLowerCase().includes(search.toLowerCase()) || group.messages.some(message => message.body?.toLowerCase().includes(search.toLowerCase())));
  const active = filtered.find(group => group.key === selected);
  return <section className="flex min-h-[calc(100dvh-9rem)] flex-col gap-5 font-sans text-[var(--text-primary)]">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="font-newsreader text-[36px] leading-tight tracking-tight sm:text-[42px]">Messages</h1><p className={`mt-1 text-sm ${muted}`}>Manage customer conversations and outreach.</p></div>
      <div className="flex flex-wrap items-center gap-2"><button className={control} onClick={()=>setBulk(true)}>Bulk message</button><button className="rounded-md bg-[var(--text-primary)] px-4 py-2 text-sm font-semibold text-[var(--surface-canvas)]" onClick={()=>setComposer({})}>+ New message</button><span className="inline-flex items-center gap-2 rounded-md border border-[var(--border-hairline)] px-3 py-2 text-sm"><span className="h-2 w-2 rounded-full bg-green-600"/>WhatsApp <span className={muted}>· Messaging</span></span></div>
    </header>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {bulk && <BulkMessageDialog onClose={()=>{setBulk(false);void query.refetch();}}/>}
    {composer && <NewMessageDialog initialContactId={composer.contactId} onClose={()=>setComposer(null)} onSent={id=>{setComposer(null);setNotice("WhatsApp accepted the message for sending.");setSearch("");setOffset(0);setSelected(id);void query.refetch();}}/>}
    <div className="border-b border-[var(--border-hairline)]"><span className="inline-block border-b-2 border-[var(--text-primary)] px-1 pb-3 text-sm font-semibold">Inbox</span></div>
    <div className={`grid min-h-[520px] flex-1 overflow-hidden rounded-xl border ${panel} ${details && active ? "lg:grid-cols-[minmax(220px,1fr)_minmax(0,2fr)_minmax(180px,0.8fr)]" : "md:grid-cols-[minmax(220px,1fr)_minmax(0,2fr)]"}`}>
      <aside className={`${active ? "hidden md:flex" : "flex"} min-w-0 flex-col border-[var(--border-hairline)] md:border-r`}>
        <div className="space-y-3 border-b border-[var(--border-hairline)] p-4"><h2 className="text-sm font-semibold">Conversations</h2><input aria-label="Search loaded conversations" placeholder="Search messages or number" value={search} onChange={e => setSearch(e.target.value)} className={`${control} w-full`}/></div>
        <div className="max-h-[480px] flex-1 overflow-y-auto" aria-busy={query.isPending}>
          {query.isPending ? <div role="status" className="space-y-3 p-4"><span className="sr-only">Loading conversations</span>{[0,1,2].map(i => <div key={i} className="h-14 animate-pulse rounded-md bg-[var(--surface-subtle)]"/>)}</div> : query.isError ? <div className="space-y-3 p-4 text-sm" role="alert"><p>Could not load WhatsApp messages.</p><button className={control} onClick={() => void query.refetch()}>Retry</button></div> : filtered.length === 0 ? <p className={`p-5 text-sm ${muted}`}>{search ? "No matching conversations." : "No WhatsApp messages yet."}</p> : filtered.map(group => { const last = group.messages.at(-1)!; return <button key={group.key} aria-pressed={active?.key === group.key} onClick={() => {setSelected(group.key);setDetails(false);}} className={`flex w-full items-start gap-3 border-b border-[var(--border-hairline)] p-4 text-left hover:bg-[var(--surface-subtle)] focus-visible:outline-2 focus-visible:outline-[#7852D6] ${active?.key === group.key ? "bg-[var(--surface-subtle)]" : ""}`}><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--surface-subtle)]"><ChatIcon/></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{group.phone}</span><span className={`block truncate text-xs ${muted}`}>{last.body || "Message content unavailable"}</span><span className={`mt-1 block text-xs ${muted}`}>{date(last.createdAt)}</span></span></button>; })}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] p-3 text-xs"><button className={control} disabled={offset===0 || query.isFetching} onClick={()=>{setOffset(Math.max(0,offset-100));setSelected(null);}}>Previous</button><span className={muted}>{offset+1 > (query.data?.total ?? 0) ? 0 : offset+1}–{Math.min(offset+100,query.data?.total ?? 0)}</span><button className={control} disabled={query.isFetching || offset+100 >= (query.data?.total ?? 0)} onClick={()=>{setOffset(offset+100);setSelected(null);}}>Next</button></div>
      </aside>
      <div className={`${active ? "flex" : "hidden md:flex"} min-w-0 flex-col`}>
        {active ? <><header className="flex items-center gap-3 border-b border-[var(--border-hairline)] p-4"><button className={`${control} md:hidden`} onClick={()=>setSelected(null)}>Back</button><div className="min-w-0 flex-1"><h2 className="truncate text-sm font-semibold">{active.phone}</h2><p className={`text-xs ${muted}`}>WhatsApp message history</p></div><button className={control} aria-expanded={details} onClick={()=>setDetails(!details)}>Details</button></header><div className="flex max-h-[480px] min-h-[340px] flex-1 flex-col gap-4 overflow-y-auto bg-[var(--surface-canvas)] p-4 sm:p-6">{active.messages.map(message=><article key={message.id} className={`max-w-[88%] rounded-xl border border-[var(--border-hairline)] px-4 py-3 text-sm ${message.direction === "outbound" ? "self-end bg-[var(--surface-subtle)] text-[var(--text-primary)]" : "self-start bg-[var(--surface-elevated)]"}`}><p className="whitespace-pre-wrap break-words">{message.body || "Message content unavailable"}</p><p className="mt-2 text-xs opacity-75">{date(message.createdAt)} · {message.providerStatus === "read" ? "read" : message.status}</p>{message.errorMessage && <p className="mt-1 break-words text-xs text-red-700">{message.errorMessage}</p>}</article>)}</div><footer className={`border-t border-[var(--border-hairline)] p-4 text-xs ${muted}`}><button className={control} onClick={()=>setComposer({contactId:active.messages.find(m=>m.contactId)?.contactId ?? undefined})}>Send template</button><ReplyComposer key={active.key} messages={active.messages} onSent={()=>{setNotice("WhatsApp accepted the reply for sending.");void query.refetch();}}/><p className="mt-2">History is limited to the current page.</p></footer></> : <div className={`flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center ${muted}`}><ChatIcon/><h2 className="text-base font-semibold text-[var(--text-primary)]">Select a conversation</h2><p className="max-w-xs text-sm">View WhatsApp message history and delivery information here.</p></div>}
      </div>
      {active && details && <aside className="space-y-4 border-t border-[var(--border-hairline)] p-4 lg:border-l lg:border-t-0"><h2 className="text-sm font-semibold">Contact context</h2><p className="break-words text-sm">{active.phone}</p><p className={`text-xs ${muted}`}>{active.messages.length} messages on this page</p>{[...new Set(active.messages.flatMap(m=>m.callId?[m.callId]:[]))].map(id=><Link key={id} href={`/dashboard/calls/${encodeURIComponent(id)}`} className="block text-sm underline">View related call {id.slice(0,8)}</Link>)}</aside>}
    </div>
  </section>;
}

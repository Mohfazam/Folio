"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type TextareaHTMLAttributes } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { dashboardKeys } from "@/lib/query/keys";
import { ConfirmDialog } from "@/components/dashboard/accessible-dialog";
import { ToastNotice } from "@/components/dashboard/toast-notice";
import {
  createKnowledgeEntryAction,
  updateKnowledgeEntryAction,
  deleteKnowledgeEntryAction,
  saveAgentSettingsAction,
} from "@/app/(dashboard)/dashboard/actions";

type Entry = {
  id: string; type: string; title: string | null; category: string | null;
  question: string | null; content: string; tags: string[]; priority: number;
  targetPersonas: string[]; version: number; isActive: boolean; updatedAt: string;
};
type Voice = { id: string; label: string; language?: string };
type Language = { code: string; label: string };
type Props = { entries: Entry[]; agent: Record<string, unknown>; profile: Record<string, unknown>; voices: Voice[]; languages: Language[]; error: string | null };
type Tab = "knowledge" | "agent";
const input = "mt-1.5 h-10 w-full rounded-md border border-[#DCDDD6] bg-white px-3 text-[14px] text-[#252620] outline-none focus:border-[#7852D6]";
const label = "block text-[13px] font-semibold text-[#55574F]";
const area = "mt-1.5 w-full rounded-md border border-[#DCDDD6] bg-white px-3 py-2.5 text-[14px] leading-[1.55] text-[#252620] outline-none focus:border-[#7852D6]";

function AutoTextarea({
  className = "",
  onInput,
  defaultValue,
  value,
  rows = 2,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const resize = () => {
    const element = ref.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  };

  useLayoutEffect(() => {
    resize();
  }, [defaultValue, value]);

  return (
    <textarea
      {...props}
      ref={ref}
      rows={rows}
      defaultValue={defaultValue}
      value={value}
      onInput={(event) => {
        resize();
        onInput?.(event);
      }}
      className={`${className} field-sizing-content resize-none overflow-hidden`}
    />
  );
}

const types = ["faq","course_info","fee","deadline","policy","product_feature","pricing_plan","technical_spec","troubleshooting","integration_guide","case_study","document"];
const typeLabels: Record<string,string> = { faq:"FAQ", course_info:"Course information", fee:"Fees", deadline:"Deadlines", policy:"Policies", product_feature:"Product / service", pricing_plan:"Pricing", technical_spec:"Technical details", troubleshooting:"Troubleshooting", integration_guide:"Integration guide", case_study:"Case study", document:"Document" };
function str(value: unknown, fallback = "") { return typeof value === "string" ? value : fallback; }
function Field({ title, children }: { title: string; children: ReactNode }) { return <label className={label}>{title}{children}</label>; }

export function AiStudioDashboard({ entries: initialEntries, agent: initialAgent, profile: initialProfile, voices, languages, error: initialError }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab,setTab] = useState<Tab>("knowledge");
  const [entries,setEntries] = useState(initialEntries);
  const [agentState, setAgentState] = useState<Record<string, unknown>>(initialAgent);
  const [profileState, setProfileState] = useState<Record<string, unknown>>(initialProfile);
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("all");
  const [editing,setEditing] = useState<Entry | null>(null);
  const [creating,setCreating] = useState(false);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState<Entry | null>(null);

  useEffect(() => {
    setEntries(initialEntries);
  }, [initialEntries]);

  useEffect(() => {
    setAgentState(initialAgent);
  }, [initialAgent]);

  useEffect(() => {
    setProfileState(initialProfile);
  }, [initialProfile]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => {
      setNotice("");
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const [error,setError] = useState(initialError ?? "");
  const filtered = useMemo(() => entries.filter(e => (filter === "all" || e.type === filter) && `${e.title ?? ""} ${e.question ?? ""} ${e.content} ${e.category ?? ""}`.toLowerCase().includes(query.toLowerCase())),[entries,filter,query]);
  const activeCount = entries.filter(e=>e.isActive).length;

  const syncKnowledgeBaseCache = (
    updater: (rows: Entry[], currentTotal: number) => { rows: Entry[]; total: number },
  ) => {
    queryClient.setQueriesData<Record<string, unknown>>(
      { queryKey: dashboardKeys.knowledgeBase() },
      (cached) => {
        if (!cached || !Array.isArray(cached.entries)) return cached;
        const currentRows = cached.entries as Entry[];
        const currentTotal = typeof cached.total === "number" ? cached.total : currentRows.length;
        const next = updater(currentRows, currentTotal);
        return {
          ...cached,
          entries: next.rows,
          total: next.total,
        };
      },
    );
  };

  async function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const payload = { type:String(form.get("type")), title:String(form.get("title")||"").trim(), category:String(form.get("category")||"").trim(), question:String(form.get("question")||"").trim(), content:String(form.get("content")||"").trim(), tags:String(form.get("tags")||"").split(",").map(x=>x.trim()).filter(Boolean), priority:Number(form.get("priority")||0), isActive:form.get("isActive")==="on" };
    const nowIso = new Date().toISOString();
    const editingTarget = editing;
    const result = editingTarget ? await updateKnowledgeEntryAction(editingTarget.id,payload) : await createKnowledgeEntryAction(payload);
    if (!result.ok) { setError(result.error); setBusy(false); return; }
    const raw = (result.data as { entry?: Entry } | undefined)?.entry;
    const nextEntry: Entry = raw && typeof raw === "object"
      ? raw
      : editingTarget
        ? {
            ...editingTarget,
            ...payload,
            title: payload.title || null,
            category: payload.category || null,
            question: payload.question || null,
            version: editingTarget.version + 1,
            updatedAt: nowIso,
          }
        : {
            id: `temp-${Date.now()}`,
            type: payload.type,
            title: payload.title || null,
            category: payload.category || null,
            question: payload.question || null,
            content: payload.content,
            tags: payload.tags,
            priority: payload.priority,
            targetPersonas: [],
            version: 1,
            isActive: payload.isActive,
            updatedAt: nowIso,
          };

    if (editingTarget) {
      setEntries(current => current.map(e => (e.id === editingTarget.id ? nextEntry : e)));
      syncKnowledgeBaseCache((rows, currentTotal) => ({
        rows: rows.map(e => (e.id === editingTarget.id ? nextEntry : e)),
        total: currentTotal,
      }));
    } else {
      setEntries(current => [nextEntry, ...current.filter(e => e.id !== nextEntry.id)]);
      syncKnowledgeBaseCache((rows, currentTotal) => {
        const deduped = rows.filter(e => e.id !== nextEntry.id);
        return {
          rows: [nextEntry, ...deduped],
          total: currentTotal + 1,
        };
      });
    }

    setEditing(null); setCreating(false); setNotice(editingTarget?"Knowledge entry updated.":"Knowledge entry added."); setBusy(false);
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: dashboardKeys.knowledgeBase() }),
      queryClient.invalidateQueries({ queryKey: dashboardKeys.workspaceSetup() }),
    ]);
    router.refresh();
  }
  function removeEntry(entry: Entry) {
    setError("");
    setPendingDeleteEntry(entry);
  }

  const evictEntryFromCache = (targetId: string) => {
    setEntries((current) => current.filter((e) => e.id !== targetId));
    syncKnowledgeBaseCache((rows, currentTotal) => {
      const filtered = rows.filter(
        (item) =>
          !(
            typeof item === "object" &&
            item !== null &&
            "id" in item &&
            (item as { id?: unknown }).id === targetId
          ),
      );
      return {
        rows: filtered,
        total: filtered.length < rows.length ? Math.max(0, currentTotal - 1) : currentTotal,
      };
    });
  };

  async function confirmRemoveEntry() {
    const entry = pendingDeleteEntry;
    if (!entry) return;
    const previousEntries = entries;
    setBusy(true);
    evictEntryFromCache(entry.id);
    const result = await deleteKnowledgeEntryAction(entry.id);
    setBusy(false);
    setPendingDeleteEntry(null);
    const alreadyGone =
      !result.ok &&
      (result.status === 404 || /not found/i.test(result.error));
    if (!result.ok && !alreadyGone) {
      setEntries(previousEntries);
      syncKnowledgeBaseCache((_, currentTotal) => ({ rows: previousEntries, total: currentTotal + 1 }));
      setError(result.error);
      return;
    }
    if (alreadyGone) {
      evictEntryFromCache(entry.id);
    }
    setNotice(alreadyGone ? "Knowledge entry was already removed. Synced library." : "Knowledge entry deleted.");
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: dashboardKeys.knowledgeBase() }),
      queryClient.invalidateQueries({ queryKey: dashboardKeys.workspaceSetup() }),
    ]);
    router.refresh();
  }
  async function saveAgent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const nextAgentPayload = {
      agentName:String(form.get("agentName")||"").trim(),
      tone:String(form.get("tone")||""),
      language:String(form.get("language")||"en-IN"),
      speechRate:Number(form.get("speechRate")||1),
      voiceId:String(form.get("voiceId")||"")||null,
      greeting:String(form.get("greeting")||"").trim(),
      primaryObjective:String(form.get("primaryObjective")||"").trim(),
      handoffInstructions:String(form.get("handoffInstructions")||"").trim(),
      pronunciationNotes:String(form.get("pronunciationNotes")||"").trim(),
      complianceNotes:String(form.get("complianceNotes")||"").trim(),
    };
    const nextGuardrails = String(form.get("guardrails")||"").split("\n").map(x=>x.trim()).filter(Boolean);
    const result = await saveAgentSettingsAction({
      industry: str(profileState.industry,"education"), displayName: str(profileState.displayName), description: str(profileState.description),
      ...nextAgentPayload,
      guardrails: nextGuardrails,
    });
    if (!result.ok) {
      setError(result.error);
    } else {
      setAgentState(current => ({ ...current, ...nextAgentPayload }));
      setProfileState(current => ({ ...current, guardrails: nextGuardrails, aiPersonaName: nextAgentPayload.agentName, toneOfVoice: nextAgentPayload.tone, complianceNotes: nextAgentPayload.complianceNotes }));
      queryClient.setQueriesData<Record<string, unknown>>(
        { queryKey: dashboardKeys.agentSettings() },
        (cached) => {
          if (!cached) return cached;
          return {
            ...cached,
            agentSettings: {
              ...(typeof cached.agentSettings === "object" && cached.agentSettings !== null ? cached.agentSettings : {}),
              ...nextAgentPayload,
            },
            businessProfile: {
              ...(typeof cached.businessProfile === "object" && cached.businessProfile !== null ? cached.businessProfile : {}),
              guardrails: nextGuardrails,
              aiPersonaName: nextAgentPayload.agentName,
              toneOfVoice: nextAgentPayload.tone,
              complianceNotes: nextAgentPayload.complianceNotes,
            },
          };
        },
      );
      setNotice("AI agent settings saved.");
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: dashboardKeys.agentSettings() }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.businessProfile() }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.workspaceSetup() }),
      ]);
      router.refresh();
    }
    setBusy(false);
  }

  return <div className="mx-auto max-w-[1180px] space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="font-['Newsreader'] text-[36px] leading-[1.12] tracking-[-0.7px] text-[#1B1C18] sm:text-[42px]">AI Studio</h1><p className="mt-2 max-w-[650px] font-['Space_Grotesk'] text-[14px] leading-[1.55] text-[#747878]">Manage what your AI knows and how it communicates with your customers.</p></div><div role="tablist"
      onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
        if (!keys.includes(event.key)) return;
        event.preventDefault();
        const next = event.key === "Home" ? "knowledge" : event.key === "End" ? "agent"
          : tab === "knowledge" ? "agent" : "knowledge";
        setTab(next);
        document.getElementById("studio-" + next)?.focus();
      }}
      aria-label="AI Studio sections" className="flex gap-2 rounded-lg border border-[#ECEBE5] bg-white p-1"><button type="button" role="tab" id="studio-knowledge" aria-controls="panel-knowledge" tabIndex={tab === "knowledge" ? 0 : -1} aria-selected={tab==="knowledge"} onClick={()=>setTab("knowledge")} className={`rounded-md px-4 py-2 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6] ${tab==="knowledge"?"bg-[#EDE6FC] text-[#5737A6]":"text-[#777970] hover:text-[#1B1C18]"}`}>Knowledge base</button><button type="button" role="tab" id="studio-agent" aria-controls="panel-agent" tabIndex={tab === "agent" ? 0 : -1} aria-selected={tab==="agent"} onClick={()=>setTab("agent")} className={`rounded-md px-4 py-2 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6] ${tab==="agent"?"bg-[#EDE6FC] text-[#5737A6]":"text-[#777970] hover:text-[#1B1C18]"}`}>Voice agent</button></div></header>
      <ToastNotice message={notice} onDismiss={() => setNotice("")} />
    {error && <div role="alert" className="rounded-md border border-[#F0D8D4] bg-[#FFF8F7] px-4 py-3 text-[14px] text-[#A33A32]">{error}</div>}
    <div role="tabpanel" id="panel-knowledge" aria-labelledby="studio-knowledge" hidden={tab !== "knowledge"} tabIndex={0} className="space-y-6">
    {tab==="knowledge" && <>
      <div className="grid gap-3 sm:grid-cols-3"><Metric title="Total entries" value={entries.length}/><Metric title="Active knowledge" value={activeCount}/><Metric title="Inactive entries" value={entries.length-activeCount}/></div>
      {(creating||editing) ? <section className="rounded-lg border border-[#ECEBE5] bg-white p-5"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-['Newsreader'] text-[25px]">{editing?"Edit knowledge":"Add knowledge"}</h2><p className="mt-1 text-[13px] text-[#85877F]">Keep information accurate, specific and approved for customer conversations.</p></div><button onClick={()=>{setCreating(false);setEditing(null);}} className="text-[14px] font-semibold text-[#7852D6]">Close</button></div><form onSubmit={submitEntry} className="grid gap-4 md:grid-cols-2"><Field title="Content type"><select name="type" defaultValue={editing?.type??"faq"} className={input}>{types.map(t=><option key={t} value={t}>{typeLabels[t]??t}</option>)}</select></Field><Field title="Category"><input name="category" defaultValue={editing?.category??""} className={input} placeholder="Admissions, courses, billing..."/></Field><Field title="Title"><input name="title" defaultValue={editing?.title??""} className={input} placeholder="A short, searchable title"/></Field><Field title="Question (optional)"><input name="question" defaultValue={editing?.question??""} className={input} placeholder="What might a customer ask?"/></Field><div className="md:col-span-2"><Field title="Approved answer / content"><AutoTextarea name="content" required rows={7} defaultValue={editing?.content??""} className={area} placeholder="Enter the exact information the AI agent is allowed to use."/></Field></div><Field title="Tags (comma separated)"><input name="tags" defaultValue={editing?.tags?.join(", ")??""} className={input} placeholder="admissions, fees, 2027"/></Field><Field title="Priority"><select name="priority" defaultValue={String(editing?.priority??0)} className={input}><option value="0">Normal</option><option value="1">High</option><option value="2">Critical</option></select></Field><label className="flex items-center gap-2 text-[14px] text-[#55574F]"><input type="checkbox" name="isActive" defaultChecked={editing?.isActive??true}/> Available to the AI agent</label><div className="flex justify-end gap-2 md:col-span-2"><button type="button" onClick={()=>{setCreating(false);setEditing(null);}} className="rounded-md border border-[#DCDDD6] px-4 py-2 text-[13px]">Cancel</button><button disabled={busy} className="rounded-md bg-[#1B1C18] px-5 py-2 text-[13px] font-semibold text-white">{busy?"Saving…":editing?"Save changes":"Add to knowledge base"}</button></div></form></section> : <>
        <section className="rounded-lg border border-[#ECEBE5] bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEBE5] p-4"><div><h2 className="font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18] sm:text-[16px]">Knowledge library</h2><p className="mt-1 text-[13px] text-[#85877F]">Approved facts and answers your AI can use during calls.</p></div><button onClick={()=>{setEditing(null);setCreating(true);}} className="rounded-md bg-[#1B1C18] px-4 py-2.5 text-[13px] font-semibold text-white">+ Add knowledge</button></div><div className="grid gap-3 border-b border-[#ECEBE5] p-4 md:grid-cols-[1fr_220px]"><input value={query} onChange={e=>setQuery(e.target.value)} className={input+" mt-0"} placeholder="Search titles, questions and content"/><select value={filter} onChange={e=>setFilter(e.target.value)} className={input+" mt-0"}><option value="all">All content types</option>{types.map(t=><option key={t} value={t}>{typeLabels[t]??t}</option>)}</select></div>{filtered.length? <div className="divide-y divide-[#F0EFE9]">{filtered.map(entry=><article key={entry.id} className="flex flex-wrap items-start justify-between gap-4 p-4"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18]">{entry.title||entry.question||"Untitled entry"}</h3><span className="rounded-full bg-[#F1ECFA] px-2 py-1 text-[11px] text-[#684AAE]">{typeLabels[entry.type]??entry.type}</span><span className={`rounded-full px-2 py-1 text-[11px] ${entry.isActive?"bg-[#EFF8F1] text-[#34734B]":"bg-[#F4F3EF] text-[#777970]"}`}>{entry.isActive?"Active":"Inactive"}</span></div>{entry.question&&entry.title&&<p className="mt-1 text-[13px] text-[#6F716A]">{entry.question}</p>}<p className="mt-2 line-clamp-2 whitespace-pre-line text-[13px] leading-5 text-[#85877F]">{entry.content}</p><p className="mt-2 text-[11px] text-[#A0A19A]">Version {entry.version} · Updated {entry.updatedAt?new Date(entry.updatedAt).toLocaleDateString():"—"}{entry.tags?.length?` · ${entry.tags.join(", ")}`:""}</p></div><div className="flex shrink-0 gap-2"><button onClick={()=>{setEditing(entry);setCreating(false);}} className="rounded-md border border-[#DCDDD6] px-3 py-2 text-[12px] font-semibold">Edit</button><button onClick={()=>removeEntry(entry)} className="rounded-md border border-[#EAD6D3] px-3 py-2 text-[12px] font-semibold text-[#A33A32]">Delete</button></div></article>)}</div>:<div className="p-12 text-center"><h3 className="font-['Newsreader'] text-[24px]">No knowledge entries found</h3><p className="mt-2 text-[13px] text-[#85877F]">Add approved information so your agent can answer customer questions accurately.</p></div>}</section>
      </>}
    </>}
    </div>
    <div role="tabpanel" id="panel-agent" aria-labelledby="studio-agent" hidden={tab !== "agent"} tabIndex={0}>
    {tab==="agent" && <section className="rounded-lg border border-[#ECEBE5] bg-white p-5"><div className="mb-5 border-b border-[#ECEBE5] pb-4"><h2 className="font-['Newsreader'] text-[26px]">Voice agent settings</h2><p className="mt-1 text-[13px] text-[#85877F]">Define the agent's identity, speaking style, objectives and safety boundaries.</p></div><form onSubmit={saveAgent} className="grid gap-4 md:grid-cols-2"><Field title="Agent name"><input name="agentName" required defaultValue={str(agentState.agentName,str(profileState.aiPersonaName,"Foolioo Assistant"))} className={input}/></Field><Field title="Speaking style"><select name="tone" required defaultValue={str(agentState.tone,str(profileState.toneOfVoice,"Warm, professional, knowledgeable, and concise"))} className={input}>{["Warm, professional, knowledgeable, and concise","Friendly and conversational","Formal and professional","Confident and persuasive","Calm and reassuring"].map(x=><option key={x}>{x}</option>)}</select></Field><Field title="Language"><select name="language" defaultValue={str(agentState.language,languages[0]?.code??"en-IN")} className={input}>{languages.map(l=><option key={l.code} value={l.code}>{l.label}</option>)}</select></Field><Field title="Voice"><select name="voiceId" defaultValue={str(agentState.voiceId)} className={input}><option value="">Provider default</option>{voices.map(v=><option key={v.id} value={v.id}>{v.label}{v.language?` · ${v.language}`:""}</option>)}</select></Field><Field title="Speaking speed"><div className="flex items-center gap-3"><input name="speechRate" type="range" min="0.8" max="1.2" step="0.05" defaultValue={String(agentState.speechRate??1)} className="mt-3 flex-1"/><span className="text-[13px] text-[#747878]">0.8x–1.2x</span></div></Field><Field title="Primary objective"><input name="primaryObjective" required defaultValue={str(agentState.primaryObjective)} className={input} placeholder="What should the agent accomplish?"/></Field><div className="md:col-span-2"><Field title="Opening greeting"><AutoTextarea name="greeting" required rows={3} defaultValue={str(agentState.greeting)} className={area} placeholder="Write the first message the agent says when a call connects."/></Field></div><div className="md:col-span-2"><Field title="Handoff instructions"><AutoTextarea name="handoffInstructions" rows={3} defaultValue={str(agentState.handoffInstructions)} className={area} placeholder="When and how should the agent transfer a conversation to a human?"/></Field></div><div className="md:col-span-2"><Field title="Pronunciation notes"><AutoTextarea name="pronunciationNotes" rows={2} defaultValue={str(agentState.pronunciationNotes)} className={area} placeholder="Names, acronyms and terms the agent must pronounce correctly."/></Field></div><div className="md:col-span-2"><Field title="Compliance notes"><AutoTextarea name="complianceNotes" rows={3} defaultValue={str(agentState.complianceNotes,str(profileState.complianceNotes))} className={area} placeholder="Required disclosures and statements."/></Field></div><div className="md:col-span-2"><Field title="Safety rules (one per line)"><AutoTextarea name="guardrails" required rows={5} defaultValue={Array.isArray(profileState.guardrails)?profileState.guardrails.join("\n"):"Do not invent prices, policies, deadlines or availability.\nIf the approved knowledge base does not contain an answer, say so and offer human follow-up.\nDo not request sensitive personal or payment information."} className={area}/></Field></div><div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ECEBE5] pt-4 md:col-span-2"><p className="max-w-[560px] text-[12px] leading-4 text-[#85877F]">Changes apply to future calls after saving. Run a test call before launching a campaign.</p><button disabled={busy} className="rounded-md bg-[#1B1C18] px-5 py-2.5 text-[13px] font-semibold text-white">{busy?"Saving…":"Save agent settings"}</button></div></form></section>}
    </div>
    <ConfirmDialog
      open={pendingDeleteEntry !== null}
      title="Delete knowledge entry?"
      description={`Delete “${pendingDeleteEntry?.title || pendingDeleteEntry?.question || "this entry"}”? This cannot be undone.`}
      confirmLabel="Delete"
      busy={busy}
      onCancel={() => setPendingDeleteEntry(null)}
      onConfirm={() => void confirmRemoveEntry()}
    />
  </div>;
}
function Metric({title,value}:{title:string;value:number}) { return <div className="rounded-lg border border-[#ECEBE5] bg-[#FFFEFB] px-5 py-4"><p className="text-[13px] text-[#747878]">{title}</p><p className="mt-2 font-['Newsreader'] text-[32px] leading-none">{value}</p></div>; }

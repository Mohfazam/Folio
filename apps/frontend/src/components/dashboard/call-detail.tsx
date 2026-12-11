import type { ReactNode } from "react";
import Link from "next/link";
import { whatsappPreviewEnabled } from "@/lib/config/messaging";
import { CallWhatsAppFollowup } from "./messaging/call-whatsapp-followup";
import { smsEnabled } from "@/lib/features";
import { CallMessagesPanel } from "./messages-dashboard";
import { CallTranscript } from "./call-transcript";
import { CallRecordingPlayer } from "./call-recording-player";
import { formatPhoneNumber } from "@/lib/utils/format-phone";

type ContactDetail = {
  id: string | null;
  fullName: string | null;
  email: string | null;
  companyName: string | null;
  jobTitle: string | null;
  department: string | null;
  industry: string | null;
  city: string | null;
  leadScore: number | null;
  lifecycleStage: string | null;
  accountTier: string | null;
  courseOrStream: string | null;
};

type CampaignDetail = {
  id: string | null;
  name: string | null;
  type: string | null;
  primaryObjective: string | null;
};

export type CallDetailRecord = {
  id: string;
  contactId: string | null;
  campaignId: string | null;
  contactName: string | null;
  phoneNumber: string | null;
  attemptNumber: number;
  startedAt: string | null;
  endedAt: string | null;
  durationSeconds: number | null;
  outcome: string;
  isBillable: boolean;
  creditsCharged: number;
  summary: string | null;
  interestLevel: string | null;
  sentiment: string | null;
  objectionsRaised: string[];
  followUpRequested: boolean;
  costTelephony: number | null;
  costStt: number | null;
  costLlm: number | null;
  costTts: number | null;
  costTotal: number | null;
  recordingUrl: string | null;
  initialTranscript?: unknown[];
  createdAt: string | null;
  contact: ContactDetail | null;
  campaign: CampaignDetail | null;
};

function formatDate(value: string | null): string {
  if (!value) return "Time unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds < 0) return "—";
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return minutes > 0 ? `${minutes}m ${remaining}s` : `${remaining}s`;
}

function formatAmount(value: number | null): string {
  return value === null ? "—" : value.toFixed(4);
}

function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "green" | "purple" | "amber" | "red";
}) {
  const dots = {
    neutral: "bg-[#8E918B]",
    green: "bg-[#2F7A4D]",
    purple: "bg-[#644ABB]",
    amber: "bg-[#B87D1E]",
    red: "bg-[#C24138]",
  };

  return (
    <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#E6E5DD] bg-[#FAF9F5] px-2.5 py-1 font-['Space_Grotesk'] text-[12px] font-medium capitalize text-[#2E302B]">
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dots[tone]}`} aria-hidden="true" />
      {children}
    </span>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[7px] border border-[#ECEBE5] bg-[#FFFEFB] p-3.5">
      <p className="font-['Space_Grotesk'] text-[12px] font-semibold uppercase tracking-[0.06em] text-[#92938C]">{label}</p>
      <p className="mt-1.5 break-words font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18]">{value}</p>
    </div>
  );
}

function ContactDatum({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;

  return (
    <div className="min-w-0 rounded-[6px] border border-[#ECEBE5] bg-[#FFFEFB] px-3 py-2.5">
      <dt className="font-['Space_Grotesk'] text-[11px] font-medium uppercase tracking-[0.05em] text-[#85877F]">{label}</dt>
      <dd className="mt-1 break-words font-['Space_Grotesk'] text-[13px] font-medium text-[#2E302B]">{value}</dd>
    </div>
  );
}

export function CallDetailView({
  call,
  error,
}: {
  call: CallDetailRecord | null;
  error: string | null;
}) {
  if (!call) {
    return (
      <div className="space-y-5">
        <Link
          href="/dashboard/calls"
          className="group inline-flex items-center gap-2 rounded-[8px] border border-[#DCDDD6] bg-white px-3.5 py-2 font-['Space_Grotesk'] text-[14px] font-semibold text-[#1B1C18] shadow-[0_1px_2px_rgba(27,28,24,0.04)] transition-all hover:border-[#C5C6BE] hover:bg-[#FAF9F5] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6] focus-visible:ring-offset-2"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5 text-[#5C5F5C] transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:text-[#1B1C18]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
          <span>Back to calls</span>
        </Link>
        <div className="rounded-[8px] border border-[#F0D8D4] bg-[#FFF8F7] px-5 py-5">
          <h1 className="font-['Newsreader'] text-[32px] leading-tight text-[#1B1C18] sm:text-[36px]">Call details unavailable</h1>
          <p className="mt-2 font-['Space_Grotesk'] text-[14px] leading-[1.55] text-[#A33A32]">{error ?? "Unable to load this call."}</p>
        </div>
      </div>
    );
  }

  const hasRecording = Boolean(call.recordingUrl);
  const outcomeTone = call.outcome === "connected" ? "green" : call.outcome === "failed" ? "red" : call.outcome === "busy" || call.outcome === "dropped_early" ? "amber" : "neutral";
  const interestTone = call.interestLevel === "high" ? "green" : call.interestLevel === "medium" ? "purple" : "neutral";
  const contactName = call.contact?.fullName || call.contactName || "Unknown contact";
  const phoneHref = call.phoneNumber?.replace(/[^\d+]/g, "");
  const hasContactActions = Boolean(phoneHref || call.contact?.email);
  const hasPrimaryContactDetails = Boolean(call.contact?.companyName || call.contact?.jobTitle || call.contact?.city);
  const hasAdditionalContactDetails = Boolean(
    call.contact?.department ||
      call.contact?.industry ||
      call.contact?.lifecycleStage ||
      call.contact?.accountTier ||
      typeof call.contact?.leadScore === "number" ||
      call.contact?.courseOrStream,
  );

  return (
    <div className="space-y-6">
      <header>
        <Link
          href="/dashboard/calls"
          className="group inline-flex items-center gap-2 rounded-[8px] border border-[#DCDDD6] bg-white px-3.5 py-2 font-['Space_Grotesk'] text-[14px] font-semibold text-[#1B1C18] shadow-[0_1px_2px_rgba(27,28,24,0.04)] transition-all hover:border-[#C5C6BE] hover:bg-[#FAF9F5] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6] focus-visible:ring-offset-2"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5 text-[#5C5F5C] transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:text-[#1B1C18]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
          <span>Back to calls</span>
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-['Space_Grotesk'] text-[12px] font-bold uppercase tracking-[0.12em] text-[#9A8ABF]">Call record</p>
            <h1 className="mt-1 font-['Newsreader'] text-[36px] leading-[1.12] tracking-[-0.7px] text-[#1B1C18] sm:text-[42px]">{contactName}</h1>
            <p className="mt-2 font-['Space_Grotesk'] text-[14px] text-[#747878]">{formatPhoneNumber(call.phoneNumber) || "No phone number"} · {formatDate(call.startedAt)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone={outcomeTone}>{call.outcome.replaceAll("_", " ")}</Badge>
            {call.interestLevel ? <Badge tone={interestTone}>{call.interestLevel} interest</Badge> : null}
            {call.sentiment ? <Badge tone={call.sentiment === "positive" ? "green" : call.sentiment === "negative" ? "red" : "neutral"}>{call.sentiment} sentiment</Badge> : null}
          </div>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Call facts">
        <InfoCard label="Duration" value={formatDuration(call.durationSeconds)} />
        <InfoCard label="Attempt" value={`#${call.attemptNumber}`} />
        <InfoCard label="Credits charged" value={String(call.creditsCharged)} />
        <InfoCard label="Billing" value={call.isBillable ? "Billable call" : "Not billable"} />
      </section>

      {hasContactActions || hasPrimaryContactDetails || hasAdditionalContactDetails ? (
        <section className="rounded-[8px] border border-[#ECEBE5] bg-white p-4 sm:p-5" aria-label="Contact details">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18] sm:text-[16px]">Contact details</h2>
            {hasContactActions ? (
              <div className="flex flex-wrap gap-2">
                {phoneHref ? (
                  <a
                    href={`tel:${phoneHref}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-[6px] border border-[#E6E5DD] bg-[#FAF9F5] px-3 font-['Space_Grotesk'] text-[13px] font-semibold text-[#2E302B] transition-colors hover:bg-[#F1F0EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6]"
                  >
                    Call {formatPhoneNumber(call.phoneNumber) || call.phoneNumber}
                  </a>
                ) : null}
                {call.contact?.email ? (
                  <a
                    href={`mailto:${call.contact.email}`}
                    className="inline-flex min-h-11 max-w-full items-center justify-center break-all rounded-[6px] border border-[#E6E5DD] bg-[#FAF9F5] px-3 font-['Space_Grotesk'] text-[13px] font-semibold text-[#2E302B] transition-colors hover:bg-[#F1F0EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6]"
                  >
                    Email {call.contact.email}
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>

          {hasPrimaryContactDetails ? (
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <ContactDatum label="Company" value={call.contact?.companyName ?? null} />
              <ContactDatum label="Job title" value={call.contact?.jobTitle ?? null} />
              <ContactDatum label="Location" value={call.contact?.city ?? null} />
            </dl>
          ) : null}

          {hasAdditionalContactDetails ? (
            <details className="mt-3 border-t border-[#F0EFE9] pt-3">
              <summary className="min-h-11 cursor-pointer py-3 font-['Space_Grotesk'] text-[13px] font-semibold text-[#644ABB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6]">
                More contact information
              </summary>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <ContactDatum label="Department" value={call.contact?.department ?? null} />
                <ContactDatum label="Industry" value={call.contact?.industry ?? null} />
                <ContactDatum label="Lifecycle" value={call.contact?.lifecycleStage ?? null} />
                <ContactDatum label="Account tier" value={call.contact?.accountTier ?? null} />
                <ContactDatum label="Lead score" value={call.contact?.leadScore == null ? null : String(call.contact.leadScore)} />
                <ContactDatum label="Course / stream" value={call.contact?.courseOrStream ?? null} />
              </dl>
            </details>
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <div className="space-y-5">
          <section className="rounded-[8px] border border-[#ECEBE5] bg-white p-4 sm:p-5">
            <div className="mb-4">
              <h2 className="font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18] sm:text-[16px]">Call summary</h2>
              <p className="mt-1 font-['Space_Grotesk'] text-[13px] text-[#85877F]">Post-call summary and next-step signals.</p>
            </div>
            <p className="whitespace-pre-wrap font-['Space_Grotesk'] text-[14px] leading-6 text-[#444748]">{call.summary || "No summary is available for this call."}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {call.followUpRequested ? <Badge tone="purple">Follow-up requested</Badge> : <Badge>No follow-up requested</Badge>}
              {call.sentiment ? <Badge tone={call.sentiment === "positive" ? "green" : call.sentiment === "negative" ? "red" : "neutral"}>{call.sentiment} sentiment</Badge> : null}
              {call.interestLevel ? <Badge tone={interestTone}>{call.interestLevel} interest</Badge> : null}
            </div>
            {call.objectionsRaised.length > 0 ? (
              <div className="mt-5 border-t border-[#F0EFE9] pt-4">
                <h3 className="font-['Space_Grotesk'] text-[14px] font-semibold text-[#1B1C18]">Objections raised</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 font-['Space_Grotesk'] text-[13px] leading-5 text-[#747878]">
                  {call.objectionsRaised.map((objection, index) => <li key={`${index}-${objection}`}>{objection}</li>)}
                </ul>
              </div>
            ) : null}
          </section>

          <section aria-labelledby="conversation-heading" className="space-y-4">
            <div>
              <h2 id="conversation-heading" className="font-['Space_Grotesk'] text-[16px] font-semibold text-[#1B1C18] sm:text-[17px]">Conversation</h2>
              <p className="mt-1 font-['Space_Grotesk'] text-[13px] text-[#85877F]">Listen to the recording and follow along with the transcript.</p>
            </div>
            <CallRecordingPlayer
              callId={call.id}
              initialHasRecording={hasRecording}
              callEndedAt={call.endedAt || call.startedAt}
              callDurationSeconds={call.durationSeconds}
            />
            <section className="rounded-[8px] border border-[#ECEBE5] bg-white p-4 sm:p-5">
              <div className="mb-4">
                <h3 className="font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18] sm:text-[16px]">Transcript</h3>
                <p className="mt-1 font-['Space_Grotesk'] text-[13px] text-[#85877F]">Recorded conversation turns from the call.</p>
              </div>

              <CallTranscript key={call.id} callId={call.id} initialTranscript={call.initialTranscript} />
            </section>
            {whatsappPreviewEnabled && call.contactId && <CallWhatsAppFollowup callId={call.id} contactId={call.contactId} />}
            {smsEnabled && <CallMessagesPanel callId={call.id} contactId={call.contactId} phoneNumber={call.phoneNumber} />}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-[8px] border border-[#ECEBE5] bg-white p-4 sm:p-5">
            <h2 className="font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18] sm:text-[16px]">Campaign</h2>
            {call.campaign?.name ? (
              <>
                <p className="mt-3 font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18]">{call.campaign.name}</p>
                {call.campaign.type ? <p className="mt-1 font-['Space_Grotesk'] text-[12px] capitalize text-[#85877F]">{call.campaign.type.replaceAll("_", " ")}</p> : null}
                {call.campaign.primaryObjective ? <p className="mt-3 font-['Space_Grotesk'] text-[13px] leading-5 text-[#747878]">{call.campaign.primaryObjective}</p> : null}
              </>
            ) : (
              <p className="mt-3 font-['Space_Grotesk'] text-[13px] text-[#85877F]">This call is not linked to a campaign.</p>
            )}
          </section>

          <section className="rounded-[8px] border border-[#ECEBE5] bg-white p-4 sm:p-5">
            <h2 className="font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18] sm:text-[16px]">Usage & billing</h2>
            <div className="mt-4 space-y-3">
              <DetailRow label="Credits charged" value={`${call.creditsCharged} credits`} strong />
              <DetailRow label="Call duration" value={formatDuration(call.durationSeconds)} />
              <DetailRow label="Billing status" value={call.isBillable ? "Billable call" : "Not billable"} />
              <DetailRow label="Call outcome" value={call.outcome.replaceAll("_", " ")} />
            </div>
          </section>

          <section className="rounded-[8px] border border-[#ECEBE5] bg-white p-4 sm:p-5">
            <h2 className="font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18] sm:text-[16px]">Call metadata</h2>
            <div className="mt-4 space-y-3">
              <DetailRow label="Call ID" value={call.id} mono />
              <DetailRow label="Contact ID" value={call.contactId} mono />
              <DetailRow label="Campaign ID" value={call.campaignId} mono />
              <DetailRow label="Started" value={formatDate(call.startedAt)} />
              <DetailRow label="Ended" value={formatDate(call.endedAt)} />
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function DetailRow({
  label,
  value,
  strong = false,
  mono = false,
}: {
  label: string;
  value: string | null | undefined;
  strong?: boolean;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-3">
      <span className="shrink-0 font-['Space_Grotesk'] text-[12px] text-[#85877F]">{label}</span>
      <span className={`min-w-0 break-all text-right font-['Space_Grotesk'] ${strong ? "text-[14px] font-bold text-[#1B1C18]" : mono ? "text-[11px] text-[#747878]" : "text-[13px] text-[#444748]"} ${mono ? "font-mono" : ""}`}>
        {value || "—"}
      </span>
    </div>
  );
}

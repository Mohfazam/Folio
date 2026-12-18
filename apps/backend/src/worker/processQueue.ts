import { eq, lte, sql, and, asc, isNull, inArray, or } from "drizzle-orm";
import { db } from "../config/db.js";
import { callQueue, clients, contacts, messages, campaigns, businessProfiles, knowledgeBaseEntries } from "@repo/db";
import { env } from "../config/env.js";
import { getWorkspaceAgentRuntimeSettings, isFooliooSystemContact } from "../services/workspaceConfiguration.js";

/**
 * Concurrency Mutex: prevents duplicate simultaneous worker runs from
 * picking the same queue entries or exceeding client limits.
 */
let isProcessingQueue = false;
let rerunQueueRequested = false;
const QUEUE_RECOVERY_INTERVAL_MS = 60_000;
const ACTIVE_QUEUE_RECHECK_MS = 20_000;
const QUEUE_RERUN_DELAY_MS = 1_000;
// Pending work blocked by its schedule is retried occasionally without keeping compute continuously active.
const IDLE_PENDING_RECHECK_MS = 15 * 60 * 1000;
const QUEUE_ERROR_RETRY_MS = 60_000;
const MAX_TIMEOUT_MS = 2_147_483_647;
let lastQueueRecoveryAt = 0;
let queueWakeTimer: NodeJS.Timeout | null = null;

type PublicDemoScenario = "admissions" | "student-support" | "general-enquiry";

export function getPublicDemoScenarioSettings(
  scenario: string,
  language: string,
): { greeting: string; primaryObjective: string; guidance: string } {
  const normalizedScenario: PublicDemoScenario =
    scenario === "admissions" || scenario === "student-support" || scenario === "general-enquiry"
      ? scenario
      : "general-enquiry";

  const greetings: Record<PublicDemoScenario, Record<string, string>> = {
    admissions: {
      "en-IN": "Hello! This is Aarohi, your Foolioo AI admissions receptionist demo. I can show you how an institute assistant handles course, eligibility, fee and application enquiries. What would you like to ask about admissions?",
      "hi-IN": "Namaste! Main Aarohi hoon, Foolioo ki AI admissions receptionist demo. Main course, eligibility, fees aur application se jude sawaalon ko handle karne ka demo dikha sakti hoon. Aap admissions ke baare mein kya jaanna chahenge?",
      "te-IN": "Namaste! I am Aarohi, a Foolioo AI admissions receptionist demo. Courses, eligibility, fees, and applications gurinchi nenu ela help cheyyagalano chupistanu. Admissions gurinchi meeru emi adagalanukuntunnaru?",
      "ta-IN": "Vanakkam! Naan Aarohi, Foolioo AI admissions receptionist demo. Courses, eligibility, fees, applications patri epdi udavi seivadhai kaattukiren. Admissions patri enna kelvi kekka virumbugireergal?",
      "kn-IN": "Namaste! Naanu Aarohi, Foolioo AI admissions receptionist demo. Courses, eligibility, fees, matthu applications bagge nanu hege sahaya madabahudu antha torisuttene. Admissions bagge eeega enu kelabekagide?",
      "ml-IN": "Namaskaram! Njan Aarohi, Foolioo AI admissions receptionist demo. Courses, eligibility, fees, applications ennivaya curichulla queries ella handle cheyyunnathaanu njan kanjikkan pokunnath. Admissions curich njangalod enth anu chodhikkan ulla?",
    },
    "student-support": {
      "en-IN": "Hello! This is Aarohi, your Foolioo AI student-support receptionist demo. I can show you how an institute assistant handles timetable, campus service and student support questions. What do you need help with?",
      "hi-IN": "Namaste! Main Aarohi hoon, Foolioo ki AI student-support receptionist demo. Main timetable, campus services aur student support se jude sawaalon ko handle karne ka demo dikha sakti hoon. Aap kis madad ke baare mein puchna chahenge?",
      "te-IN": "Namaste! I am Aarohi, a Foolioo AI student-support receptionist demo. Timetable, campus services, and student questions ela handle cheyyagalano chupistanu. Meeru em help kosam adagalanukuntunnaru?",
      "ta-IN": "Vanakkam! Naan Aarohi, Foolioo AI student-support receptionist demo. Timetable, campus services mattum student kelvigalai epdi handle seivadhu endru kaattukiren. Ungalukku enna udavi thevai?",
      "kn-IN": "Namaste! Naanu Aarohi, Foolioo AI student-support receptionist demo. Timetable, campus services mattu student questions bagge nanu hege sahaya madabahudu antha torisuttene. Eeega ee vishayadalli enu kelabekagide?",
      "ml-IN": "Namaskaram! Njan Aarohi, Foolioo AI student-support receptionist demo. Timetable, campus services, student questions ennivaya curichulla sahayam kanjikkan pokunnath. Enthaanu sahayam theerum?",
    },
    "general-enquiry": {
      "en-IN": "Hello! This is Aarohi, your Foolioo AI institute receptionist demo. I can show you how I welcome a caller, understand their question and route it to the right department. What can I help you with today?",
      "hi-IN": "Namaste! Main Aarohi hoon, Foolioo ki AI institute receptionist demo. Main caller ko welcome karna, unka sawaal samajhna aur sahi department tak pahunchana ka demo dikha sakti hoon. Aaj aap kis baare mein puchna chahenge?",
      "te-IN": "Namaste! I am Aarohi, a Foolioo AI institute receptionist demo. I can show how a caller is welcomed, their question understood, and routed to the right department. Meeru emi help korukuntunnaru?",
      "ta-IN": "Vanakkam! Naan Aarohi, Foolioo AI institute receptionist demo. Caller-ai varaverthu, avarudaiya kelvi purindhu, sariyana department-kku valiyuruvadhai kaattukiren. Neengal enna kelvi kekka virumbugireergal?",
      "kn-IN": "Namaste! Naanu Aarohi, Foolioo AI institute receptionist demo. Caller ge marghadarshan, avara prashne aritha, sariyada department-ge route madodu antha torisuttene. Eeega enu kelabekagide?",
      "ml-IN": "Namaskaram! Njan Aarohi, Foolioo AI institute receptionist demo. Caller-e swagatham cheythu avarude chodyam manasilakki sariyana department-il ethikkunnath kanjikkanam. Enthanu chodhikkan ulla?",
    },
  };

  const settings: Record<PublicDemoScenario, { primaryObjective: string; guidance: string }> = {
    admissions: {
      primaryObjective: "Demonstrate a natural admissions front-desk conversation.",
      guidance:
        "Admissions scenario: act as an admissions front desk. Immediately ask which programme, course level or study area the caller is interested in. Ask follow-up questions about eligibility, application stage or fee concerns only as they arise. Give verified-style examples only if a fact is available in the supplied knowledge base; otherwise state that this is a fictional showcase and a real institute can connect its own course, fee and admission information. Never claim to represent a real XYZ college or invent that the caller is speaking to one.",
    },
    "student-support": {
      primaryObjective: "Demonstrate a natural student-services support conversation.",
      guidance:
        "Student support scenario: act as a student-services receptionist. Immediately ask whether the caller needs timetable, campus service, student record or general academic support. Clarify their exact need with one concise question at a time. State that schedule or account details can only be handled when a real institute connects verified student systems; never invent dates, rooms, balances or records.",
    },
    "general-enquiry": {
      primaryObjective: "Demonstrate a natural general institute reception conversation.",
      guidance:
        "General enquiry scenario: act as the institute's main reception desk. Immediately invite the caller to explain why they are calling, listen first, identify whether their need is admissions, student support or another department, and guide them with one concise question at a time. Do not claim access to real staff or institutional records.",
    },
  };

  const scenarioGreetings = greetings[normalizedScenario];
  const greeting = scenarioGreetings[language] || scenarioGreetings["en-IN"] || "";

  return {
    greeting,
    ...settings[normalizedScenario],
  };
}

function clearQueueWake(): void {
  if (queueWakeTimer) {
    clearTimeout(queueWakeTimer);
    queueWakeTimer = null;
  }
}

export function stopQueueScheduler(): void {
  clearQueueWake();
}

function scheduleQueueWake(delayMs: number): void {
  clearQueueWake();
  queueWakeTimer = setTimeout(() => {
    queueWakeTimer = null;
    void processNextEligibleCall().catch((err) => {
      console.error("[worker] Scheduled queue processing error:", err);
    });
  }, Math.max(1_000, Math.min(delayMs, MAX_TIMEOUT_MS)));
  queueWakeTimer.unref();
}

async function scheduleNextPendingQueueWake(): Promise<void> {
  const [nextPending] = await db
    .select({ scheduledFor: callQueue.scheduledFor })
    .from(callQueue)
    .where(eq(callQueue.status, "pending"))
    .orderBy(asc(callQueue.scheduledFor))
    .limit(1);

  if (!nextPending) return;

  const untilScheduled = nextPending.scheduledFor.getTime() - Date.now();
  scheduleQueueWake(untilScheduled > 0 ? untilScheduled : IDLE_PENDING_RECHECK_MS);
}

async function scheduleNextPendingQueueWakeSafely(): Promise<void> {
  try {
    await scheduleNextPendingQueueWake();
  } catch (err) {
    console.error("[worker] Failed to schedule next pending queue check:", err);
    scheduleQueueWake(IDLE_PENDING_RECHECK_MS);
  }
}

const systemCallQueueEntry = sql`${callQueue.campaignId} IS NULL AND EXISTS (
  SELECT 1 FROM ${contacts}
  WHERE ${contacts.id} = ${callQueue.contactId}
    AND ${contacts.clientId} = ${callQueue.clientId}
    AND ${contacts.customFields}->>'_fooliooSystem' IN ('test_call', 'public_demo')
)`;

/**
 * Extracts current time ("HH:MM:SS") and calendar date ("YYYY-MM-DD") in the client's timezone.
 */
export function getClientLocalTimeAndDate(timezone: string, instant = new Date()): { time: string; date: string } {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(instant);
    const year = parts.find((p) => p.type === "year")?.value || "1970";
    const month = parts.find((p) => p.type === "month")?.value || "01";
    const day = parts.find((p) => p.type === "day")?.value || "01";
    const hour = parts.find((p) => p.type === "hour")?.value || "00";
    const minute = parts.find((p) => p.type === "minute")?.value || "00";
    const second = parts.find((p) => p.type === "second")?.value || "00";
    return {
      date: `${year}-${month}-${day}`,
      time: `${hour}:${minute}:${second}`,
    };
  } catch {
    return {
      date: instant.toISOString().slice(0, 10),
      time: instant.toISOString().slice(11, 19),
    };
  }
}

/**
 * Normalizes time string to "HH:MM:SS".
 */
export function normalizeTime(t: string | null | undefined, fallback: string): string {
  if (!t) return fallback;
  const trimmed = t.trim();
  if (trimmed.length === 5) return `${trimmed}:00`;
  return trimmed;
}

/**
 * Checks if a normalized time string "HH:MM:SS" falls within a start–end window.
 */
export function isWithinCallingHours(currentTime: string, start: string | null, end: string | null): boolean {
  const s = normalizeTime(start, "09:00:00");
  const e = normalizeTime(end, "16:00:00");
  return currentTime >= s && currentTime <= e;
}

export function isCampaignWithinSchedule(metadata: unknown, localClock: string, instant = new Date()): boolean {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return false;
  const schedule = (metadata as Record<string, unknown>).campaignSchedule;
  if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) return false;
  const scheduleRecord = schedule as Record<string, unknown>;
  const startsAt = typeof scheduleRecord.startAt === "string" ? new Date(scheduleRecord.startAt).getTime() : 0;
  if (!Number.isFinite(startsAt) || instant.getTime() < startsAt) return false;

  // Manual campaign launches: once explicitly triggered by the user, allow immediate execution
  if (scheduleRecord.mode === "manual") {
    return true;
  }

  const dailyStart = typeof scheduleRecord.dailyStart === "string" ? scheduleRecord.dailyStart : "09:00";
  const dailyEnd = typeof scheduleRecord.dailyEnd === "string" ? scheduleRecord.dailyEnd : "18:00";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(dailyStart) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(dailyEnd)) return false;
  if (dailyStart >= dailyEnd) return false;
  return localClock >= `${dailyStart}:00` && localClock < `${dailyEnd}:00`;
}

export function isCallingHoursExemptSystemCall(campaignId: string | null, customFields: unknown): boolean {
  if (campaignId !== null || typeof customFields !== "object" || customFields === null || Array.isArray(customFields)) {
    return false;
  }
  const systemType = (customFields as Record<string, unknown>)._fooliooSystem;
  return systemType === "test_call" || systemType === "public_demo";
}

async function releaseDialReservation(
  queueEntryId: string,
  clientId: string,
  nextStatus: "pending" | "failed" = "pending",
  contactId?: string,
  contactStatus: "pending" | "invalid" = "pending",
) {
  await db.transaction(async (tx) => {
    const [released] = await tx
      .update(callQueue)
      .set({ status: nextStatus, reservedCredits: 0, updatedAt: new Date() })
      .where(and(eq(callQueue.id, queueEntryId), eq(callQueue.status, "in_progress")))
      .returning({ reservedCredits: callQueue.reservedCredits });

    if (released) {
      await tx
        .update(clients)
        .set({
          callsMadeToday: sql`greatest(0, ${clients.callsMadeToday} - 1)`,
          creditsReservedThisCycle: sql`greatest(0, ${clients.creditsReservedThisCycle} - ${released.reservedCredits})`,
          updatedAt: new Date(),
        })
        .where(eq(clients.id, clientId));

      if (contactId && nextStatus === "failed") {
        await tx
          .update(contacts)
          .set({ status: contactStatus, updatedAt: new Date() })
          .where(and(eq(contacts.id, contactId), eq(contacts.clientId, clientId)));
      }
    }
  });
}

async function recoverExpiredQueueClaims() {
  // Hard Plivo call limit is 15 minutes; claims older than 15m are abandoned
  const cutoff = new Date(Date.now() - 15 * 60 * 1000);
  const staleEntries = await db
    .select({ id: callQueue.id, clientId: callQueue.clientId, contactId: callQueue.contactId })
    .from(callQueue)
    .where(and(eq(callQueue.status, "in_progress"), lte(callQueue.updatedAt, cutoff)))
    .limit(100);

  for (const entry of staleEntries) {
    await db.transaction(async (tx) => {
      const [released] = await tx
        .update(callQueue)
        .set({ status: "failed", reservedCredits: 0, updatedAt: new Date() })
        .where(and(
          eq(callQueue.id, entry.id),
          eq(callQueue.status, "in_progress"),
          lte(callQueue.updatedAt, cutoff),
        ))
        .returning({ reservedCredits: callQueue.reservedCredits });

      if (released) {
        await tx
          .update(clients)
          .set({
            callsMadeToday: sql`greatest(0, ${clients.callsMadeToday} - 1)`,
            creditsReservedThisCycle: sql`greatest(0, ${clients.creditsReservedThisCycle} - ${released.reservedCredits})`,
            updatedAt: new Date(),
          })
          .where(eq(clients.id, entry.clientId));
        await tx
          .update(contacts)
          .set({ status: "pending", updatedAt: new Date() })
          .where(and(
            eq(contacts.id, entry.contactId),
            eq(contacts.clientId, entry.clientId),
            eq(contacts.optOut, false),
          ));
        console.warn(`[worker] Recovered stale queue entry ${entry.id}`);
      }
    });
  }

  // Self-heal ghost credit reservations:
  // Reconcile clients whose creditsReservedThisCycle doesn't match active in_progress queue entries
  try {
    await db.transaction(async tx => {
      // Serialize with WhatsApp reserve/settle before taking the count snapshot.
      const previewClient = process.env.WHATSAPP_PREVIEW_CLIENT_ID;
      if (previewClient) await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, previewClient)).for("update");
    await tx.execute(sql`
      UPDATE ${clients} c
      SET "credits_reserved_this_cycle" = COALESCE((
        SELECT SUM("reserved_credits")::int
        FROM ${callQueue} q
        WHERE q."client_id" = c."id" AND q."status" = 'in_progress'
      ), 0) + (SELECT count(*)::int FROM ${messages} m WHERE m.client_id = c.id AND m.channel = 'whatsapp' AND m.status = 'sending' AND m.metadata->>'whatsappReservation' = 'true')
      WHERE c."credits_reserved_this_cycle" != COALESCE((
          SELECT SUM("reserved_credits")::int
          FROM ${callQueue} q
          WHERE q."client_id" = c."id" AND q."status" = 'in_progress'
        ), 0) + (SELECT count(*)::int FROM ${messages} m WHERE m.client_id = c.id AND m.channel = 'whatsapp' AND m.status = 'sending' AND m.metadata->>'whatsappReservation' = 'true')
    `);
    });
  } catch (reconcileErr) {
    console.warn("[worker] Ghost credit reservation reconciliation notice:", reconcileErr);
  }
}

async function recoverQueueClaimsIfDue() {
  const now = Date.now();
  if (now - lastQueueRecoveryAt < QUEUE_RECOVERY_INTERVAL_MS) return;

  await recoverExpiredQueueClaims();
  lastQueueRecoveryAt = now;
}

export interface ProcessQueueResult {
  action: "dialed" | "no_eligible_calls" | "dial_failed" | "already_running";
  contactId?: string;
  clientId?: string;
  queueEntryId?: string;
  error?: string;
}

/**
 * processNextEligibleCall()
 *
 * Core queue worker function.
 * Thread-safe with single-flight mutex.
 */
export async function processNextEligibleCall(): Promise<ProcessQueueResult> {
  if (isProcessingQueue) {
    rerunQueueRequested = true;
    return { action: "already_running" };
  }

  const callingSecret = process.env.CALLING_SERVICE_SECRET?.trim();
  const webhookSecret = process.env.WEBHOOK_SECRET?.trim();
  if (!callingSecret || !webhookSecret) {
    const error = "CALLING_SERVICE_SECRET and WEBHOOK_SECRET must be configured before dialing";
    console.error(`[worker] ${error}`);
    return { action: "dial_failed", error };
  }

  clearQueueWake();
  isProcessingQueue = true;

  try {
    await recoverQueueClaimsIfDue();

    // Include system calls queued before test/demo calls were made independent of calling hours.
    const pendingEntries = await db
      .select({
        clientId: callQueue.clientId,
      })
      .from(callQueue)
      .where(
        and(
          eq(callQueue.status, "pending"),
          or(lte(callQueue.scheduledFor, new Date()), systemCallQueueEntry)
        )
      )
      .groupBy(callQueue.clientId);

    if (pendingEntries.length === 0) {
      await scheduleNextPendingQueueWakeSafely();
      return { action: "no_eligible_calls" };
    }

    // Check each client for eligibility
    for (const entry of pendingEntries) {
      const [client] = await db
        .select()
        .from(clients)
        .where(eq(clients.id, entry.clientId))
        .limit(1);

      if (!client) continue;
      if (client.status === "paused" || client.status === "suspended") continue;

      const clientLocal = getClientLocalTimeAndDate(client.timezone);
      const clientLocalDay = new Date(`${clientLocal.date}T00:00:00`).getDay();
      const isWeekend = clientLocalDay === 0 || clientLocalDay === 6;

      // ── Check 1: Reset callsMadeToday if calendar date changed ────
      const resetDate = client.callsMadeTodayResetAt
        ? getClientLocalTimeAndDate(client.timezone, client.callsMadeTodayResetAt).date
        : undefined;
      if (resetDate !== clientLocal.date) {
        const resetPredicate = client.callsMadeTodayResetAt
          ? eq(clients.callsMadeTodayResetAt, client.callsMadeTodayResetAt)
          : isNull(clients.callsMadeTodayResetAt);
        const [resetClient] = await db
          .update(clients)
          .set({
            callsMadeToday: 0,
            callsMadeTodayResetAt: new Date(),
            updatedAt: new Date(),
          })
          .where(and(eq(clients.id, client.id), resetPredicate))
          .returning({ id: clients.id });

        if (resetClient) {
          client.callsMadeToday = 0;
        } else {
          const [latestClient] = await db
            .select()
            .from(clients)
            .where(eq(clients.id, client.id))
            .limit(1);
          if (!latestClient) continue;
          Object.assign(client, latestClient);
        }
      }

      const withinCallingHours = isWithinCallingHours(clientLocal.time, client.callingHoursStart, client.callingHoursEnd);
      const activeCampaignRows = await db.select({ id: campaigns.id, metadata: campaigns.metadata })
        .from(campaigns).where(and(eq(campaigns.clientId, client.id), eq(campaigns.status, "active")));
      const campaignIdsWithinWindow = activeCampaignRows.flatMap((campaign) => {
        const metadata = campaign.metadata && typeof campaign.metadata === "object" && !Array.isArray(campaign.metadata)
          ? campaign.metadata as Record<string, unknown> : {};
        const schedule = metadata.campaignSchedule && typeof metadata.campaignSchedule === "object" && !Array.isArray(metadata.campaignSchedule)
          ? metadata.campaignSchedule as Record<string, unknown> : null;
        if (!schedule) {
          return withinCallingHours ? [campaign.id] : [];
        }
        return isCampaignWithinSchedule(metadata, clientLocal.time) ? [campaign.id] : [];
      });

      // ── Check 3: Daily call cap ────────────────────────────────
      if (client.callsMadeToday >= client.maxCallsPerDay) {
        console.log(`[worker] 📊 Client ${client.id.slice(0, 8)} at daily cap (${client.callsMadeToday}/${client.maxCallsPerDay})`);
        continue;
      }

      // ── Check 4: Credit allowance ──────────────────────────────
      if (client.creditsUsedThisCycle + client.creditsReservedThisCycle >= client.monthlyCreditsAllowance) {
        console.log(`[worker] 💳 Client ${client.id.slice(0, 8)} exhausted credits (${client.creditsUsedThisCycle}+${client.creditsReservedThisCycle}/${client.monthlyCreditsAllowance})`);
        continue;
      }

      // ── All checks passed — pick the highest priority & oldest pending entry ──
      // On weekends, manual campaign launches and system calls (test/demo)
      // are allowed. Scheduled automated batch campaigns respect weekend restrictions.
      const hasManualCampaign = activeCampaignRows.some((c) => {
        const metadata = c.metadata && typeof c.metadata === "object" && !Array.isArray(c.metadata) ? (c.metadata as Record<string, unknown>) : null;
        const schedule = metadata?.campaignSchedule && typeof metadata.campaignSchedule === "object" && !Array.isArray(metadata.campaignSchedule)
          ? (metadata.campaignSchedule as Record<string, unknown>)
          : null;
        return schedule?.mode === "manual";
      });
      const campaignCallsAllowed = !isWeekend || hasManualCampaign;
      const [queueEntry] = await db
        .select()
        .from(callQueue)
        .where(
          and(
            eq(callQueue.clientId, client.id),
            eq(callQueue.status, "pending"),
            or(
              and(
                campaignCallsAllowed
                  ? inArray(callQueue.campaignId, campaignIdsWithinWindow.length ? campaignIdsWithinWindow : ["00000000-0000-0000-0000-000000000000"])
                  : sql`FALSE`,
                lte(callQueue.scheduledFor, new Date())
              ),
              systemCallQueueEntry,
            )
          )
        )
        .orderBy(asc(callQueue.scheduledFor), sql`${callQueue.priority} DESC`, asc(callQueue.createdAt))
        .limit(1);

      if (!queueEntry) continue;

      // Fetch the contact
      const [contact] = await db
        .select()
        .from(contacts)
        .where(and(eq(contacts.id, queueEntry.contactId), eq(contacts.clientId, client.id)))
        .limit(1);

      if (!contact) {
        console.warn(`[worker] Contact ${queueEntry.contactId} not found for queue entry ${queueEntry.id}`);
        await db
          .update(callQueue)
          .set({ status: "failed", updatedAt: new Date() })
          .where(eq(callQueue.id, queueEntry.id));
        continue;
      }
      if (contact.optOut || contact.status === "do_not_call" || contact.status === "invalid") {
        await db
          .update(callQueue)
          .set({ status: "failed", updatedAt: new Date() })
          .where(and(eq(callQueue.id, queueEntry.id), eq(callQueue.status, "pending")));
        continue;
      }

      const systemContact = isFooliooSystemContact(contact.customFields);
      const contactCustomFields = contact.customFields && typeof contact.customFields === "object"
        ? contact.customFields as Record<string, unknown>
        : {};
      const isPublicDemo = contactCustomFields._fooliooSystem === "public_demo";
      const isTestCall = queueEntry.campaignId === null && systemContact;
      // campaign_id=NULL is reserved for isolated Foolioo system calls: dashboard
      // test calls and the fixed public showcase demo. Never let arbitrary unlinked
      // queue rows become live outbound calls.
      if ((queueEntry.campaignId === null && !isTestCall) || (queueEntry.campaignId !== null && isFooliooSystemContact(contact.customFields))) {
        console.error(`[worker] Rejecting unsupported queue/contact combination for ${queueEntry.id}`);
        await db.update(callQueue)
          .set({ status: "failed", updatedAt: new Date() })
          .where(and(eq(callQueue.id, queueEntry.id), eq(callQueue.status, "pending")));
        continue;
      }

      let agentRuntimeSettings = await getWorkspaceAgentRuntimeSettings(client.id);
      if (isPublicDemo && agentRuntimeSettings) {
        const requestedLanguage = typeof contactCustomFields.publicDemoLanguage === "string"
          ? contactCustomFields.publicDemoLanguage
          : agentRuntimeSettings.language;
        const publicDemoScenario = typeof contactCustomFields.publicDemoScenario === "string"
          ? contactCustomFields.publicDemoScenario
          : "general-enquiry";
        const scenarioSettings = getPublicDemoScenarioSettings(publicDemoScenario, requestedLanguage);
        agentRuntimeSettings = {
          ...agentRuntimeSettings,
          language: requestedLanguage,
          greeting: scenarioSettings.greeting,
          primaryObjective: scenarioSettings.primaryObjective,
        };
      }
      if (isTestCall && !agentRuntimeSettings) {
        console.error(`[worker] Test call ${queueEntry.id} has no saved agent runtime settings; rejecting it.`);
        await db.update(callQueue)
          .set({ status: "failed", updatedAt: new Date() })
          .where(and(eq(callQueue.id, queueEntry.id), eq(callQueue.status, "pending")));
        continue;
      }

      let campaignMaxDurationSeconds = isTestCall ? 120 : 300;
      if (queueEntry.campaignId) {
        const [campaign] = await db
          .select({ status: campaigns.status, maxDurationSeconds: campaigns.maxDurationSeconds })
          .from(campaigns)
          .where(and(eq(campaigns.id, queueEntry.campaignId), eq(campaigns.clientId, client.id)))
          .limit(1);
        if (!campaign || campaign.status !== "active") {
          await db
            .update(callQueue)
            .set({ status: "failed", updatedAt: new Date() })
            .where(and(eq(callQueue.id, queueEntry.id), eq(callQueue.status, "pending")));
          continue;
        }
        campaignMaxDurationSeconds = campaign.maxDurationSeconds ?? 300;
      } else if (!isTestCall) {
        await db
          .update(callQueue)
          .set({ status: "failed", updatedAt: new Date() })
          .where(and(eq(callQueue.id, queueEntry.id), eq(callQueue.status, "pending")));
        continue;
      }

      // Test calls use a bounded two-minute cap and reserve quota exactly like
      // campaign calls. The completion webhook charges actual connected time.
      const reservedCredits = Math.max(1, Math.ceil(campaignMaxDurationSeconds / 10));
      const claimed = await db.transaction(async (tx) => {
        const [claimedQueueEntry] = await tx
          .update(callQueue)
          .set({ status: "in_progress", reservedCredits, updatedAt: new Date() })
          .where(and(eq(callQueue.id, queueEntry.id), eq(callQueue.status, "pending")))
          .returning({ id: callQueue.id });
        if (!claimedQueueEntry) return false;

        const [reservedClient] = await tx
          .update(clients)
          .set({
            callsMadeToday: sql`${clients.callsMadeToday} + 1`,
            creditsReservedThisCycle: sql`${clients.creditsReservedThisCycle} + ${reservedCredits}`,
            updatedAt: new Date(),
          })
          .where(and(
            eq(clients.id, client.id),
            inArray(clients.status, ["trialing", "active"]),
            sql`${clients.callsMadeToday} < ${clients.maxCallsPerDay}`,
            sql`${clients.creditsUsedThisCycle} + ${clients.creditsReservedThisCycle} + ${reservedCredits} <= ${clients.monthlyCreditsAllowance}`,
          ))
          .returning({ id: clients.id });

        if (!reservedClient) {
          await tx
            .update(callQueue)
            .set({ status: "pending", reservedCredits: 0, updatedAt: new Date() })
            .where(and(eq(callQueue.id, queueEntry.id), eq(callQueue.status, "in_progress")));
          return false;
        }

        return true;
      });
      if (!claimed) continue;

      // ── Fetch business profile, campaign, and knowledge base ────
      let businessProfile: Record<string, unknown> | undefined;
      let campaign: Record<string, unknown> | undefined;

      const [bp] = await db
        .select()
        .from(businessProfiles)
        .where(eq(businessProfiles.clientId, client.id))
        .limit(1);

      if (bp) {
        businessProfile = {
          displayName: bp.displayName,
          industry: bp.industry,
          tagline: bp.tagline,
          description: bp.description,
          website: bp.website,
          address: bp.address,
          operatingHours: bp.operatingHours,
          supportPhone: bp.supportPhone,
          catalogOfferings: bp.catalogOfferings,
          toneOfVoice: agentRuntimeSettings?.tone ?? bp.toneOfVoice,
          aiPersonaName: agentRuntimeSettings?.agentName ?? bp.aiPersonaName,
          guardrails: agentRuntimeSettings?.guardrails ?? bp.guardrails,
          keyDifferentiators: bp.keyDifferentiators,
          complianceNotes: agentRuntimeSettings?.complianceNotes ?? bp.complianceNotes,
          // Provider-independent voice instructions are included for calling
          // runtimes that build their prompt from the business context.
          voiceId: agentRuntimeSettings?.voiceId ?? undefined,
          language: agentRuntimeSettings?.language,
          speechRate: agentRuntimeSettings?.speechRate,
          greeting: agentRuntimeSettings?.greeting,
          primaryObjective: agentRuntimeSettings?.primaryObjective,
          handoffInstructions: agentRuntimeSettings?.handoffInstructions,
          pronunciationNotes: agentRuntimeSettings?.pronunciationNotes,
        };
      }

      if (queueEntry.campaignId) {
        const [camp] = await db
          .select()
          .from(campaigns)
          .where(eq(campaigns.id, queueEntry.campaignId))
          .limit(1);

        if (camp) {
          campaign = {
            name: camp.name,
            type: camp.type,
            primaryObjective: camp.primaryObjective,
            callOpeningHook: camp.callOpeningHook,
            keyTalkingPoints: camp.keyTalkingPoints,
            objectionHandlers: camp.objectionHandlers,
            callToAction: camp.callToAction,
            fallbackOffer: camp.fallbackOffer,
            targetAudience: camp.targetAudience,
            language: camp.language,
          };
        }
      }

      // Universal Cross-Industry Contact Context
      const contactContext = {
        fullName: contact.fullName,
        secondaryName: contact.secondaryName,
        phoneNumber: contact.phoneNumber,
        email: contact.email,
        companyName: contact.companyName,
        jobTitle: contact.jobTitle,
        department: contact.department,
        industry: contact.industry,
        city: contact.city,
        state: contact.state,
        country: contact.country,
        timezone: contact.timezone,
        leadScore: contact.leadScore,
        lifecycleStage: contact.lifecycleStage,
        accountTier: contact.accountTier,
        tags: contact.tags,
        parentName: contact.parentName,
        studentName: contact.studentName,
        courseOrStream: contact.courseOrStream,
        contextData: contact.contextData,
        customFields: contact.customFields,
      };

      // Fetch active Knowledge Base entries (prioritized)
      const kbEntries = await db
        .select({
          id: knowledgeBaseEntries.id,
          type: knowledgeBaseEntries.type,
          title: knowledgeBaseEntries.title,
          category: knowledgeBaseEntries.category,
          question: knowledgeBaseEntries.question,
          content: knowledgeBaseEntries.content,
          tags: knowledgeBaseEntries.tags,
          metadata: knowledgeBaseEntries.metadata,
          priority: knowledgeBaseEntries.priority,
          targetPersonas: knowledgeBaseEntries.targetPersonas,
        })
        .from(knowledgeBaseEntries)
        .where(
          and(
            eq(knowledgeBaseEntries.clientId, client.id),
            eq(knowledgeBaseEntries.isActive, true)
          )
        )
        .orderBy(sql`${knowledgeBaseEntries.priority} DESC`, sql`${knowledgeBaseEntries.updatedAt} DESC`)
        .limit(40);

      // Build the request body matching /calling's dialRoute expectations
      const dialBody: Record<string, unknown> = {
        phoneNumber: contact.phoneNumber,
        clientId: client.id,
        contactId: contact.id,
        queueEntryId: queueEntry.id,
        maxDurationSeconds: campaignMaxDurationSeconds,
        recordCall: !isPublicDemo,
      };

      if (queueEntry.campaignId) {
        dialBody.campaignId = queueEntry.campaignId;
      }

      const publicDemoScenario = typeof contactCustomFields.publicDemoScenario === "string"
        ? contactCustomFields.publicDemoScenario
        : "general-enquiry";
      const requestedLanguage = typeof contactCustomFields.publicDemoLanguage === "string"
        ? contactCustomFields.publicDemoLanguage
        : "en-IN";
      const scenarioSettings = getPublicDemoScenarioSettings(publicDemoScenario, requestedLanguage);
      const publicDemoInstructions = isPublicDemo
        ? [
            "This is a public Foolioo product demonstration requested by the person receiving this call.",
            "Identify yourself clearly as an AI receptionist in a Foolioo live demo. Do not impersonate a real institute or claim to represent a real school or college.",
            "Demonstrate a realistic, warm, capable educational-institute receptionist conversation. Do not invent course names, fees, eligibility rules, deadlines, locations, or institutional facts. If asked for specifics that are not in the supplied context, say this is a showcase environment and explain that a real institution can connect its own verified information.",
            "Keep the conversation focused, concise, helpful and natural. Invite the recipient to ask a question, handle interruptions politely, and end courteously when they are done.",
            scenarioSettings.guidance,
          ].join("\n")
        : undefined;

      dialBody.context = {
        business: businessProfile,
        campaign,
        contact: contactContext,
        knowledgeBase: kbEntries.length > 0 ? kbEntries : undefined,
        // The calling service can apply these settings to its voice/LLM runtime.
        // Existing business fields remain for backward compatibility.
        agentSettings: agentRuntimeSettings,
        workspaceTimezone: client.timezone || "Asia/Kolkata",
        isTestCall,
        isPublicDemo,
        additionalInstructions: publicDemoInstructions,
      };

      const callingUrl = `${env.callingServiceUrl.replace(/\/$/, "")}/dial`;

      try {
        console.log(
          isPublicDemo
            ? `[worker] 📞 Dialing public demo visitor for showcase client ${client.id.slice(0, 8)}...`
            : `[worker] 📞 Dialing ${contact.fullName || "contact"} (${contact.phoneNumber}) for client ${client.id.slice(0, 8)}...`
        );

        const dialResponse = await fetch(callingUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${callingSecret}`,
          },
          body: JSON.stringify(dialBody),
          signal: AbortSignal.timeout(15000),
        });

        if (!dialResponse.ok) {
          const errorText = await dialResponse.text().catch(() => "");
          console.error(`[worker] ❌ Dial request failed (${dialResponse.status}): ${errorText}`);

          const outcomeIsAmbiguous =
            dialResponse.status >= 500 ||
            dialResponse.status === 409 ||
            dialResponse.status === 429;
          if (dialResponse.status === 400 || dialResponse.status === 404 || dialResponse.status === 422) {
            const invalidPhone = /INVALID_PHONE_NUMBER|Invalid phone number format/i.test(errorText);
            await releaseDialReservation(
              queueEntry.id,
              client.id,
              "failed",
              contact.id,
              invalidPhone ? "invalid" : "pending",
            );
          } else if (!outcomeIsAmbiguous) {
            await releaseDialReservation(queueEntry.id, client.id, isTestCall ? "failed" : "pending", contact.id);
          } else {
            console.error(
              `[worker] Dial outcome for queue entry ${queueEntry.id} is ambiguous; retaining its claim to avoid an immediate duplicate call`,
            );
          }

          scheduleQueueWake(ACTIVE_QUEUE_RECHECK_MS);
          return {
            action: "dial_failed",
            contactId: contact.id,
            clientId: client.id,
            queueEntryId: queueEntry.id,
            error: `Calling service returned ${dialResponse.status}: ${errorText}`,
          };
        }

        const dialResult = await dialResponse.json().catch(() => ({}));
        console.log(`[worker] ✅ Dial initiated:`, dialResult);
        scheduleQueueWake(ACTIVE_QUEUE_RECHECK_MS);

        return {
          action: "dialed",
          contactId: contact.id,
          clientId: client.id,
          queueEntryId: queueEntry.id,
        };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[worker] ❌ Failed to reach calling service at ${callingUrl}:`, message);
        console.error(
          `[worker] Dial outcome for queue entry ${queueEntry.id} is unknown; retaining its claim to avoid an immediate duplicate call`,
        );

        scheduleQueueWake(ACTIVE_QUEUE_RECHECK_MS);
        return {
          action: "dial_failed",
          contactId: contact.id,
          clientId: client.id,
          queueEntryId: queueEntry.id,
          error: `Could not reach calling service: ${message}`,
        };
      }
    }

    await scheduleNextPendingQueueWakeSafely();
    return { action: "no_eligible_calls" };
  } catch (err) {
    scheduleQueueWake(QUEUE_ERROR_RETRY_MS);
    throw err;
  } finally {
    isProcessingQueue = false;
    if (rerunQueueRequested) {
      rerunQueueRequested = false;
      scheduleQueueWake(QUEUE_RERUN_DELAY_MS);
    }
  }
}

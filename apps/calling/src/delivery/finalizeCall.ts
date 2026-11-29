import { activeCallRegistry, type ActiveCallRecord } from "../session/ActiveCallRegistry.js";
import { dispatchCallCompleted } from "./callDelivery.js";
import { metricsCollector } from "../monitoring/metricsCollector.js";
import type { CallStatus } from "../types/callTypes.js";

export interface FinalizeCallOptions {
  durationSeconds?: number;
  hangupCause?: string;
  recordingUrl?: string;
}

/**
 * Dispatches metrics and post-call webhook delivery for an already-ended call record.
 */
export async function dispatchEndedRecord(
  record: ActiveCallRecord,
  options?: FinalizeCallOptions
): Promise<void> {
  const status = record.sessionState.status ?? "completed";
  const durSec = options?.durationSeconds ?? record.sessionState.durationSeconds ?? 0;

  metricsCollector.recordCallEnded(
    status,
    durSec,
    options?.hangupCause,
    record.requestId,
    record.phoneNumber,
    record.sessionState.transcript.length
  );

  if (options?.recordingUrl) {
    record.sessionState.setRecording({
      available: true,
      storageKey: options.recordingUrl,
      durationSeconds: durSec || undefined,
      mimeType: "audio/mp3",
    });
  }

  await dispatchCallCompleted(record.sessionState);
}

/**
 * Single idempotent call-finalization path used by hangup webhooks,
 * graceful shutdown, and stale-call sweeps.
 */
export async function finalizeCall(
  identifier: string,
  status: CallStatus,
  reason: string,
  options?: FinalizeCallOptions
): Promise<ActiveCallRecord | undefined> {
  const record = activeCallRegistry.markEnded(identifier, status, reason);
  if (!record) return undefined;

  await dispatchEndedRecord(record, options);
  return record;
}

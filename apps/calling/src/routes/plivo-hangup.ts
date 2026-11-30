import type { Request, Response } from "express";
import { finalizeCall } from "../delivery/finalizeCall.js";
import type { CallStatus } from "../types/callTypes.js";

function mapHangupCauseToStatus(cause?: string, callStatus?: string): CallStatus {
  const c = (cause ?? "").toLowerCase();
  const s = (callStatus ?? "").toLowerCase();

  if (c.includes("busy") || s.includes("busy")) return "no_answer";
  if (c.includes("no answer") || s.includes("no-answer") || s.includes("timeout")) return "no_answer";
  if (c.includes("cancel") || c.includes("rejected")) return "failed";
  if (c.includes("normal") || s === "completed") return "completed";
  return "completed";
}

export function plivoHangupRoute(req: Request, res: Response) {
  const data = { ...req.query, ...req.body };
  const callUuid = (data.CallUUID as string) || (data.call_uuid as string) || "";
  const hangupCause = (data.HangupCause as string) || (data.hangup_cause as string) || "";
  const callStatus = (data.CallStatus as string) || (data.call_status as string) || "";
  const duration = (data.Duration as string) || (data.duration as string) || "0";
  const recordingUrl = (data.RecordingUrl as string) || (data.recording_url as string) || "";

  console.log(`[plivo-hangup] 📴 Call hangup received: CallUUID=${callUuid}, Status=${callStatus}, Cause=${hangupCause}, Duration=${duration}s`);

  if (callUuid) {
    const status = mapHangupCauseToStatus(hangupCause, callStatus);
    const durSec = parseInt(duration, 10) || 0;
    void finalizeCall(callUuid, status, hangupCause || "Hangup received from Plivo", {
      durationSeconds: durSec,
      hangupCause,
      recordingUrl: recordingUrl || undefined,
    })
      .then((record) => {
        if (record) {
          console.log(`[plivo-hangup] 🏁 Call ${callUuid} finalized with status "${status}"`);
        } else {
          console.log(`[plivo-hangup] ℹ️ Ignoring duplicate/unknown hangup for CallUUID=${callUuid}`);
        }
      })
      .catch((err) => {
        console.error(`[plivo-hangup] Post-call delivery error:`, err?.message ?? err);
      });
  }

  res.status(200).send("OK");
}

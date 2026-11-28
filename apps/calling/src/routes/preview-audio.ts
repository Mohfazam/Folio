import { Router, type Request, type Response, type Router as RouterType } from "express";
import { convertTextToSpeechWideband } from "../providers/sarvam/tts.js";

export const previewAudioRouter: RouterType = Router();

/**
 * GET /api/preview/audio
 * Generates and streams 24kHz wideband audio (WAV) directly to the browser
 * for high-fidelity web showcase playback.
 */
previewAudioRouter.get("/preview/audio", async (req: Request, res: Response) => {
  try {
    const text = (req.query.text as string)?.trim();
    const speaker = (req.query.speaker as string) || "priya";
    const languageCode = (req.query.language as string) || "en-IN";

    if (!text) {
      return res.status(400).json({ ok: false, error: "Missing text query parameter" });
    }

    if (text.length > 500) {
      return res.status(400).json({ ok: false, error: "Text exceeds maximum preview length of 500 characters" });
    }

    const wavBuffer = await convertTextToSpeechWideband(text, {
      speaker,
      languageCode,
    });

    res.set({
      "Content-Type": "audio/wav",
      "Content-Length": wavBuffer.length.toString(),
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    });

    return res.end(wavBuffer);
  } catch (err: unknown) {
    console.error("[preview/audio] Failed to synthesize wideband audio:", err);
    return res.status(500).json({ ok: false, error: "Audio synthesis failed" });
  }
});

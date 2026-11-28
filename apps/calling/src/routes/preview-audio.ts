import { Router, type Request, type Response, type Router as RouterType } from "express";
import { convertTextToSpeechWideband } from "../providers/sarvam/tts.js";
import { isSarvamBulbulV3Speaker } from "../providers/sarvam/voices.js";

export const previewAudioRouter: RouterType = Router();

/**
 * GET /api/preview/audio
 * Generates and streams 24kHz wideband audio (WAV) directly to the browser
 * for high-fidelity web showcase playback.
 */
previewAudioRouter.get("/preview/audio", async (req: Request, res: Response) => {
  try {
    const text = (req.query.text as string)?.trim();
    const rawSpeaker = (req.query.speaker as string)?.trim();
    const speaker = isSarvamBulbulV3Speaker(rawSpeaker) ? rawSpeaker : "priya";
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
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    });

    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0] || "0", 10);
      const end = parts[1] ? parseInt(parts[1], 10) : wavBuffer.length - 1;
      const chunkSize = end - start + 1;
      const sliced = wavBuffer.subarray(start, end + 1);

      res.status(206);
      res.set({
        "Content-Range": `bytes ${start}-${end}/${wavBuffer.length}`,
        "Content-Length": chunkSize.toString(),
      });
      return res.end(sliced);
    }

    res.set({
      "Content-Length": wavBuffer.length.toString(),
    });

    return res.end(wavBuffer);
  } catch (err: unknown) {
    console.error("[preview/audio] Failed to synthesize wideband audio:", err);
    return res.status(500).json({ ok: false, error: "Audio synthesis failed" });
  }
});

/**
 * GET /api/preview/samples
 * Returns list of pre-configured sample phrases with their wideband preview URLs.
 */
previewAudioRouter.get("/preview/samples", (_req: Request, res: Response) => {
  const samples = [
    {
      id: "hero-intro-hi",
      label: "Hero Voice - Hinglish Intro",
      language: "hi-IN",
      speaker: "priya",
      text: "Namaste! Main Foolioo se Aarohi bol rahi hoon. Kaise hain aap?",
      audioUrl:
        "/api/preview/audio?text=" +
        encodeURIComponent("Namaste! Main Foolioo se Aarohi bol rahi hoon. Kaise hain aap?") +
        "&language=hi-IN&speaker=priya",
    },
    {
      id: "hero-intro-en",
      label: "Hero Voice - English Intro",
      language: "en-IN",
      speaker: "priya",
      text: "Hello! This is Aarohi from Foolioo. Can you hear me okay?",
      audioUrl:
        "/api/preview/audio?text=" +
        encodeURIComponent("Hello! This is Aarohi from Foolioo. Can you hear me okay?") +
        "&language=en-IN&speaker=priya",
    },
    {
      id: "hero-confirmation",
      label: "Hero Voice - Crisp Confirmation",
      language: "hi-IN",
      speaker: "priya",
      text: "Haan bilkul, main details WhatsApp par bhej deti hoon.",
      audioUrl:
        "/api/preview/audio?text=" +
        encodeURIComponent("Haan bilkul, main details WhatsApp par bhej deti hoon.") +
        "&language=hi-IN&speaker=priya",
    },
  ];

  return res.json({ ok: true, samples });
});

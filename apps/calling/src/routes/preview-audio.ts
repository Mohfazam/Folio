import { Router, type Request, type Response, type Router as RouterType } from "express";
import { convertTextToSpeechWideband } from "../providers/sarvam/tts.js";

export const previewAudioRouter: RouterType = Router();

interface PreviewSample {
  id: string;
  label: string;
  language: string;
  speaker: string;
  text: string;
}

const PREVIEW_SAMPLES: readonly PreviewSample[] = [
  {
    id: "demo-admissions-en",
    label: "Demo - Admissions English",
    language: "en-IN",
    speaker: "priya",
    text: "Hello! This is Aarohi, your admissions receptionist demo. I can help you explore courses, eligibility, application steps, and fee questions.",
  },
  {
    id: "demo-admissions-hi",
    label: "Demo - Admissions Hindi",
    language: "hi-IN",
    speaker: "priya",
    text: "Namaste! Main Aarohi hoon, aapki admissions receptionist demo. Main courses, eligibility, application aur fees ke sawaalon mein madad kar sakti hoon.",
  },
  {
    id: "demo-student-support-en",
    label: "Demo - Student Support English",
    language: "en-IN",
    speaker: "priya",
    text: "Hello! This is Aarohi, your student support receptionist demo. I can help you explore timetable, campus service, and student assistance enquiries.",
  },
  {
    id: "demo-student-support-hi",
    label: "Demo - Student Support Hindi",
    language: "hi-IN",
    speaker: "priya",
    text: "Namaste! Main Aarohi hoon, aapki student support receptionist demo. Main timetable, campus services aur student assistance se jude sawaalon mein madad kar sakti hoon.",
  },
  {
    id: "demo-general-en",
    label: "Demo - General Reception English",
    language: "en-IN",
    speaker: "priya",
    text: "Hello! This is Aarohi, your general institute receptionist demo. Please tell me what you need help with, and I will understand your enquiry and guide the conversation.",
  },
  {
    id: "demo-general-hi",
    label: "Demo - General Reception Hindi",
    language: "hi-IN",
    speaker: "priya",
    text: "Namaste! Main Aarohi hoon, aapki institute receptionist demo. Aap batayein aap kis madad ke liye call kar rahe hain, aur main aapki enquiry samajhkar conversation ko guide karungi.",
  },
  {
    id: "hero-intro-hi",
    label: "Hero Voice - Hinglish Intro",
    language: "hi-IN",
    speaker: "priya",
    text: "Namaste! Main Foolioo se Aarohi bol rahi hoon. Kaise hain aap?",
  },
  {
    id: "hero-intro-en",
    label: "Hero Voice - English Intro",
    language: "en-IN",
    speaker: "priya",
    text: "Hello! This is Aarohi from Foolioo. Can you hear me okay?",
  },
  {
    id: "hero-confirmation",
    label: "Hero Voice - Crisp Confirmation",
    language: "hi-IN",
    speaker: "priya",
    text: "Haan bilkul, main details WhatsApp par bhej deti hoon.",
  },
];

// In-memory cache of pre-rendered sample WAV buffers so Sarvam is called at most once per sample
const sampleAudioCache = new Map<string, Buffer>();

async function getSampleAudio(sample: PreviewSample): Promise<Buffer> {
  const cached = sampleAudioCache.get(sample.id);
  if (cached) return cached;

  const wavBuffer = await convertTextToSpeechWideband(sample.text, {
    speaker: sample.speaker,
    languageCode: sample.language,
  });
  sampleAudioCache.set(sample.id, wavBuffer);
  return wavBuffer;
}

/**
 * GET /preview/audio
 * Serves cached 24kHz wideband audio (WAV) for allowlisted preview samples only.
 */
previewAudioRouter.get("/preview/audio", async (req: Request, res: Response) => {
  try {
    const id = (req.query.id as string)?.trim();
    const text = (req.query.text as string)?.trim();

    const sample = id
      ? PREVIEW_SAMPLES.find((s) => s.id === id)
      : text
        ? PREVIEW_SAMPLES.find((s) => s.text === text)
        : undefined;

    if (!sample) {
      return res.status(403).json({
        ok: false,
        error: "Preview audio is restricted to pre-configured sample IDs",
      });
    }

    const wavBuffer = await getSampleAudio(sample);

    res.set({
      "Content-Type": "audio/wav",
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    });

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!match || (!match[1] && !match[2])) {
        res.set("Content-Range", `bytes */${wavBuffer.length}`);
        return res.status(416).end();
      }

      const rawStart = match[1];
      const rawEnd = match[2];
      let start: number;
      let end: number;

      if (!rawStart && rawEnd) {
        // Suffix byte range: bytes=-500
        const suffixLen = Number.parseInt(rawEnd, 10);
        if (!Number.isFinite(suffixLen) || suffixLen <= 0) {
          res.set("Content-Range", `bytes */${wavBuffer.length}`);
          return res.status(416).end();
        }
        start = Math.max(0, wavBuffer.length - suffixLen);
        end = wavBuffer.length - 1;
      } else {
        start = Number.parseInt(rawStart!, 10);
        end = rawEnd ? Math.min(Number.parseInt(rawEnd, 10), wavBuffer.length - 1) : wavBuffer.length - 1;
      }

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        start >= wavBuffer.length ||
        start > end
      ) {
        res.set("Content-Range", `bytes */${wavBuffer.length}`);
        return res.status(416).end();
      }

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
 * GET /preview/samples
 * Returns list of pre-configured sample phrases with their wideband preview URLs.
 */
previewAudioRouter.get("/preview/samples", (_req: Request, res: Response) => {
  const samples = PREVIEW_SAMPLES.map((sample) => ({
    ...sample,
    audioUrl: `/preview/audio?id=${encodeURIComponent(sample.id)}`,
  }));

  return res.json({ ok: true, samples });
});

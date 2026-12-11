"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getCurrentUser } from "@/lib/supabase/auth";
import { User } from "@supabase/supabase-js";

type LanguageKey = "en" | "hi" | "te";

type TranscriptTurn = {
  speaker: "agent" | "caller";
  language: string;
  startSec: number;
  line: string;
  meta: string;
};

type CallSample = {
  key: LanguageKey;
  label: string;
  badge: string;
  audioSrc: string;
  defaultDurationSec: number;
  agentTitle: string;
  callerSubtitle: string;

  footerRef: string;
  transcript: TranscriptTurn[];
};

const CALL_SAMPLES: Record<LanguageKey, CallSample> = {
  en: {
    key: "en",
    label: "English",
    badge: "English",
    audioSrc: "/samples/hero-sample-call-eng.mp3",
    defaultDurationSec: 49,
    agentTitle: "Sarah · Folio",
    callerSubtitle: "Rahul · Customer Support Automation",

    footerRef: "Demo booked · Tomorrow at 3:00 PM",
    transcript: [
      {
        speaker: "agent",
        language: "English",
        startSec: 0.0,
        line: "Hi Rahul, this is Sarah from Folio.",
        meta: "00:00 – 00:01 · outbound introduction",
      },
      {
        speaker: "agent",
        language: "English",
        startSec: 2.12,
        line: "You recently enquired about our customer support automation solution.",
        meta: "00:02 – 00:05 · enquiry: support automation",
      },
      {
        speaker: "agent",
        language: "English",
        startSec: 5.76,
        line: "Is now a good time?",
        meta: "00:05 – 00:06 · availability check",
      },
      {
        speaker: "caller",
        language: "English",
        startSec: 7.48,
        line: "Yeah, sure. Go ahead.",
        meta: "00:07 – 00:09 · call accepted",
      },
      {
        speaker: "agent",
        language: "English",
        startSec: 9.66,
        line: "Great! How are you currently handling your customer enquiries?",
        meta: "00:09 – 00:12 · discovery: current process",
      },
      {
        speaker: "caller",
        language: "English",
        startSec: 13.88,
        line: "We have a small support team, but we are struggling to keep up.",
        meta: "00:13 – 00:17 · challenge: team capacity",
      },
      {
        speaker: "agent",
        language: "English",
        startSec: 17.82,
        line: "I understand. Roughly, how many enquiries do you receive every day?",
        meta: "00:17 – 00:21 · discovery: enquiry volume",
      },
      {
        speaker: "caller",
        language: "English",
        startSec: 22.58,
        line: "Around 200 to 300 a day.",
        meta: "00:22 – 00:24 · enquiry volume: 200–300/day",
      },
      {
        speaker: "agent",
        language: "English",
        startSec: 24.74,
        line: "Our solution can handle those repetitive enquiries and reduce the workload on your existing team.",
        meta: "00:24 – 00:29 · capability: automate repetitive enquiries",
      },
      {
        speaker: "caller",
        language: "English",
        startSec: 30.48,
        line: "Okay, that sounds interesting.",
        meta: "00:30 – 00:31 · interest: positive",
      },
      {
        speaker: "caller",
        language: "English",
        startSec: 31.78,
        line: "But can it work with our existing CRM?",
        meta: "00:31 – 00:34 · question: CRM integration",
      },
      {
        speaker: "agent",
        language: "English",
        startSec: 34.7,
        line: "Absolutely.",
        meta: "00:34 – 00:35 · CRM integration: supported",
      },
      {
        speaker: "agent",
        language: "English",
        startSec: 35.48,
        line: "We can explore integrating with your existing CRM.",
        meta: "00:35 – 00:38 · next step: explore integration",
      },
      {
        speaker: "agent",
        language: "English",
        startSec: 38.34,
        line: "Would you be available for a quick demo tomorrow at 3pm?",
        meta: "00:38 – 00:41 · demo proposed: tomorrow at 3:00 PM",
      },
      {
        speaker: "caller",
        language: "English",
        startSec: 41.76,
        line: "Yeah, tomorrow at 3 works for me.",
        meta: "00:41 – 00:43 · demo confirmed: tomorrow at 3:00 PM",
      },
      {
        speaker: "agent",
        language: "English",
        startSec: 44.2,
        line: "Perfect.",
        meta: "00:44 – 00:44 · confirmation",
      },
      {
        speaker: "agent",
        language: "English",
        startSec: 44.94,
        line: "You're all set for tomorrow at 3.",
        meta: "00:44 – 00:46 · demo booked: tomorrow at 3:00 PM",
      },
      {
        speaker: "agent",
        language: "English",
        startSec: 46.8,
        line: "Thanks for your time, Rahul.",
        meta: "00:46 – 00:48 · call complete",
      },
    ],
  },
  hi: {
    key: "hi",
    label: "हिंदी",
    badge: "हिंदी",
    audioSrc: "/samples/hero-sample-call-hin.mp3",
    defaultDurationSec: 47,
    agentTitle: "Priya · Data Science Course",
    callerSubtitle: "Rahul · Course Enquiry",

    footerRef: "Counselling session · Tomorrow at 5:00 PM",
    transcript: [
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 0.0,
        line: "Hello Rahul, main Priya bol rahi hoon. Aapne hamare data science course ke liye enquiry ki thi. Kya abhi baat kar sakte hain?",
        meta: "00:00 – 00:06 · course enquiry",
      },
      {
        speaker: "caller",
        language: "हिंदी",
        startSec: 7.0,
        line: "Haan ji, bataiye.",
        meta: "00:07 – 00:07 · call accepted",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 8.8,
        line: "Achha, aap abhi student hain ya working professional?",
        meta: "00:08 – 00:11 · discovery: current status",
      },
      {
        speaker: "caller",
        language: "हिंदी",
        startSec: 12.2,
        line: "Actually main job kar raha hoon, isliye weekends par time nahi milta mere ko.",
        meta: "00:12 – 00:15 · challenge: weekend availability",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 15.58,
        line: "Hamare paas weekend batches bhi hai, jisme live classes aur practical projects included hai.",
        meta: "00:15 – 00:20 · course: weekend batches",
      },
      {
        speaker: "caller",
        language: "हिंदी",
        startSec: 20.58,
        line: "Achha, lekin mere ko coding ka zyada experience to nahi hai, problem to nahi hoti na?",
        meta: "00:20 – 00:24 · question: coding experience",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 25.42,
        line: "Nahi, bilkul nahi. Course basic se shuru hota hai, to previous coding experience zaroori nahi hai.",
        meta: "00:25 – 00:30 · course: beginner-friendly",
      },
      {
        speaker: "caller",
        language: "हिंदी",
        startSec: 31.22,
        line: "Achha, to mere ko course ke baare mein aur thode details hona.",
        meta: "00:31 – 00:34 · request: course details",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 35.02,
        line: "Sure, kya main kal aapke liye ek free counselling session schedule kar doon?",
        meta: "00:35 – 00:38 · next step: free counselling",
      },
      {
        speaker: "caller",
        language: "हिंदी",
        startSec: 38.82,
        line: "Haan, kal shaam 5 baje ki kar do.",
        meta: "00:38 – 00:40 · counselling scheduled: tomorrow at 5:00 PM",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 42.72,
        line: "Perfect, aapka session kal shaam 5 baje ke liye confirm hai.",
        meta: "00:42 – 00:45 · counselling confirmed: tomorrow at 5:00 PM",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 45.76,
        line: "Thank you Rahul.",
        meta: "00:45 – 00:46 · call complete",
      },
    ],
  },
  te: {
  key: "te",
  label: "తెలుగు",
  badge: "తెలుగు",
  audioSrc: "/samples/hero-sample-call-tel.mp3",
  defaultDurationSec: 52.23,
  agentTitle: "Priya · Real Estate Advisor",
  callerSubtitle: "Rahul · Apartment Enquiry",

  footerRef: "Site visit scheduled · Sunday 11 AM",
  transcript: [
    {
      speaker: "agent",
      language: "తెలుగు",
      startSec: 0.0,
      line: "Hello Rahul garu, namaste. Meeru maa apartment project gurinchi enquiry chesaru kada. Ippudu matladataniki veelundha?",
      meta: "00:00 – 00:07 · intent: lead_followup",
    },
    {
      speaker: "caller",
      language: "తెలుగు",
      startSec: 6.98,
      line: "Haa, cheppandi.",
      meta: "00:07 – 00:08 · available_to_talk",
    },
    {
      speaker: "agent",
      language: "తెలుగు",
      startSec: 8.90,
      line: "Meeru 2 BHK kosam chustunnara leka 3 BHK kosam chustunnara?",
      meta: "00:09 – 00:13 · intent: qualify_lead",
    },
    {
      speaker: "caller",
      language: "తెలుగు",
      startSec: 13.22,
      line: "3 BHK chustunna nenu. Naa budget oka 80 lakhs varaku undi.",
      meta: "00:13 – 00:17 · budget: ₹80L · 3 BHK",
    },
    {
      speaker: "agent",
      language: "తెలుగు",
      startSec: 16.70,
      line: "Sare sir, mee budget lo 3 BHK flats available unnayi. Project Miyapur daggara undi.",
      meta: "00:17 – 00:24 · property_match: Miyapur",
    },
    {
      speaker: "caller",
      language: "తెలుగు",
      startSec: 23.58,
      line: "Okay, metro station daggara undha? Inka amenities etla unnayi?",
      meta: "00:24 – 00:28 · intent: property_details",
    },
    {
      speaker: "agent",
      language: "తెలుగు",
      startSec: 28.76,
      line: "Avunandi, metro station daggaralo undi. Car parking, gym and swimming pool facilities kuda unnayi.",
      meta: "00:29 – 00:35 · amenities_shared",
    },
    {
      speaker: "caller",
      language: "తెలుగు",
      startSec: 35.50,
      line: "Okay, anni baane unnayi. Oka sari site visit cheyocha?",
      meta: "00:36 – 00:39 · intent: site_visit",
    },
    {
      speaker: "agent",
      language: "తెలుగు",
      startSec: 38.98,
      line: "Tappakunda sir. Sunday morning eleven ki site visit arrange cheyamantara?",
      meta: "00:39 – 00:44 · proposed_slot: Sun 11 AM",
    },
    {
      speaker: "caller",
      language: "తెలుగు",
      startSec: 44.08,
      line: "Haa, Sunday eleven ki okay.",
      meta: "00:44 – 00:46 · slot_confirmed: Sun 11 AM",
    },
    {
      speaker: "agent",
      language: "తెలుగు",
      startSec: 46.50,
      line: "Perfect sir! Mee site visit Sunday morning eleven ki confirm chesanu. Thank you!",
      meta: "00:47 – 00:52 · Site visit scheduled",
    },
  ],
},
};

const LANGUAGE_ORDER: LanguageKey[] = ["en", "hi", "te"];

const PEAK_COUNT = 96;
const peakCache = new Map<string, number[]>();
const waveformLoads = new Map<string, Promise<number[]>>();
// Set false to compare the solid card without changing any other styling.
const GLASS_CARD = true;
const SPEEDS = [1, 1.25, 1.5];
const TITLES: Record<LanguageKey, string> = {
  hi: "Education counselling", en: "Customer support automation", te: "Real estate enquiry",
};

function formatTimer(sec: number) {
  const whole = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}

function getTurnIndexAtTime(transcript: TranscriptTurn[], sec: number) {
  let index = 0;
  for (let i = 0; i < transcript.length; i++) {
    if (transcript[i].startSec > sec) break;
    index = i;
  }
  return index;
}

function loadWaveform(src: string): Promise<number[]> {
  const cached = peakCache.get(src);
  if (cached) return Promise.resolve(cached);

  const pending = waveformLoads.get(src);
  if (pending) return pending;

  const load = (async () => {
    let context: AudioContext | undefined;
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error("Audio unavailable");
      const bytes = await response.arrayBuffer();
      context = new AudioContext();
      const buffer = await context.decodeAudioData(bytes);
      const peaks = Array.from({ length: PEAK_COUNT }, (_, i) => {
        const start = Math.floor(i * buffer.length / PEAK_COUNT);
        const end = Math.floor((i + 1) * buffer.length / PEAK_COUNT);
        let peak = 0;
        for (let c = 0; c < buffer.numberOfChannels; c++) {
          const channel = buffer.getChannelData(c);
          for (let j = start; j < end; j++) peak = Math.max(peak, Math.abs(channel[j]));
        }
        return peak;
      });
      const max = Math.max(...peaks, 0.001);
      const normalized = peaks.map(p => Math.max(0.035, Math.pow(p / max, 0.75)));
      peakCache.set(src, normalized);
      return normalized;
    } finally {
      if (context && context.state !== "closed") void context.close().catch(() => {});
    }
  })();

  waveformLoads.set(src, load);
  void load.catch(() => waveformLoads.delete(src));
  return load;
}

function useWaveform(src: string) {
  const [result, setResult] = useState<{ src: string; peaks: number[] | null; failed?: boolean } | null>(null);
  useEffect(() => {
    const cached = peakCache.get(src);
    if (cached) { setResult({ src, peaks: cached }); return; }
    let disposed = false;
    void loadWaveform(src)
      .then(peaks => { if (!disposed) setResult({ src, peaks }); })
      .catch(() => { if (!disposed) setResult({ src, peaks: null, failed: true }); });
    return () => { disposed = true; };
  }, [src]);
  return result?.src === src ? result : null;
}

function CallPlayer({ selectedLang, onLanguageChange }: { selectedLang: LanguageKey; onLanguageChange: (lang: LanguageKey) => void }) {
  const sample = CALL_SAMPLES[selectedLang];
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(sample.defaultDurationSec);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const volumeRef = useRef<HTMLDivElement>(null);
  const volumeButtonRef = useRef<HTMLButtonElement>(null);
  const lastVolume = useRef(1);
  useEffect(() => {
    if (!volumeOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!volumeRef.current?.contains(event.target as Node)) setVolumeOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setVolumeOpen(false); volumeButtonRef.current?.focus(); }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [volumeOpen]);
  useEffect(() => {
    for (const sample of Object.values(CALL_SAMPLES)) {
      void loadWaveform(sample.audioSrc).catch(() => {});
    }
  }, []);
  function changeVolume(next: number) {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = Math.max(0, Math.min(1, next));
    audio.muted = false;
    setVolume(audio.volume);
    setMuted(audio.muted);
    if (audio.volume > 0) lastVolume.current = audio.volume;
  }
  const [hasPlayed, setHasPlayed] = useState(false);
  const [ended, setEnded] = useState(false);
  const [error, setError] = useState("");
  const pendingSeek = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    // Capture the element now: React may clear the ref before cleanup.
    const audio = audioRef.current;
    if (!audio) return;
    const stop = () => {
      audio.pause();
      if (audio.readyState > 0) audio.currentTime = 0;
      pendingSeek.current = null;
    };
    stop();
    setPlaying(false);
    setElapsed(0);
    setEnded(false);
    setHasPlayed(false);
    // pagehide handles full-page navigation and browser history caching,
    // without interrupting playback when switching browser tabs.
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [pathname]);
  // Combine consecutive segments from the same speaker into one conversational turn.
  const turns = useMemo(() => {
    const grouped: TranscriptTurn[] = [];
    for (const turn of sample.transcript) {
      const previous = grouped[grouped.length - 1];
      if (previous?.speaker === turn.speaker) previous.line += ` ${turn.line}`;
      else grouped.push({ ...turn });
    }
    return grouped;
  }, [sample]);
  const waveform = useWaveform(sample.audioSrc);
  const active = getTurnIndexAtTime(turns, elapsed);
  const progress = Math.min(1, Math.max(0, elapsed / duration));
  const agent = sample.agentTitle.split(" · ")[0];
  const trackRef = useRef<HTMLDivElement>(null);
  const [transcriptLayout, setTranscriptLayout] = useState<{ offset: number; height: number } | null>(null);
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => {
      const first = track.children[active] as HTMLElement | undefined;
      const last = (track.children[active + 1] || first) as HTMLElement | undefined;
      if (!first || !last) return;
      const offset = first.offsetTop;
      const height = last.offsetTop + last.offsetHeight - offset;
      setTranscriptLayout(previous => previous?.offset === offset && previous.height === height ? previous : { offset, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    Array.from(track.children).forEach(child => observer.observe(child));
    return () => observer.disconnect();
  }, [active, turns]);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => { if (audioRef.current) setElapsed(audioRef.current.currentTime); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  function seek(time: number) {
    const audio = audioRef.current;
    if (!audio) return;
    if (!Number.isFinite(audio.duration)) { pendingSeek.current = time; return; }
    audio.currentTime = Math.max(0, Math.min(time, audio.duration));
    setElapsed(audio.currentTime); setEnded(false);
  }
  async function play() {
    const audio = audioRef.current;
    if (!audio) return;
    setError("");
    if (audio.ended) seek(0);
    try { await audio.play(); } catch (error) { if (audioRef.current === audio && !(error instanceof DOMException && error.name === "AbortError")) setError("Unable to play recording. Please try again."); }
  }
  const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#77776e] focus-visible:ring-offset-2";
  return (
    <div className={`min-w-0 rounded-[20px] border border-[#dedbd1] p-5 font-['Space_Grotesk'] text-[#1B1C18] shadow-[0_12px_38px_rgba(27,28,24,0.06)] sm:p-7 ${GLASS_CARD ? "bg-white/55 backdrop-blur-md" : "bg-[#FFFEFA]"}`}>
      <audio ref={audioRef} src={sample.audioSrc} preload="metadata" muted={muted}
        onLoadedMetadata={e => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setDuration(d); e.currentTarget.playbackRate = speed; if (pendingSeek.current !== null) { seek(pendingSeek.current); pendingSeek.current = null; } }}
        onVolumeChange={e => { setMuted(e.currentTarget.muted); setVolume(e.currentTarget.volume); }}
        onPlay={() => { setPlaying(true); setEnded(false); setHasPlayed(true); }} onPause={() => setPlaying(false)}
        onTimeUpdate={e => setElapsed(e.currentTarget.currentTime)}
        onEnded={e => { setPlaying(false); setElapsed(e.currentTarget.currentTime); setEnded(true); }}
        onError={() => { setPlaying(false); setError("Recording unavailable."); }} />
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#686961]">Call recording</span>
        <span className="text-xs text-[#686961]">Sample conversation</span>
      </div>
      <div className="mt-4 flex items-center gap-6 border-b border-[#dedbd1]" aria-label="Recording language">
        {LANGUAGE_ORDER.map(lang => <button key={lang} type="button" aria-pressed={selectedLang === lang} onClick={() => onLanguageChange(lang)} className={`relative pb-3 text-sm transition-colors motion-reduce:transition-none ${focus} ${selectedLang === lang ? "font-semibold text-[#1B1C18]" : "text-[#686961] hover:text-[#1B1C18]"}`}>
          {CALL_SAMPLES[lang].label}<span className={`absolute inset-x-0 bottom-[-1px] h-[2px] ${selectedLang === lang ? "bg-[#1B1C18]" : "bg-transparent"}`} />
        </button>)}
      </div>
      <div className="mt-5 min-h-[60px]">
        <h2 className="text-[clamp(20px,2vw,26px)] font-medium leading-tight tracking-[-0.035em]">{TITLES[selectedLang]}</h2>
        <p className="mt-1 text-xs text-[#686961]">{agent}, AI agent · Rahul, customer</p>
      </div>
      <div className="relative mt-3 h-[76px]">
        <svg viewBox="0 0 480 76" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
          {waveform?.peaks ? waveform.peaks.map((peak, i) => <rect key={i} x={i * 5 + 1} y={38 - peak * 35} width="2.7" height={peak * 70} rx="1.35" fill={i / PEAK_COUNT < progress ? "#1B1C18" : "#b9b9b0"} />) : <line x1="0" y1="38" x2="480" y2="38" stroke="#c8c7bd" />}
          {elapsed > 0 && <line x1={progress * 480} x2={progress * 480} y1="0" y2="76" stroke="#1B1C18" strokeWidth="1" />}
        </svg>
        <input type="range" min={0} max={duration} step={0.01} value={Math.min(elapsed, duration)} onChange={e => seek(Number(e.target.value))} aria-label="Seek recording" aria-valuetext={formatTimer(elapsed)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 focus-visible:opacity-100 focus-visible:accent-[#1B1C18]" />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" onClick={() => playing ? audioRef.current?.pause() : void play()} aria-label={playing ? "Pause recording" : "Play recording"} className={`flex size-11 shrink-0 items-center justify-center rounded-full bg-[#1B1C18] text-white hover:bg-[#383932] ${focus}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{playing ? <><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></> : <path d="M8 5v14l12-7z"/>}</svg>
        </button>
        <span className="text-xs tabular-nums">{formatTimer(elapsed)} <span className="text-[#686961]">/ {formatTimer(duration)}</span></span>
        <div className="flex-1" />
        <button type="button" aria-label={`Playback speed ${speed} times; change speed`} onClick={() => { const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; setSpeed(next); if (audioRef.current) audioRef.current.playbackRate = next; }} className={`min-w-10 text-sm ${focus}`}>{speed}×</button>
        <div ref={volumeRef} className="relative shrink-0">
          <button ref={volumeButtonRef} type="button" aria-label="Adjust recording volume" aria-expanded={volumeOpen} onClick={() => setVolumeOpen(open => !open)} className={`p-2 ${focus}`}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z"/>{muted || volume === 0 ? <path d="m16 9 5 6m0-6-5 6"/> : <><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/></>}</svg></button>
          {volumeOpen && (
            <div className="absolute bottom-full right-0 z-30 mb-2 w-48 rounded-xl border border-[#dedbd1] bg-[#FFFEFA] p-3 shadow-[0_6px_24px_rgba(27,28,24,0.12)]" role="group" aria-label="Recording volume">
              <div className="flex items-center justify-between text-xs"><span>Volume</span><span className="tabular-nums">{Math.round((muted ? 0 : volume) * 100)}%</span></div>
              <input type="range" min={0} max={1} step={0.01} value={muted ? 0 : volume} onChange={e => changeVolume(Number(e.target.value))} aria-label="Recording volume" aria-valuetext={`${Math.round((muted ? 0 : volume) * 100)} percent`} className={`mt-3 w-full cursor-pointer accent-[#1B1C18] ${focus}`} />
              <button type="button" onClick={() => { if (muted || volume === 0) changeVolume(lastVolume.current); else { lastVolume.current = volume; if (audioRef.current) audioRef.current.muted = true; setMuted(true); } }} className={`mt-2 text-xs text-[#686961] hover:text-[#1B1C18] ${focus}`}>{muted || volume === 0 ? "Unmute" : "Mute"}</button>
            </div>
          )}
        </div>
      </div>
      <div className="mt-1 min-h-4 text-[11px] leading-4 text-[#686961]" role="status">
        {error || (waveform?.failed ? "Waveform unavailable; playback controls remain available." : "")}
        {playing && !error && (muted || volume <= 0.15) && (
          <p>{muted ? "Recording is muted. Open the volume control to unmute." : "Can't hear the recording? Turn up your player volume."}</p>
        )}
      </div>
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-[700ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          hasPlayed ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
        aria-hidden={!hasPlayed}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            className={`origin-top transition-transform duration-[700ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              hasPlayed ? "translate-y-0" : "-translate-y-3"
            }`}
          >
            <div className="mt-2 border-t border-[#dedbd1] pt-4">
              <div className="flex items-center justify-between text-[11px] text-[#686961]"><span>Transcript</span><span>Click a line to seek</span></div>
              {/* Measure the two visible turns and scroll by their actual content height. */}
              <div className="relative mt-2 overflow-hidden transition-[height] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" style={{ height: transcriptLayout?.height ?? 120 }} aria-label="Call transcript">
                <div ref={trackRef} className="relative transition-transform duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" style={{ transform: `translate3d(0, ${-(transcriptLayout?.offset ?? 0)}px, 0)` }}>
                  {turns.map((turn, i) => {
                    const visible = i === active || i === active + 1;
                    return (
                      <button type="button" key={i} tabIndex={hasPlayed && visible ? 0 : -1} aria-hidden={!visible} aria-current={i === active ? "true" : undefined} onClick={() => { seek(turn.startSec); void play(); }}
                        className={`grid w-full grid-cols-[36px_minmax(0,1fr)] content-start gap-2 border-l-2 px-2 py-2 text-left transition-[opacity,color,border-color] duration-[520ms] ease-out motion-reduce:transition-none ${focus} ${i === active ? "border-[#1B1C18] text-[#1B1C18] opacity-100" : i === active + 1 ? "border-transparent text-[#686961] opacity-80 hover:opacity-100" : "pointer-events-none border-transparent text-[#686961] opacity-0"}`}>
                        <span className="pt-0.5 text-[11px] tabular-nums">{formatTimer(turn.startSec)}</span>
                        <span className="min-w-0"><span className="block text-[10px] font-medium uppercase tracking-[0.08em]">{turn.speaker === "agent" ? agent : "Rahul"}</span><span className="mt-1 block break-words text-[13px] leading-[1.5]">{turn.line}</span></span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="mt-4 flex min-h-[70px] flex-wrap items-center justify-between gap-2 border-t border-[#dedbd1] pt-4">
              <div className="min-w-0"><p className="text-[11px] text-[#686961]">{ended ? "Conversation outcome" : "Sample outcome"}</p><p className="mt-1 text-[13px] font-medium">{sample.footerRef}</p><p className="mt-1 text-[11px] text-[#686961]">Effective rate: ₹4.20/min</p></div>
              <Link href="/live-demo" tabIndex={hasPlayed ? 0 : -1} className={`text-xs font-medium underline-offset-4 hover:underline ${focus}`}>Test your own script →</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const Hero = () => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [workEmail, setWorkEmail] = useState("");
  const [selectedLang, setSelectedLang] = useState<LanguageKey>("hi");
  const supabase = useMemo(() => createClient(), []);
  useEffect(() => {
    let mounted = true;

    const getInitialUser = async () => {
      try {
        const currentUser = await getCurrentUser(supabase);
        if (mounted) setUser(currentUser);
      } catch (error) {
        console.error("Failed to fetch user:", error);
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    getInitialUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null);
        setIsLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const signUpHref = workEmail.trim() ? `/sign-up?email=${encodeURIComponent(workEmail.trim())}` : "/sign-up";
  return (
    <section
      id="demo"
      className="relative mx-auto w-full max-w-[1280px] overflow-hidden px-6 pb-20 pt-10 md:px-10 md:pb-28 md:pt-16"
    >
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
        {/* Left Column: Headline, Subcopy, Auth CTA */}
        <div className="flex flex-col items-start text-left lg:col-span-6">
          <h1 className="tracking-tight">
            <span className="block font-['Newsreader'] text-[44px] font-normal leading-[1.06] tracking-[-1px] text-[#1B1C18] sm:text-[54px] xl:text-[62px]">
              Enterprise communication
            </span>
            <span className="block font-['Space_Grotesk'] text-[44px] font-medium leading-[1.06] tracking-[-1px] text-[#1B1C18] sm:text-[54px] xl:text-[62px]">
              automation across every
            </span>
            <span className="block font-['Newsreader'] text-[44px] font-normal italic leading-[1.06] tracking-[-1px] text-[#1B1C18] sm:text-[54px] xl:text-[62px]">
              channel and workflow.
            </span>
          </h1>

          <p className="mt-6 max-w-[54ch] font-['Space_Grotesk'] text-[15px] font-normal leading-[25px] tracking-[0.1px] text-[#525552] md:text-[16px]">
            Automate voice calls, WhatsApp, SMS, email, and tool workflows under
            your exact rules, starting at{" "}
            <span className="font-semibold text-[#1B1C18] tabular-nums">
              ₹4.20/minute
            </span>{" "}
            (~77% less than an outsourced call center).
          </p>

          {/* CTA Area (Dynamic based on Auth) */}
          <div className="mt-8 flex w-full max-w-[520px] flex-col">
            {!isLoading && (
              <>
                {user ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href="/dashboard"
                      className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-[#1B1C18] px-6 font-['Space_Grotesk'] text-[13px] font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-[#34352F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD7032] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F2]"
                    >
                      <span>Go to Dashboard</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                    <Link
                      href="/live-demo"
                      className="inline-flex h-11 shrink-0 items-center justify-center rounded-md border border-[#E3DFD3] bg-white px-5 font-['Space_Grotesk'] text-[13px] font-semibold text-[#1B1C18] shadow-2xs transition-colors duration-150 hover:bg-[#F5F3EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD7032] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F2]"
                    >
                      Do a Trial Call
                    </Link>
                  </div>
                ) : (
                  <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-2">
                    <input
                      type="email"
                      value={workEmail}
                      onChange={(e) => setWorkEmail(e.target.value)}
                      placeholder="Enter your work email"
                      aria-label="Work email"
                      className="h-11 flex-1 rounded-md border border-[#DCD8CC] bg-white px-4 font-['Space_Grotesk'] text-[13px] text-[#1B1C18] placeholder-[#5F6360] shadow-2xs outline-none transition-colors focus:border-[#1B1C18] focus-visible:ring-2 focus-visible:ring-[#FD7032]"
                    />
                    <Link
                      href={signUpHref}
                      className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#1B1C18] px-5 font-['Space_Grotesk'] text-[13px] font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-[#34352F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD7032] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F2]"
                    >
                      <span>Start free trial</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                    <Link
                      href="/live-demo"
                      className="flex h-11 shrink-0 items-center justify-center rounded-md border border-[#DCD8CC] bg-white px-4 font-['Space_Grotesk'] text-[13px] font-semibold text-[#1B1C18] shadow-2xs transition-colors duration-150 hover:bg-[#F5F3EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD7032] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F2]"
                    >
                      Trial call
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-3.5 gap-y-1 font-['Space_Grotesk'] text-[12px] font-normal text-[#525552]">
            {!isLoading && !user && (
              <>
                <span>7-day free trial</span>
                <span aria-hidden="true">•</span>
                <span>No credit card required</span>
                <span aria-hidden="true">•</span>
              </>
            )}
            <span>99.95% Uptime</span>
            <span aria-hidden="true">•</span>
            <span>TRAI &amp; DPDP ready</span>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-6">
          <CallPlayer key={selectedLang} selectedLang={selectedLang} onLanguageChange={setSelectedLang} />
        </div>
      </div>
    </section>
  );
};

export const HeroWithVoiceSample = Hero;

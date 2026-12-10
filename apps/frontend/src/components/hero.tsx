"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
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
  latencyLabel: string;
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
    latencyLabel: "230ms latency",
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
    defaultDurationSec: 57,
    agentTitle: "Priya · Bright Smile Dental",
    callerSubtitle: "Rahul Sharma · Dr. Patel Reschedule",
    latencyLabel: "240ms latency",
    footerRef: "Booking B-4-2-8-1 updated",
    transcript: [
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 0.0,
        line: "Hello, Bright Smile Dental mein aapka swagat hai, main Priya bol rahi hoon. Bataiye, main aapki kaise help kar sakti hoon?",
        meta: "00:00 – 00:06 · tool: greet_caller",
      },
      {
        speaker: "caller",
        language: "हिंदी",
        startSec: 7.0,
        line: "Hello, haan, mujhe apni Friday wali appointment reschedule karni hai.",
        meta: "00:07 – 00:11 · intent: reschedule",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 12.0,
        line: "Sure, main abhi dekhti hoon. Kya aap apna booking ID ya naam bata sakte hain?",
        meta: "00:12 – 00:16 · tool: lookup_prompt",
      },
      {
        speaker: "caller",
        language: "हिंदी",
        startSec: 17.0,
        line: "Haan, note kijiye B-4-2-8-1, Rahul Sharma ke naam se hoga.",
        meta: "00:17 – 00:23 · booking_ref: B-4-2-8-1",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 24.0,
        line: "Mil gaya Rahul ji, ek minute.",
        meta: "00:24 – 00:26 · tool: get_booking",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 26.0,
        line: "Aapki cleaning hai Dr. Patel ke saath Friday 11 baje.",
        meta: "00:26 – 00:29 · booking: Fri 11:00 AM",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 30.0,
        line: "Kab move karna chahenge?",
        meta: "00:30 – 00:31 · prompt: target_time",
      },
      {
        speaker: "caller",
        language: "हिंदी",
        startSec: 32.0,
        line: "Agle hafte koi bhi time chalega mujhe.",
        meta: "00:32 – 00:34 · window: next_week",
      },
      {
        speaker: "caller",
        language: "हिंदी",
        startSec: 35.0,
        line: "Tuesday possible hai kya?",
        meta: "00:35 – 00:36 · preferred_day: Tue",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 37.0,
        line: "Tuesday check karti hoon.",
        meta: "00:37 – 00:38 · tool: check_slots",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 39.0,
        line: "Dr. Patel ke saath 3 PM ka slot available hai. Chalega?",
        meta: "00:39 – 00:42 · slot: Tue 3:00 PM",
      },
      {
        speaker: "caller",
        language: "हिंदी",
        startSec: 44.0,
        line: "Haan... haan, theek hai, chalega.",
        meta: "00:44 – 00:45 · slot_confirmed: Tue 3:00 PM",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 46.0,
        line: "Tuesday 3 baje book kar diya.",
        meta: "00:46 – 00:48 · tool: book_appointment",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 48.0,
        line: "Aur confirmation aapke phone pe aa jayega.",
        meta: "00:48 – 00:50 · sms_queued",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 50.0,
        line: "Aur kuch help chahiye?",
        meta: "00:50 – 00:51 · prompt: follow_up",
      },
      {
        speaker: "caller",
        language: "हिंदी",
        startSec: 52.0,
        line: "Nahi, aur kuch nahi. Thanks.",
        meta: "00:52 – 00:53 · call_state: wrap_up",
      },
      {
        speaker: "agent",
        language: "हिंदी",
        startSec: 53.0,
        line: "Of course, aapka din shubh ho Rahul ji.",
        meta: "00:53 – 00:57 · Rescheduled · Tue 3:00 PM",
      },
    ],
  },
  te: {
    key: "te",
    label: "తెలుగు",
    badge: "తెలుగు",
    audioSrc: "/samples/hero-sample-call-tel.mp3",
    defaultDurationSec: 55,
    agentTitle: "Priya · Bright Smile Dental",
    callerSubtitle: "Rahul Sharma · Dr. Patel Reschedule",
    latencyLabel: "245ms latency",
    footerRef: "Booking B-4-2-8-1 updated",
    transcript: [
      {
        speaker: "agent",
        language: "తెలుగు",
        startSec: 0.0,
        line: "Hello, Bright Smile Dental ki swagatham, nenu Priya matladuthunnanu. Meeku ela sahayam cheyagalanu?",
        meta: "00:00 – 00:06 · tool: greet_caller",
      },
      {
        speaker: "caller",
        language: "తెలుగు",
        startSec: 7.0,
        line: "Hello, naa Friday appointment ni reschedule cheyali.",
        meta: "00:07 – 00:12 · intent: reschedule",
      },
      {
        speaker: "agent",
        language: "తెలుగు",
        startSec: 13.0,
        line: "Tappakunda, nenu ipude check chesthanu. Mee booking ID leda peru cheppagalara?",
        meta: "00:13 – 00:18 · tool: lookup_prompt",
      },
      {
        speaker: "caller",
        language: "తెలుగు",
        startSec: 19.0,
        line: "B-4-2-8-1, Rahul Sharma peru meeda untundi.",
        meta: "00:19 – 00:23 · booking_ref: B-4-2-8-1",
      },
      {
        speaker: "agent",
        language: "తెలుగు",
        startSec: 24.0,
        line: "Dorikindi Rahul garu. Friday 11 AM ki Dr. Patel tho mee appointment undi. Eppatiki marchali?",
        meta: "00:24 – 00:31 · tool: get_booking",
      },
      {
        speaker: "caller",
        language: "తెలుగు",
        startSec: 32.0,
        line: "Next week lo eppudaina parvaledu. Tuesday afternoon slot unda?",
        meta: "00:32 – 00:36 · preferred_day: Tue",
      },
      {
        speaker: "agent",
        language: "తెలుగు",
        startSec: 37.0,
        line: "Tuesday 3 PM ki Dr. Patel slot available ga undi. Confirm cheyamantara?",
        meta: "00:37 – 00:42 · slot: Tue 3:00 PM",
      },
      {
        speaker: "caller",
        language: "తెలుగు",
        startSec: 43.0,
        line: "Avunu, Tuesday 3 PM ki confirm cheyandi.",
        meta: "00:43 – 00:46 · slot_confirmed: Tue 3:00 PM",
      },
      {
        speaker: "agent",
        language: "తెలుగు",
        startSec: 47.0,
        line: "Tuesday 3 PM ki book chesanu. Confirmation SMS mee phone ki vastundi.",
        meta: "00:47 – 00:55 · Rescheduled · Tue 3:00 PM",
      },
    ],
  },
};

const LANGUAGE_ORDER: LanguageKey[] = ["hi", "en", "te"];

const WAVEFORM_HEIGHTS = [
  32, 68, 48, 88, 60, 96, 44, 78, 54, 92, 38, 74, 84, 50, 66, 90, 42, 72,
];

function getTurnIndexAtTime(transcript: TranscriptTurn[], sec: number): number {
  let currentIdx = 0;
  for (let i = 0; i < transcript.length; i++) {
    if (sec >= transcript[i].startSec) {
      currentIdx = i;
    } else {
      break;
    }
  }
  return currentIdx;
}

function getVisibleTurnMeta(meta: string): string {
  return meta.replace(/^[^·]+·\s*/, "");
}

export const Hero = () => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [workEmail, setWorkEmail] = useState("");
  const [selectedLang, setSelectedLang] = useState<LanguageKey>("hi");
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [durationSec, setDurationSec] = useState(
    CALL_SAMPLES.hi.defaultDurationSec
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const supabase = useMemo(() => createClient(), []);

  const currentSample = CALL_SAMPLES[selectedLang];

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

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const tick = () => {
      const audio = audioRef.current;
      if (audio) {
        setElapsedSec(audio.currentTime);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying]);

  const handleLanguageChange = (nextLang: LanguageKey) => {
    if (nextLang === selectedLang) return;

    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }

    setIsPlaying(false);
    setElapsedSec(0);
    setDurationSec(CALL_SAMPLES[nextLang].defaultDurationSec);
    setSelectedLang(nextLang);
  };

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      setElapsedSec(audio.currentTime);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        console.error("Audio playback failed:", err);
        setIsPlaying(false);
      }
    }
  };

  const handleWaveformSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const safeDur =
      durationSec > 0 ? durationSec : currentSample.defaultDurationSec;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const nextSec = ratio * safeDur;
    setElapsedSec(nextSec);
    if (
      audioRef.current &&
      Number.isFinite(audioRef.current.duration) &&
      audioRef.current.duration > 0
    ) {
      audioRef.current.currentTime = nextSec;
    }
  };

  const signUpHref = workEmail.trim()
    ? `/sign-up?email=${encodeURIComponent(workEmail.trim())}`
    : "/sign-up";

  const formatTimer = (sec: number) => {
    const whole = Math.max(0, Math.floor(sec));
    const mins = Math.floor(whole / 60);
    const rem = whole % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  const safeDuration =
    durationSec > 0 ? durationSec : currentSample.defaultDurationSec;
  const progressRatio = Math.min(1, Math.max(0, elapsedSec / safeDuration));
  const activeTurnIndex = getTurnIndexAtTime(
    currentSample.transcript,
    elapsedSec
  );
  const activeTurn = currentSample.transcript[activeTurnIndex];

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

        {/* Right Column: Call Recording Player */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-[#E3DFD3] bg-white shadow-[0_14px_40px_rgba(27,28,24,0.07)]">
            <audio
              ref={audioRef}
              preload="metadata"
              src={currentSample.audioSrc}
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setDurationSec(dur);
              }}
              onEnded={() => {
                setIsPlaying(false);
                setElapsedSec(0);
              }}
            />

            {/* Header bar with Segmented Language Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E8E1] bg-[#FAFAF8] px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#22A06B]" />
                <span className="font-['Space_Grotesk'] text-[11px] font-semibold uppercase tracking-[0.8px] text-[#1B1C18]">
                  Call Recording
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Call recording language"
                className="inline-flex items-center rounded-lg border border-[#E3DFD3] bg-[#F5F3EC] p-0.5"
              >
                {LANGUAGE_ORDER.map((langKey) => {
                  const sample = CALL_SAMPLES[langKey];
                  const isActive = selectedLang === langKey;
                  return (
                    <button
                      key={langKey}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleLanguageChange(langKey)}
                      className={`rounded-md px-2.5 py-1 font-['Space_Grotesk'] text-[11px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD7032] ${
                        isActive
                          ? "bg-[#1B1C18] text-white shadow-2xs"
                          : "text-[#525552] hover:text-[#1B1C18]"
                      }`}
                    >
                      {sample.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Agent details & Audio Waveform Player */}
            <div className="border-b border-[#E9E8E1] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-['Space_Grotesk'] text-[13px] font-bold text-[#1B1C18]">
                    {currentSample.agentTitle}
                  </p>
                  <p className="mt-0.5 font-['Space_Grotesk'] text-[12px] text-[#525552]">
                    {currentSample.callerSubtitle}
                  </p>
                </div>

                <span className="rounded-md bg-[#F5F3EC] px-2 py-1 font-['Space_Grotesk'] text-[11px] font-semibold text-[#1B1C18] tabular-nums">
                  {currentSample.latencyLabel}
                </span>
              </div>

              {/* Audio control bar */}
              <div className="mt-4 flex items-center gap-3.5 rounded-xl border border-[#EAE6DC] bg-[#FBF9F2] px-4 py-3">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={
                    isPlaying ? "Pause call recording" : "Play call recording"
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1B1C18] text-white shadow-xs transition-colors duration-150 hover:bg-[#FD7032] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD7032] focus-visible:ring-offset-2"
                >
                  {isPlaying ? (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                  ) : (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                      className="ml-0.5"
                    >
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                  )}
                </button>

                <div
                  onClick={handleWaveformSeek}
                  className="flex h-8 flex-1 cursor-pointer items-center justify-between gap-1"
                  title="Click to seek"
                  aria-hidden="true"
                >
                  {WAVEFORM_HEIGHTS.map((height, idx) => {
                    const barRatio = idx / WAVEFORM_HEIGHTS.length;
                    const isPlayed = elapsedSec > 0 && barRatio <= progressRatio;
                    return (
                      <span
                        key={idx}
                        style={{ height: `${height}%` }}
                        className={`w-1 rounded-full ${
                          isPlayed ? "bg-[#FD7032]" : "bg-[#1B1C18]/25"
                        }`}
                      />
                    );
                  })}
                </div>

                <span className="shrink-0 font-['Space_Grotesk'] text-[11px] font-semibold text-[#525552] tabular-nums">
                  {formatTimer(elapsedSec)} / {formatTimer(safeDuration)}
                </span>
              </div>
            </div>

            {/* Active Turn Transcript */}
            <div className="bg-white p-5">
              <div className="rounded-xl border border-[#EAE6DC] bg-[#FCFBF8] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono text-[11px]">
                    <span
                      className={`font-semibold ${
                        activeTurn.speaker === "agent"
                          ? "text-[#FD7032]"
                          : "text-[#525552]"
                      }`}
                    >
                      {activeTurn.speaker}
                    </span>
                    <span className="text-[#9A9E9A]">›</span>
                    <span className="rounded bg-[#F5F3EC] px-1.5 py-0.5 font-['Space_Grotesk'] text-[10px] font-semibold text-[#525552]">
                      {activeTurn.language}
                    </span>
                  </div>

                  <span className="font-mono text-[10.5px] text-[#525552] tabular-nums">
                    {getVisibleTurnMeta(activeTurn.meta)}
                  </span>
                </div>

                <p className="mt-2 font-['Space_Grotesk'] text-[13.5px] font-medium leading-[21px] text-[#1B1C18]">
                  {activeTurn.line}
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E9E8E1] bg-[#FAFAF8] px-5 py-3">
              <div className="flex items-center gap-3 font-['Space_Grotesk'] text-[11px] font-medium text-[#525552] tabular-nums">
                <span>Effective rate: ₹4.20/min</span>
                <span aria-hidden="true">•</span>
                <span>{currentSample.footerRef}</span>
              </div>
              <Link
                href="/live-demo"
                className="font-['Space_Grotesk'] text-[12px] font-semibold text-[#1B1C18] transition-colors duration-150 hover:text-[#FD7032] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FD7032]"
              >
                Test with your own script →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const HeroWithVoiceSample = Hero;
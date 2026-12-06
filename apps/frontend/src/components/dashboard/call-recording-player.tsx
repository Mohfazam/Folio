"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRecordingStatus } from "../../hooks/useRecordingStatus";
import { RecordingProcessingProgress } from "./recording-processing-progress";

const LOW_VOLUME_THRESHOLD = 0.1;
const PLAYBACK_RATES = [1, 1.25, 1.5, 2] as const;

function formatClock(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const totalSecs = Math.floor(seconds);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function CallRecordingPlayer({
  callId,
  initialHasRecording = false,
  callEndedAt,
  callDurationSeconds,
}: {
  callId: string;
  initialHasRecording?: boolean;
  callEndedAt?: string | null;
  callDurationSeconds?: number | null;
}) {
  const {
    phase,
    available,
    recording,
    secondsRemaining,
    progressPercent,
    pollCount,
    error,
    checkNow,
    restartCountdown,
  } = useRecordingStatus(callId, {
    countdownSeconds: 10,
    pollIntervalMs: 8000,
    initialHasRecording,
    callEndedAt,
  });

  const [audioError, setAudioError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isSeeking, setIsSeeking] = useState(false);
  const lastAudibleVolumeRef = useRef(1);
  const audioContextRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const mediaSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const sourceAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      const context = audioContextRef.current;
      audioContextRef.current = null;
      gainNodeRef.current = null;
      mediaSourceRef.current = null;
      sourceAudioRef.current = null;
      if (context && context.state !== "closed") {
        void context.close().catch((err: unknown) => {
          console.error("[call-recording-player] Unable to close audio context:", err);
        });
      }
    };
  }, []);

  const effectiveDuration = useMemo(() => {
    const domDur =
      mediaDuration && Number.isFinite(mediaDuration) && mediaDuration > 0
        ? mediaDuration
        : null;
    const metaDur =
      recording?.durationSeconds && Number.isFinite(recording.durationSeconds) && recording.durationSeconds > 0
        ? recording.durationSeconds
        : null;
    const callDur =
      callDurationSeconds && Number.isFinite(callDurationSeconds) && callDurationSeconds > 0
        ? callDurationSeconds
        : null;

    return domDur ?? metaDur ?? callDur ?? 0;
  }, [callDurationSeconds, mediaDuration, recording?.durationSeconds]);

  const streamProgressPercent = useMemo(() => {
    if (effectiveDuration <= 0) return 0;
    return Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100));
  }, [currentTime, effectiveDuration]);

  const syncDurationFromAudio = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setMediaDuration(el.duration);
    }
  }, []);

  const updateAudioOutput = (nextVolume: number, nextMuted: boolean) => {
    const el = audioRef.current;
    const gainNode = gainNodeRef.current;
    const context = audioContextRef.current;
    if (gainNode && context) {
      gainNode.gain.setTargetAtTime(nextMuted ? 0 : nextVolume, context.currentTime, 0.02);
      if (el) {
        el.volume = 1;
        el.muted = false;
      }
    } else if (el) {
      el.volume = nextVolume;
      el.muted = nextMuted;
    }
  };

  const prepareAudioOutput = async (el: HTMLAudioElement) => {
    if (typeof window.AudioContext !== "function") return;

    let context = audioContextRef.current;
    if (!context || context.state === "closed") {
      context = new window.AudioContext();
      audioContextRef.current = context;
      gainNodeRef.current = null;
      mediaSourceRef.current = null;
      sourceAudioRef.current = null;
    }

    if (sourceAudioRef.current !== el) {
      mediaSourceRef.current?.disconnect();
      const source = context.createMediaElementSource(el);
      const gainNode = context.createGain();
      source.connect(gainNode);
      gainNode.connect(context.destination);
      mediaSourceRef.current = source;
      gainNodeRef.current = gainNode;
      sourceAudioRef.current = el;
    }

    if (context.state === "suspended") {
      await context.resume();
    }
    updateAudioOutput(volume, muted);
  };

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    setAudioError(false);
    try {
      if (el.paused) {
        try {
          await prepareAudioOutput(el);
        } catch (err) {
          console.error("[call-recording-player] Unable to initialize volume control:", err);
          updateAudioOutput(volume, muted);
        }
        el.playbackRate = playbackRate;
        await el.play();
      } else {
        el.pause();
      }
    } catch {
      setAudioError(true);
    }
  };

  const handleSeekChange = (nextSeconds: number) => {
    const upper = effectiveDuration > 0 ? effectiveDuration : nextSeconds;
    const clamped = Math.min(upper, Math.max(0, nextSeconds));
    setCurrentTime(clamped);
    const el = audioRef.current;
    if (el && Number.isFinite(clamped)) {
      el.currentTime = clamped;
    }
  };

  const skipBy = (deltaSeconds: number) => {
    const el = audioRef.current;
    const base = el ? el.currentTime : currentTime;
    handleSeekChange(base + deltaSeconds);
  };

  const cyclePlaybackRate = () => {
    const currentIndex = PLAYBACK_RATES.indexOf(playbackRate as (typeof PLAYBACK_RATES)[number]);
    const nextRate = PLAYBACK_RATES[(currentIndex + 1) % PLAYBACK_RATES.length] ?? 1;
    setPlaybackRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const toggleMute = () => {
    if (muted || volume === 0) {
      const restoredVolume = lastAudibleVolumeRef.current;
      setVolume(restoredVolume);
      setMuted(false);
      updateAudioOutput(restoredVolume, false);
      return;
    }

    setMuted(true);
    updateAudioOutput(volume, true);
  };

  const handleVolumeChange = (nextVolume: number) => {
    const clampedVolume = Math.min(1, Math.max(0, nextVolume));
    if (clampedVolume > 0) {
      lastAudibleVolumeRef.current = clampedVolume;
    }
    setVolume(clampedVolume);
    setMuted(clampedVolume === 0);
    updateAudioOutput(clampedVolume, clampedVolume === 0);
  };

  const needsVolumePrompt = isPlaying && (muted || volume <= LOW_VOLUME_THRESHOLD);

  const [justArrived, setJustArrived] = useState(false);
  const prevAvailableRef = useRef(available);

  useEffect(() => {
    if (!prevAvailableRef.current && available) {
      prevAvailableRef.current = true;
      setJustArrived(true);
      const timer = setTimeout(() => setJustArrived(false), 4500);
      return () => clearTimeout(timer);
    }
    prevAvailableRef.current = available;
  }, [available]);

  const streamUrl = `/api/calls/${encodeURIComponent(callId)}/recording/stream`;
  const fileFormat = (recording?.fileFormat || "mp3").toUpperCase();
  const downloadExt = (recording?.fileFormat || "mp3").toLowerCase();
  const volumePercent = muted ? 0 : Math.round(volume * 100);

  return (
    <section className="rounded-[8px] border border-[#ECEBE5] bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-['Space_Grotesk'] text-[15px] font-semibold text-[#1B1C18] sm:text-[16px]">Recording</h2>
          <p className="mt-1 font-['Space_Grotesk'] text-[13px] text-[#85877F]">
            Audio recording, when retained and available.
          </p>
        </div>
        {available ? (
          <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-[#E6E5DD] bg-[#FAF9F5] px-2.5 py-1 font-['Space_Grotesk'] text-[12px] font-medium text-[#525552]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2F7A4D]" aria-hidden="true" />
            Audio ready
          </span>
        ) : null}
      </div>

      {phase === "checking" ? (
        <div className="mt-4 rounded-[6px] bg-[#FBFAF6] px-4 py-4 font-['Space_Grotesk'] text-[13px] text-[#85877F]" role="status">
          Checking recording availability…
        </div>
      ) : available && recording ? (
        <div className="mt-4 space-y-3">
          {justArrived ? (
            <div className="flex items-center gap-2 rounded-[6px] border border-[#C6E7D2] bg-[#F2FBF5] px-3 py-2 font-['Space_Grotesk'] text-[13px] font-medium text-[#1E6B3D] animate-fadeIn">
              <svg className="h-4 w-4 shrink-0 text-[#2F7A4D]" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span>Recording processed and ready! Audio player loaded.</span>
            </div>
          ) : null}

          <audio
            ref={audioRef}
            preload="metadata"
            src={streamUrl}
            onLoadedMetadata={() => {
              syncDurationFromAudio();
              if (audioRef.current) {
                audioRef.current.playbackRate = playbackRate;
                setCurrentTime(audioRef.current.currentTime || 0);
              }
            }}
            onLoadedData={syncDurationFromAudio}
            onCanPlay={syncDurationFromAudio}
            onDurationChange={syncDurationFromAudio}
            onTimeUpdate={() => {
              if (isSeeking || !audioRef.current) return;
              setCurrentTime(audioRef.current.currentTime || 0);
              syncDurationFromAudio();
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setIsPlaying(false);
              if (effectiveDuration > 0) {
                setCurrentTime(effectiveDuration);
              }
            }}
            onError={() => {
              setIsPlaying(false);
              setAudioError(true);
            }}
          />

          <div className="rounded-[10px] border border-[#E6E5DD] bg-[#FAF9F5] p-3.5 sm:p-4">
            {/* Primary transport & scrubber */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => void togglePlay()}
                aria-label={isPlaying ? "Pause recording" : "Play recording"}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#644ABB] text-white shadow-sm transition-colors hover:bg-[#5338A8] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6] focus-visible:ring-offset-2"
              >
                {isPlaying ? (
                  <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </svg>
                ) : (
                  <svg className="ml-0.5 h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <polygon points="6 4 20 12 6 20 6 4" />
                  </svg>
                )}
              </button>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => skipBy(-10)}
                  aria-label="Rewind 10 seconds"
                  title="Rewind 10s"
                  className="flex h-8 w-8 items-center justify-center rounded-[6px] font-['Space_Grotesk'] text-[11px] font-semibold text-[#5C5F5C] transition-colors hover:bg-[#ECEBE5] hover:text-[#1B1C18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6]"
                >
                  -10s
                </button>
                <button
                  type="button"
                  onClick={() => skipBy(10)}
                  aria-label="Forward 10 seconds"
                  title="Forward 10s"
                  className="flex h-8 w-8 items-center justify-center rounded-[6px] font-['Space_Grotesk'] text-[11px] font-semibold text-[#5C5F5C] transition-colors hover:bg-[#ECEBE5] hover:text-[#1B1C18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6]"
                >
                  +10s
                </button>
              </div>

              <span className="w-10 shrink-0 text-right font-['Space_Grotesk'] text-[12px] font-semibold tabular-nums text-[#1B1C18]">
                {formatClock(currentTime)}
              </span>

              <div className="group relative flex h-7 flex-1 items-center">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E3E1D8] transition-all group-hover:h-2">
                  <div
                    className="h-full rounded-full bg-[#644ABB] transition-[width] duration-75"
                    style={{ width: `${streamProgressPercent}%` }}
                  />
                </div>
                {effectiveDuration > 0 ? (
                  <div
                    className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#644ABB] shadow-sm transition-transform group-hover:scale-110"
                    style={{ left: `${streamProgressPercent}%` }}
                  />
                ) : null}
                <input
                  type="range"
                  aria-label="Seek recording"
                  min={0}
                  max={effectiveDuration > 0 ? effectiveDuration : 100}
                  step={0.1}
                  value={Math.min(currentTime, effectiveDuration > 0 ? effectiveDuration : 100)}
                  disabled={effectiveDuration <= 0}
                  onMouseDown={() => setIsSeeking(true)}
                  onTouchStart={() => setIsSeeking(true)}
                  onChange={(e) => handleSeekChange(Number(e.target.value))}
                  onMouseUp={() => setIsSeeking(false)}
                  onTouchEnd={() => setIsSeeking(false)}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
                />
              </div>

              <span className="w-10 shrink-0 font-['Space_Grotesk'] text-[12px] font-medium tabular-nums text-[#747878]">
                {effectiveDuration > 0 ? formatClock(effectiveDuration) : "—"}
              </span>
            </div>

            {/* Secondary controls: speed, inline volume, format, download */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECEBE5] pt-2.5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={cyclePlaybackRate}
                  aria-label={`Playback speed ${playbackRate}x`}
                  className="inline-flex h-7 min-w-[44px] items-center justify-center rounded-[5px] border border-[#DCDDD6] bg-white px-2 font-['Space_Grotesk'] text-[12px] font-semibold tabular-nums text-[#1B1C18] transition-colors hover:border-[#B9A5E8] hover:text-[#644ABB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6]"
                >
                  {playbackRate}x
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? "Unmute recording" : "Mute recording"}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] text-[#5C5F5C] transition-colors hover:bg-[#ECEBE5] hover:text-[#1B1C18] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6]"
                  >
                    {muted || volume === 0 ? (
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M11 5L6 9H2v6h4l5 4V5z" />
                        <line x1="23" y1="9" x2="17" y2="15" />
                        <line x1="17" y1="9" x2="23" y2="15" />
                      </svg>
                    ) : (
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M11 5L6 9H2v6h4l5 4V5z" />
                        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                      </svg>
                    )}
                  </button>
                  <input
                    id={`recording-volume-${callId}`}
                    type="range"
                    aria-label="Recording volume"
                    aria-valuetext={`${volumePercent} percent`}
                    min={0}
                    max={100}
                    step={1}
                    value={volumePercent}
                    onChange={(event) => handleVolumeChange(Number(event.target.value) / 100)}
                    className="h-1.5 w-20 cursor-pointer accent-[#644ABB] sm:w-24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6]"
                  />
                  <span className="w-8 font-['Space_Grotesk'] text-[11px] font-medium tabular-nums text-[#747878]">
                    {volumePercent}%
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="rounded-[4px] bg-[#ECEBE5] px-1.5 py-0.5 font-['Space_Grotesk'] text-[11px] font-semibold text-[#5C5F5C]">
                  {fileFormat}
                </span>
                <a
                  href={streamUrl}
                  download={`call-${callId}.${downloadExt}`}
                  className="inline-flex items-center gap-1.5 font-['Space_Grotesk'] text-[12px] font-semibold text-[#644ABB] transition-colors hover:text-[#4C30A2]"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Download
                </a>
              </div>
            </div>
          </div>

          {needsVolumePrompt ? (
            <div
              className="flex flex-col gap-2 rounded-[6px] border border-[#F0D8D4] bg-[#FFF8F7] px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              role="status"
              aria-live="polite"
            >
              <p className="font-['Space_Grotesk'] text-[13px] leading-5 text-[#8F3A32]">
                Playback is muted or very quiet. Turn up the recording volume to hear it.
              </p>
              <button
                type="button"
                onClick={() => handleVolumeChange(Math.max(volume, 0.5))}
                className="inline-flex min-h-11 shrink-0 items-center justify-center self-start rounded-[5px] bg-[#8F3A32] px-3 font-['Space_Grotesk'] text-[13px] font-semibold text-white transition-colors hover:bg-[#742D27] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7852D6] focus-visible:ring-offset-2 sm:self-auto"
              >
                Turn volume up
              </button>
            </div>
          ) : null}

          {audioError ? (
            <div role="alert" className="rounded-[6px] border border-[#F0D8D4] bg-[#FFF8F7] px-3 py-2.5 font-['Space_Grotesk'] text-[13px] text-[#A33A32]">
              Audio stream could not be played.{" "}
              <button
                type="button"
                onClick={checkNow}
                className="font-semibold underline hover:text-[#852F29]"
              >
                Retry
              </button>
            </div>
          ) : null}
        </div>
      ) : phase === "processing" || phase === "timeout" ? (
        <RecordingProcessingProgress
          secondsRemaining={secondsRemaining}
          progressPercent={progressPercent}
          pollCount={pollCount}
          onCheckNow={checkNow}
          onRestartTimer={restartCountdown}
          isTimeout={phase === "timeout"}
        />
      ) : (
        <div className="mt-4 rounded-[6px] bg-[#FBFAF6] px-4 py-4 font-['Space_Grotesk'] text-[13px] leading-5 text-[#85877F]">
          <p>{error || "Recording is not available for this call."}</p>
          <button
            type="button"
            onClick={checkNow}
            className="mt-2 font-['Space_Grotesk'] text-[13px] font-semibold text-[#7852D6] hover:underline"
          >
            Check status again
          </button>
        </div>
      )}
    </section>
  );
}

/**
 * Telephony audio pre-processor for 8kHz G.711 mu-law streams.
 *
 * WHAT CHANGED (vs. the old version):
 *  - The old filter picked a brand-new gain for every 20ms chunk based on that chunk's own RMS.
 *    That makes volume "pump" up and down inside a single word and clips loud syllables,
 *    which hurts STT accuracy and forces callers to speak louder.
 *  - This version is STATEFUL (one instance per call). It keeps a slowly-moving noise-floor
 *    estimate and a smoothed gain, ramps the gain linearly inside each chunk (no zipper noise),
 *    reduces gain quickly on loud speech and raises it slowly on quiet speech.
 *  - There is no noise gate any more: attenuating quiet frames chops soft consonants
 *    and the beginnings/ends of words, which STT then misses.
 *
 * Usage: create one filter per call -> `const f = createAudioFilter(); f.process(chunk)`.
 * Set AUDIO_FILTER=off in the environment to bypass it completely (useful for A/B testing).
 */

const ULAW_BIAS = 0x84;
const ULAW_CLIP = 32635;

// 256-entry lookup table: mu-law byte -> 16-bit linear PCM
const MULAW_TO_LINEAR = new Int16Array(256);
for (let i = 0; i < 256; i++) {
  const u = ~i & 0xff;
  let t = ((u & 0x0f) << 3) + ULAW_BIAS;
  t <<= (u & 0x70) >> 4;
  MULAW_TO_LINEAR[i] = u & 0x80 ? ULAW_BIAS - t : t - ULAW_BIAS;
}

function linearToMulawSample(sample: number): number {
  let sign = 0;
  if (sample < 0) {
    sign = 0x80;
    sample = -sample;
  }
  if (sample > ULAW_CLIP) sample = ULAW_CLIP;
  sample += ULAW_BIAS;

  let exponent = 7;
  for (let expMask = 0x4000; (sample & expMask) === 0 && exponent > 0; expMask >>= 1) {
    exponent--;
  }
  const mantissa = (sample >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

/** Gentle soft limiter: linear below the knee, heavily compressed above it. */
function softLimit(s: number): number {
  const knee = 26000;
  const abs = Math.abs(s);
  if (abs <= knee) return s;
  const limited = knee + (abs - knee) * 0.15;
  return s < 0 ? -limited : limited;
}

export interface AudioFilterOptions {
  /** Speech RMS (16-bit scale) the AGC steers toward. Default 2200. */
  targetRms?: number;
  /** Maximum gain applied to quiet speech. Default 4.0 (~+12dB). */
  maxGain?: number;
  /** Minimum gain. Default 1.0 (never attenuates speech). */
  minGain?: number;
  /** Gain used when no speech is present. Default 1.5. */
  idleGain?: number;
  /** Absolute RMS below which a frame is never treated as speech. Default 120. */
  speechRmsFloor?: number;
}

export interface AudioFilter {
  process(chunk: Buffer): Buffer;
  reset(): void;
}

export function createAudioFilter(options?: AudioFilterOptions): AudioFilter {
  const targetRms = options?.targetRms ?? 2200;
  const maxGain = options?.maxGain ?? 4.0;
  const minGain = options?.minGain ?? 1.0;
  const idleGain = options?.idleGain ?? 1.5;
  const speechRmsFloor = options?.speechRmsFloor ?? 120;

  let gain = idleGain;
  let noiseFloor = 60;

  return {
    reset() {
      gain = idleGain;
      noiseFloor = 60;
    },

    process(chunk: Buffer): Buffer {
      if (!chunk || chunk.length === 0) return chunk;

      const len = chunk.length;
      const pcm = new Int16Array(len);
      let sumSquares = 0;
      for (let i = 0; i < len; i++) {
        const v = MULAW_TO_LINEAR[chunk[i] ?? 0] ?? 0;
        pcm[i] = v;
        sumSquares += v * v;
      }
      const rms = Math.sqrt(sumSquares / len);

      // Noise floor: follows quiet frames quickly, rises very slowly during speech.
      if (rms < noiseFloor * 1.5) {
        noiseFloor += (rms - noiseFloor) * 0.05;
      } else {
        noiseFloor += (rms - noiseFloor) * 0.002;
      }
      noiseFloor = Math.max(20, Math.min(500, noiseFloor));

      const isSpeech = rms > Math.max(speechRmsFloor, noiseFloor * 2.5);

      let newGain: number;
      if (isSpeech) {
        const desired = Math.max(minGain, Math.min(maxGain, targetRms / Math.max(rms, 1)));
        // Come down fast (avoid clipping), go up slowly (avoid pumping).
        const alpha = desired < gain ? 0.5 : 0.12;
        newGain = gain + (desired - gain) * alpha;
      } else {
        // No speech: drift slowly back to the idle gain; never gate or attenuate.
        newGain = gain + (idleGain - gain) * 0.01;
      }

      const out = Buffer.allocUnsafe(len);
      for (let i = 0; i < len; i++) {
        // Linear gain ramp across the chunk: no step changes at chunk boundaries.
        const g = gain + ((newGain - gain) * (i + 1)) / len;
        const s = softLimit((pcm[i] ?? 0) * g);
        out[i] = linearToMulawSample(Math.max(-32767, Math.min(32767, Math.round(s))));
      }
      gain = newGain;
      return out;
    },
  };
}

/**
 * Stateless legacy helper kept so existing imports do not break.
 * Applies one fixed gain (no gating, no per-chunk adaptation).
 * Prefer createAudioFilter() for live calls.
 */
export function filterAndBoostAudio(chunk: Buffer, options?: { gainMultiplier?: number }): Buffer {
  if (!chunk || chunk.length === 0) return chunk;
  const gain = options?.gainMultiplier ?? 1.5;
  const out = Buffer.allocUnsafe(chunk.length);
  for (let i = 0; i < chunk.length; i++) {
    const v = MULAW_TO_LINEAR[chunk[i] ?? 0] ?? 0;
    const s = softLimit(v * gain);
    out[i] = linearToMulawSample(Math.max(-32767, Math.min(32767, Math.round(s))));
  }
  return out;
}
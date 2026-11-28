export interface SilenceWatchdogCallbacks {
  onNudge: (promptText: string) => void | Promise<void>;
  onHangup: (reason: string) => void | Promise<void>;
}

export interface SilenceWatchdogOptions {
  nudgeTimeoutMs?: number; // default: 7000ms (7s of true silence after turn ends)
  language?: string;
}

export class SilenceWatchdog {
  private timer: NodeJS.Timeout | null = null;
  private cycle = 0;
  private closed = false;
  private readonly nudgeTimeoutMs: number;
  private readonly language: string;
  private readonly callbacks: SilenceWatchdogCallbacks;

  constructor(callbacks: SilenceWatchdogCallbacks, options?: SilenceWatchdogOptions) {
    this.callbacks = callbacks;
    this.nudgeTimeoutMs = options?.nudgeTimeoutMs ?? 7000;
    this.language = options?.language ?? "en-IN";
  }

  public reset(isSpeakingOrTurnActive = false): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.closed || isSpeakingOrTurnActive) return;

    this.timer = setTimeout(() => this.handleTimeout(), this.nudgeTimeoutMs);
    this.timer.unref();
  }

  public registerSpeech(): void {
    // Reset cycle count when user speaks
    this.cycle = 0;
    this.reset();
  }

  public pause(durationMs = 5000): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.closed) return;
    this.timer = setTimeout(() => {
      this.reset();
    }, durationMs);
    this.timer.unref();
  }

  private async handleTimeout(): Promise<void> {
    if (this.closed) return;
    this.cycle++;

    const isHindi = this.language.startsWith("hi");

    if (this.cycle === 1) {
      const text = isHindi ? "Hello? Kya aap sun pa rahe hain?" : "Hello? Are you still there?";
      await this.callbacks.onNudge(text);
      this.pause(4000);
    } else if (this.cycle === 2) {
      const text = isHindi
        ? "Aapko meri aawaz aa rahi hai?"
        : "Can you hear me okay?";
      await this.callbacks.onNudge(text);
      this.pause(5000);
    } else if (this.cycle === 3) {
      const text = isHindi
        ? "Main line par hi hoon."
        : "I'm still here with you.";
      await this.callbacks.onNudge(text);
      this.pause(6000);
    } else if (this.cycle >= 4) {
      const text = isHindi
        ? "Sampark toot gaya lagta hai. Main baad me call karti hoon. [HANGUP]"
        : "Seems like we lost the connection. I'll call back later. [HANGUP]";
      await this.callbacks.onHangup(text);
    }
  }

  public stop(): void {
    this.closed = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}

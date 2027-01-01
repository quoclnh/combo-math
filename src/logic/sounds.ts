// Lightweight zero-dependency Web Audio synthesizer for playful Math Quest feedback.
// Uses soft envelopes and harmonic tones; safely no-ops if audio is unavailable.

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(params: {
  freq: number;
  startOffset?: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  endFreq?: number;
}) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const {
    freq,
    startOffset = 0,
    duration,
    type = 'sine',
    volume = 0.12,
    endFreq,
  } = params;

  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Soft playful tap for clicking cards, buttons, and retries. */
export function playClick(): void {
  playTone({ freq: 520, endFreq: 380, duration: 0.075, type: 'sine', volume: 0.08 });
}

/** Bright ascending triad chime for a correct answer. */
export function playCorrect(): void {
  playTone({ freq: 523.25, startOffset: 0, duration: 0.16, type: 'triangle', volume: 0.12 }); // C5
  playTone({ freq: 659.25, startOffset: 0.08, duration: 0.18, type: 'triangle', volume: 0.12 }); // E5
  playTone({ freq: 783.99, startOffset: 0.16, duration: 0.24, type: 'triangle', volume: 0.13 }); // G5
}

/** Extra bright sparkle when a streak multiplier is active (×1.2 or higher). */
export function playStreak(multiplier: number): void {
  if (multiplier < 1.2) return;
  const boost = Math.min(200, (multiplier - 1.2) * 180);
  playTone({
    freq: 987.77 + boost,
    startOffset: 0.22,
    duration: 0.22,
    type: 'sine',
    volume: 0.08,
  });
}

/** Gentle descending two-note cue for an incorrect answer. */
export function playWrong(): void {
  playTone({ freq: 329.63, startOffset: 0, duration: 0.15, type: 'triangle', volume: 0.11 }); // E4
  playTone({ freq: 261.63, startOffset: 0.11, duration: 0.22, type: 'triangle', volume: 0.11 }); // C4
}

/** Soft bell ping when enabling a hint. */
export function playHint(): void {
  playTone({ freq: 880, startOffset: 0, duration: 0.14, type: 'sine', volume: 0.08 }); // A5
  playTone({ freq: 1174.66, startOffset: 0.07, duration: 0.22, type: 'sine', volume: 0.07 }); // D6
}

/** Longer celebratory fanfare played on finishing a Math challenge or Kangaroo exam. */
export function playFinish(): void {
  // Ascending C-major fanfare: C5 -> E5 -> G5 -> C6
  playTone({ freq: 523.25, startOffset: 0.0, duration: 0.22, type: 'triangle', volume: 0.13 });
  playTone({ freq: 659.25, startOffset: 0.13, duration: 0.22, type: 'triangle', volume: 0.13 });
  playTone({ freq: 783.99, startOffset: 0.26, duration: 0.24, type: 'triangle', volume: 0.13 });
  // Sustained triumphant chord: C5 + E5 + G5 + C6
  playTone({ freq: 523.25, startOffset: 0.42, duration: 0.85, type: 'sine', volume: 0.08 });
  playTone({ freq: 659.25, startOffset: 0.42, duration: 0.85, type: 'sine', volume: 0.08 });
  playTone({ freq: 783.99, startOffset: 0.42, duration: 0.9, type: 'sine', volume: 0.09 });
  playTone({ freq: 1046.5, startOffset: 0.42, duration: 0.95, type: 'triangle', volume: 0.12 });
}

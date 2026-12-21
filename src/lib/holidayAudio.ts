/**
 * Pure Web Audio API procedural holiday music box & sound effects synthesizer.
 * Zero external MP3 dependencies — works offline and never throws 404s.
 */

const NOTE_FREQ: Record<string, number> = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
  G3: 196.0,
  C3: 130.81,
  F3: 174.61,
  A3: 220.0,
};

// Gentle celesta arrangement inspired by "Silent Night" in C major
const MELODY: Array<{ note: string; bass?: string; beats: number }> = [
  { note: 'G4', bass: 'C3', beats: 1.5 },
  { note: 'A4', beats: 0.5 },
  { note: 'G4', beats: 1.0 },
  { note: 'E4', bass: 'G3', beats: 3.0 },

  { note: 'G4', bass: 'C3', beats: 1.5 },
  { note: 'A4', beats: 0.5 },
  { note: 'G4', beats: 1.0 },
  { note: 'E4', bass: 'G3', beats: 3.0 },

  { note: 'D5', bass: 'G3', beats: 2.0 },
  { note: 'D5', beats: 1.0 },
  { note: 'B4', bass: 'G3', beats: 3.0 },

  { note: 'C5', bass: 'C3', beats: 2.0 },
  { note: 'C5', beats: 1.0 },
  { note: 'G4', bass: 'E4', beats: 3.0 },

  { note: 'A4', bass: 'F3', beats: 2.0 },
  { note: 'A4', beats: 1.0 },
  { note: 'C5', bass: 'F3', beats: 1.5 },
  { note: 'B4', beats: 0.5 },
  { note: 'A4', beats: 1.0 },

  { note: 'G4', bass: 'C3', beats: 1.5 },
  { note: 'A4', beats: 0.5 },
  { note: 'G4', beats: 1.0 },
  { note: 'E4', bass: 'G3', beats: 3.0 },

  { note: 'D5', bass: 'G3', beats: 2.0 },
  { note: 'D5', beats: 1.0 },
  { note: 'F5', bass: 'G3', beats: 1.5 },
  { note: 'D5', beats: 0.5 },
  { note: 'B4', beats: 1.0 },

  { note: 'C5', bass: 'C3', beats: 3.0 },
  { note: 'E5', bass: 'C3', beats: 3.0 },

  { note: 'C5', bass: 'G3', beats: 1.5 },
  { note: 'G4', beats: 0.5 },
  { note: 'E4', beats: 1.0 },
  { note: 'G4', bass: 'G3', beats: 1.5 },
  { note: 'F4', beats: 0.5 },
  { note: 'D4', beats: 1.0 },
  { note: 'C4', bass: 'C3', beats: 4.5 },
];

class HolidayAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicPlaying = false;
  private sfxEnabled = true;
  private stepIndex = 0;
  private timerId: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public isMusicPlaying(): boolean {
    return this.musicPlaying;
  }

  public toggleMusic(): boolean {
    if (this.musicPlaying) {
      this.stopMusic();
      return false;
    }
    this.startMusic();
    return true;
  }

  public startMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.musicPlaying) return;
    this.musicPlaying = true;
    this.scheduleNextNote();
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private playMusicBoxNote(freq: number, durationSec: number, gainPeak = 0.16): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Fundamental + bell overtone
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(gainPeak, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.9);

    osc1.connect(env);
    osc2.connect(overtoneGain);
    overtoneGain.connect(env);
    env.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 1.0);
    osc2.stop(now + durationSec + 1.0);
  }

  private scheduleNextNote(): void {
    if (!this.musicPlaying) return;
    const step = MELODY[this.stepIndex % MELODY.length];
    const beatMs = 430;
    const durationSec = (step.beats * beatMs) / 1000;

    const noteFreq = NOTE_FREQ[step.note];
    if (noteFreq) this.playMusicBoxNote(noteFreq, durationSec, 0.15);
    if (step.bass && NOTE_FREQ[step.bass]) {
      this.playMusicBoxNote(NOTE_FREQ[step.bass], durationSec * 1.4, 0.075);
    }

    this.stepIndex = (this.stepIndex + 1) % MELODY.length;
    this.timerId = window.setTimeout(() => this.scheduleNextNote(), step.beats * beatMs);
  }

  public playBellChime(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const partials = [880, 1760, 2637, 3520];
    partials.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const peak = 0.18 / (idx + 1.2);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(peak, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.8 - idx * 0.25);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 1.9);
    });
  }

  public playGiftOpenSparkle(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((freq, i) => {
      window.setTimeout(() => this.playMusicBoxNote(freq, 0.7, 0.13), i * 65);
    });
  }

  public playSnowSwirl(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Gentle filtered noise shimmer like swirling crystalline snow
    const bufferSize = ctx.sampleRate * 1.1;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + 0.6);
    filter.frequency.exponentialRampToValueAtTime(900, now + 1.1);
    filter.Q.value = 3.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);

    this.playMusicBoxNote(1046.5, 0.8, 0.08);
  }

  public playStarTwinkle(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.playMusicBoxNote(1318.5, 0.65, 0.11);
    window.setTimeout(() => this.playMusicBoxNote(1567.98, 0.75, 0.09), 55);
  }

  public playCardUnfold(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((f, idx) => {
      window.setTimeout(() => this.playMusicBoxNote(f, 1.0, 0.11), idx * 90);
    });
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

export const holidayAudio = new HolidayAudioEngine();

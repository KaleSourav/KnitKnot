import type { AudioSettings } from './types';

/**
 * Original procedural Web Audio synthesizer for Knotty Dash – The Bloom Run.
 * Zero external audio files; respects browser autoplay rules by unlocking on first gesture.
 */
export class KnottyAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private isPlayingMusic = false;
  private speedFactor = 1;
  private settings: AudioSettings;

  // Playful warm major-pentatonic handmade craft-market melody (C5 major pentatonic + cheerful bass)
  private readonly melodyNotes = [
    523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
    523.25, 587.33, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25,
  ];
  private readonly bassNotes = [
    261.63, 0, 196.0, 0, 220.0, 0, 196.0, 0,
    174.61, 0, 196.0, 0, 261.63, 0, 196.0, 0,
  ];

  constructor(initialSettings: AudioSettings) {
    this.settings = { ...initialSettings };
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const ua = (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (ua && !ua.hasBeenActive) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    if (!this.settings.musicEnabled) {
      this.stopMusic();
    } else if (this.isPlayingMusic && !this.musicTimer) {
      this.startMusicLoop();
    }
  }

  public setSpeedFactor(factor: number): void {
    this.speedFactor = Math.max(0.95, Math.min(1.4, factor));
  }

  public startMusic(): void {
    this.isPlayingMusic = true;
    this.unlock();
    if (!this.settings.musicEnabled) return;
    if (!this.musicTimer) {
      this.startMusicLoop();
    }
  }

  public stopMusic(): void {
    this.isPlayingMusic = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private startMusicLoop(): void {
    if (!this.isPlayingMusic || !this.settings.musicEnabled) return;
    const stepMs = Math.round(215 / this.speedFactor);
    this.playMusicBeat(this.musicStep);
    this.musicStep = (this.musicStep + 1) % this.melodyNotes.length;
    this.musicTimer = window.setTimeout(() => this.startMusicLoop(), stepMs);
  }

  private playMusicBeat(step: number): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.settings.musicEnabled) return;
    const vol = this.settings.musicVolume * 0.16;
    if (vol <= 0.001) return;

    const now = this.ctx.currentTime;
    const melFreq = this.melodyNotes[step];
    const bassFreq = this.bassNotes[step];

    // Kalimba / marimba soft pluck
    if (melFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(melFreq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    // Warm acoustic bass bounce
    if (bassFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(bassFreq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol * 0.85, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  private jitter(base: number, amount = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * amount);
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainScale: number,
    delay = 0,
  ): void {
    if (!this.ctx || !this.settings.sfxEnabled) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const vol = this.settings.sfxVolume * gainScale;
    if (vol <= 0.001) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playFootstep(): void {
    this.playTone(this.jitter(140, 0.1), 82, 0.055, 'triangle', 0.07);
  }

  public playLaneShift(): void {
    this.playTone(this.jitter(320), 430, 0.07, 'sine', 0.12);
  }

  public playJump(): void {
    this.playTone(this.jitter(270), 560, 0.14, 'sine', 0.18);
  }

  public playSlide(): void {
    this.playTone(this.jitter(340), 145, 0.15, 'triangle', 0.14);
  }

  public playFlowerPickup(): void {
    const base = this.jitter(698.46, 0.06);
    this.playTone(base, base * 1.18, 0.12, 'sine', 0.2);
  }

  public playYarnPickup(): void {
    const base = this.jitter(523.25, 0.06);
    this.playTone(base, base * 1.32, 0.1, 'triangle', 0.18);
  }

  public playHeartPickup(): void {
    this.playTone(659.25, 659.25, 0.1, 'sine', 0.18, 0);
    this.playTone(880, 987.77, 0.14, 'sine', 0.2, 0.07);
  }

  public playBouquetPickup(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.03, 0.16, 'triangle', 0.22, idx * 0.055);
    });
  }

  public playGoldenFlower(): void {
    const notes = [659.25, 880, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.04, 0.2, 'sine', 0.24, idx * 0.05);
    });
  }

  public playPowerUp(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.08, 0.18, 'sine', 0.24, idx * 0.06);
    });
  }

  public playNearMiss(): void {
    this.playTone(587.33, 987.77, 0.11, 'sine', 0.16);
  }

  public playShieldBreak(): void {
    this.playTone(420, 180, 0.18, 'sawtooth', 0.18);
    this.playTone(640, 320, 0.14, 'triangle', 0.16, 0.04);
  }

  public playCollision(): void {
    this.playTone(170, 55, 0.26, 'sawtooth', 0.26);
    this.playTone(120, 48, 0.22, 'triangle', 0.24, 0.03);
  }

  public playAchievement(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.22, 'triangle', 0.22, idx * 0.075);
    });
  }

  public playGameOver(): void {
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, 0.26, 'triangle', 0.2, idx * 0.13);
    });
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

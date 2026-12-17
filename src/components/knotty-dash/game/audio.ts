import type { AudioSettings } from './types';

// Tiny 44-byte silent WAV data URI for unlocking iOS Safari / WebView media playback
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

// Shared persistent Web Audio graph across embedded preview <-> full-screen arcade transitions
// so unlocking on "Play Now" survives the page navigation into auto-start gameplay.
let sharedCtx: AudioContext | null = null;
let sharedMasterGain: GainNode | null = null;
let silentElementUnlocked = false;
let silentAudioEl: HTMLAudioElement | null = null;

function getOrCreateSharedGraph(): { ctx: AudioContext; master: GainNode } | null {
  if (typeof window === 'undefined') return null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx({ latencyHint: 'interactive' });
    sharedMasterGain = null;
  }

  if (!sharedMasterGain) {
    const compressor = sharedCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, sharedCtx.currentTime);
    compressor.knee.setValueAtTime(18, sharedCtx.currentTime);
    compressor.ratio.setValueAtTime(4, sharedCtx.currentTime);
    compressor.attack.setValueAtTime(0.004, sharedCtx.currentTime);
    compressor.release.setValueAtTime(0.15, sharedCtx.currentTime);

    const master = sharedCtx.createGain();
    master.gain.setValueAtTime(0.95, sharedCtx.currentTime);
    master.connect(compressor);
    compressor.connect(sharedCtx.destination);
    sharedMasterGain = master;
  }

  return { ctx: sharedCtx, master: sharedMasterGain };
}

function kickIosAudioSessionAndHtmlElement(): void {
  if (typeof window === 'undefined') return;
  try {
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore unsupported audioSession APIs cleanly
  }

  if (silentElementUnlocked || typeof Audio === 'undefined') return;
  try {
    if (!silentAudioEl) {
      silentAudioEl = new Audio(SILENT_WAV_DATA_URI);
      silentAudioEl.setAttribute('playsinline', 'true');
      silentAudioEl.volume = 0.01;
    }
    const playPromise = silentAudioEl.play();
    if (playPromise) {
      playPromise
        .then(() => {
          silentElementUnlocked = true;
          silentAudioEl?.pause();
        })
        .catch(() => {
          // Will retry on next user gesture
        });
    }
  } catch {
    // Ignore HTMLMediaElement fallback failures cleanly
  }
}

/**
 * Original procedural Web Audio synthesizer for Knotty Dash – The Bloom Run.
 * Zero external audio files; unlocks reliably across iOS Safari, Android Chrome, and desktop.
 */
export class KnottyAudioEngine {
  private musicTimer: number | null = null;
  private musicStep = 0;
  private isPlayingMusic = false;
  private speedFactor = 1;
  private settings: AudioSettings;
  private hasSilentBufferUnlocked = false;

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

  public isRunning(): boolean {
    return sharedCtx?.state === 'running';
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    kickIosAudioSessionAndHtmlElement();

    const graph = getOrCreateSharedGraph();
    if (!graph) return;
    const { ctx } = graph;

    if (!this.hasSilentBufferUnlocked) {
      try {
        const buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.start(0);
        this.hasSilentBufferUnlocked = true;
      } catch {
        // Ignore until resumed cleanly
      }
    }

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (this.isPlayingMusic && this.settings.musicEnabled && !this.musicTimer) {
            this.startMusicLoop();
          }
        })
        .catch(() => {
          // Will unlock cleanly on next user tap/key
        });
    }
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    this.unlock();
    if (!this.settings.musicEnabled) {
      this.stopMusicLoopOnly();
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
    this.stopMusicLoopOnly();
  }

  private stopMusicLoopOnly(): void {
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
    const graph = getOrCreateSharedGraph();
    if (!graph || !this.settings.musicEnabled) return;
    const { ctx, master } = graph;
    if (ctx.state !== 'running') return;

    const vol = this.settings.musicVolume * 0.34;
    if (vol <= 0.001) return;

    const now = ctx.currentTime;
    const melFreq = this.melodyNotes[step];
    const bassFreq = this.bassNotes[step];

    // Kalimba / marimba soft pluck
    if (melFreq > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(melFreq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    // Warm acoustic bass bounce
    if (bassFreq > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(bassFreq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol * 0.9, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(gain);
      gain.connect(master);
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
    if (!this.settings.sfxEnabled) return;
    this.unlock();
    const graph = getOrCreateSharedGraph();
    if (!graph) return;
    const { ctx, master } = graph;
    const vol = Math.min(0.85, this.settings.sfxVolume * gainScale * 1.65);
    if (vol <= 0.001) return;

    const triggerOsc = () => {
      if (!this.settings.sfxEnabled || ctx.state !== 'running') return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freq), now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    };

    if (ctx.state === 'running') {
      triggerOsc();
    } else {
      void ctx
        .resume()
        .then(() => {
          triggerOsc();
        })
        .catch(() => {});
    }
  }

  public playFootstep(): void {
    this.playTone(this.jitter(175, 0.1), 95, 0.055, 'triangle', 0.095);
  }

  public playLaneShift(): void {
    this.playTone(this.jitter(320), 430, 0.07, 'sine', 0.14);
  }

  public playJump(): void {
    this.playTone(this.jitter(270), 560, 0.14, 'sine', 0.22);
  }

  public playSlide(): void {
    this.playTone(this.jitter(340), 145, 0.15, 'triangle', 0.18);
  }

  public playFlowerPickup(): void {
    const base = this.jitter(698.46, 0.06);
    this.playTone(base, base * 1.18, 0.12, 'sine', 0.24);
  }

  public playYarnPickup(): void {
    const base = this.jitter(523.25, 0.06);
    this.playTone(base, base * 1.32, 0.1, 'triangle', 0.22);
  }

  public playHeartPickup(): void {
    this.playTone(659.25, 659.25, 0.1, 'sine', 0.22, 0);
    this.playTone(880, 987.77, 0.14, 'sine', 0.24, 0.07);
  }

  public playBouquetPickup(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.03, 0.16, 'triangle', 0.25, idx * 0.055);
    });
  }

  public playGoldenFlower(): void {
    const notes = [659.25, 880, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.04, 0.2, 'sine', 0.26, idx * 0.05);
    });
  }

  public playPowerUp(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.08, 0.18, 'sine', 0.26, idx * 0.06);
    });
  }

  public playNearMiss(): void {
    this.playTone(587.33, 987.77, 0.11, 'sine', 0.18);
  }

  public playShieldBreak(): void {
    this.playTone(420, 180, 0.18, 'sawtooth', 0.2);
    this.playTone(640, 320, 0.14, 'triangle', 0.18, 0.04);
  }

  public playCollision(): void {
    this.playTone(170, 55, 0.26, 'sawtooth', 0.28);
    this.playTone(120, 48, 0.22, 'triangle', 0.26, 0.03);
  }

  public playAchievement(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.22, 'triangle', 0.24, idx * 0.075);
    });
  }

  public playGameOver(): void {
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, 0.26, 'triangle', 0.22, idx * 0.13);
    });
  }

  public dispose(): void {
    // Stop timers only; preserve shared unlocked AudioContext across page navigation
    this.stopMusic();
  }
}

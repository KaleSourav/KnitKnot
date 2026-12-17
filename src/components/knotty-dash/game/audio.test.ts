// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

function installMockAudioContext() {
  let ctxCount = 0;
  let oscStarts = 0;
  const instances: Array<{ state: string; resume: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn> }> = [];

  class MockNode {
    gain = {
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    };
    frequency = {
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    };
    threshold = { setValueAtTime: vi.fn() };
    knee = { setValueAtTime: vi.fn() };
    ratio = { setValueAtTime: vi.fn() };
    attack = { setValueAtTime: vi.fn() };
    release = { setValueAtTime: vi.fn() };
    type = 'sine';
    buffer: unknown = null;
    connect = vi.fn();
    start = vi.fn(() => {
      oscStarts += 1;
    });
    stop = vi.fn();
  }

  class MockAudioContext {
    state: 'suspended' | 'running' | 'closed' = 'suspended';
    currentTime = 0;
    sampleRate = 44100;
    destination = new MockNode();

    constructor() {
      ctxCount += 1;
      instances.push(this);
    }

    createGain = vi.fn(() => new MockNode());
    createDynamicsCompressor = vi.fn(() => new MockNode());
    createOscillator = vi.fn(() => new MockNode());
    createBuffer = vi.fn(() => ({}));
    createBufferSource = vi.fn(() => new MockNode());
    resume = vi.fn(async () => {
      this.state = 'running';
    });
    close = vi.fn(async () => {
      this.state = 'closed';
    });
  }

  Object.defineProperty(window, 'AudioContext', {
    value: MockAudioContext,
    writable: true,
    configurable: true,
  });
  vi.stubGlobal('AudioContext', MockAudioContext);

  return {
    getCtxCount: () => ctxCount,
    getOscStarts: () => oscStarts,
    getInstances: () => instances,
  };
}

describe('KnottyAudioEngine unlock & playback resilience', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it('unlocks cleanly without userActivation gating and preserves shared AudioContext across dispose()', async () => {
    const mock = installMockAudioContext();
    const { KnottyAudioEngine } = await import('./audio');

    const previewAudio = new KnottyAudioEngine({
      musicEnabled: true,
      sfxEnabled: true,
      musicVolume: 0.42,
      sfxVolume: 0.65,
    });

    previewAudio.unlock();
    await Promise.resolve();

    expect(mock.getCtxCount()).toBe(1);
    expect(previewAudio.isRunning()).toBe(true);

    // Simulating unmount of embedded preview section before full game mounts
    previewAudio.dispose();
    expect(mock.getInstances()[0].close).not.toHaveBeenCalled();

    const gameAudio = new KnottyAudioEngine({
      musicEnabled: true,
      sfxEnabled: true,
      musicVolume: 0.42,
      sfxVolume: 0.65,
    });
    gameAudio.startMusic();
    gameAudio.playJump();
    await Promise.resolve();

    // Shared AudioContext remains unlocked and starts notes right away
    expect(mock.getCtxCount()).toBe(1);
    expect(gameAudio.isRunning()).toBe(true);
    expect(mock.getOscStarts()).toBeGreaterThanOrEqual(3);
    gameAudio.dispose();
  });

  it('plays suspended SFX right after resume() resolves instead of dropping the first tap sound', async () => {
    const mock = installMockAudioContext();
    const { KnottyAudioEngine } = await import('./audio');
    const audio = new KnottyAudioEngine({
      musicEnabled: false,
      sfxEnabled: true,
      musicVolume: 0.42,
      sfxVolume: 0.65,
    });

    audio.unlock();
    await Promise.resolve();
    mock.getInstances()[0].state = 'suspended';

    const beforeStarts = mock.getOscStarts();
    audio.playFlowerPickup();
    await Promise.resolve();
    await Promise.resolve();

    expect(mock.getInstances()[0].state).toBe('running');
    expect(mock.getOscStarts()).toBeGreaterThan(beforeStarts);
    audio.dispose();
  });
});

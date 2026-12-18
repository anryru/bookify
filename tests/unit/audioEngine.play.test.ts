import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Listener = (event: { type: string; message?: string }) => void;

class FakeAudio {
  static instances: FakeAudio[] = [];

  readyState = 0;
  src = '';
  preload = '';
  paused = true;
  duration = 100;
  volume = 1;
  playbackRate = 1;
  currentTime = 0;
  error: { code: number; message: string } | null = null;
  private listeners = new Map<string, Set<Listener>>();
  playError: Error | null = null;

  play = vi.fn(() => {
    if (this.playError) return Promise.reject(this.playError);
    this.paused = false;
    return Promise.resolve();
  });
  pause = vi.fn(() => {
    this.paused = true;
  });
  load = vi.fn();
  canPlayType = vi.fn(() => '');

  addEventListener(type: string, listener: Listener) {
    const set = this.listeners.get(type) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: Listener) {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type: string) {
    for (const listener of [...(this.listeners.get(type) ?? [])]) {
      listener({ type });
    }
  }

  constructor() {
    FakeAudio.instances.push(this);
  }
}

import { AudioEngine } from '../../src/renderer/services/audioEngine';

describe('AudioEngine play failures', () => {
  beforeEach(() => {
    FakeAudio.instances = [];
    vi.stubGlobal('Audio', FakeAudio);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('rejects when HTMLAudioElement.play() rejects instead of treating it as success', async () => {
    const engine = new AudioEngine();
    engine.loadStream('http://abs.test/api/items/book-1/file/1.mp3');
    const audio = FakeAudio.instances[FakeAudio.instances.length - 1];
    audio.readyState = 4;
    audio.playError = new Error('blocked by autoplay policy');
    const onError = vi.fn();
    engine.onError(onError);

    await expect(engine.play()).rejects.toThrow('blocked by autoplay policy');
    expect(onError).toHaveBeenCalledWith('blocked by autoplay policy');
  });

  it('rejects when loading the stream fails before canplay', async () => {
    const engine = new AudioEngine();
    engine.loadStream('http://abs.test/api/items/book-1/file/1.mp3');
    const audio = FakeAudio.instances[FakeAudio.instances.length - 1];
    const onError = vi.fn();
    engine.onError(onError);

    const playPromise = engine.play();
    // Let the async play() pass its resolved load promise and register listeners.
    await Promise.resolve();
    await Promise.resolve();
    audio.dispatch('error');

    await expect(playPromise).rejects.toThrow(/playback failed/i);
    expect(onError).toHaveBeenCalled();
  });

  it('rejects after the play timeout when canplay never arrives', async () => {
    vi.useFakeTimers();
    const engine = new AudioEngine();
    engine.loadStream('http://abs.test/api/items/book-1/file/1.mp3');
    const onError = vi.fn();
    engine.onError(onError);

    const result = engine.play().catch((error) => error);
    await vi.advanceTimersByTimeAsync(15000);

    await expect(result).resolves.toMatchObject({ message: 'Audio playback timed out' });
    expect(onError).toHaveBeenCalledWith('Audio playback timed out');
  });

  it('rejects a pending play when the engine is destroyed', async () => {
    const engine = new AudioEngine();
    engine.loadStream('http://abs.test/api/items/book-1/file/1.mp3');
    const result = engine.play().catch((error) => error);
    await Promise.resolve();
    await Promise.resolve();

    engine.destroy();

    await expect(result).resolves.toMatchObject({ message: 'Audio engine destroyed' });
  });

  it('rejects when no audio source has been loaded', async () => {
    const engine = new AudioEngine();
    await expect(engine.play()).rejects.toThrow('Audio source is not loaded');
  });
});

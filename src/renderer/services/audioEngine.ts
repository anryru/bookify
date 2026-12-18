import type Hls from 'hls.js';

const PLAY_TIMEOUT_MS = 15000;

export class AudioEngine {
  private hls: Hls | null = null;
  private audio: HTMLAudioElement;
  private timeUpdateCallback: ((time: number) => void) | null = null;
  private endedCallback: (() => void) | null = null;
  private errorCallback: ((error: string) => void) | null = null;
  private destroyed = false;
  private pendingPlayAbort: ((error: Error) => void) | null = null;
  private loadPromise: Promise<void> | null = null;
  private loadGeneration = 0;

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'none';
    this.setupAudioListeners();
  }

  private setupAudioListeners(): void {
    this.audio.addEventListener('timeupdate', () => {
      this.timeUpdateCallback?.(this.audio.currentTime);
    });
    this.audio.addEventListener('ended', () => {
      this.endedCallback?.();
    });
    this.audio.addEventListener('error', () => {
      // Ignore errors after destroy / during track switch
      if (this.destroyed) return;
      // Ignore errors from empty/blank src (initial state or after destroy)
      if (!this.audio.src || this.audio.src === '' || this.audio.src === window.location.href || this.audio.src.includes('localhost:5173')) return;
      const err = this.audio.error;
      // Ignore spurious errors where error object is null (fires on some browsers during normal load)
      if (!err) return;
      const code = err.code;
      const codes: Record<number, string> = {
        1: 'ABORTED',
        2: 'NETWORK',
        3: 'DECODE',
        4: 'SRC_NOT_SUPPORTED',
      };
      const label = codes[code] || 'OTHER';
      console.error(`Audio error: ${label} (${code}) src=...${this.audio.src?.slice(-40)}`);
      // Only report format-unsupported to the player
      if (code === 4) {
        this.errorCallback?.(`${label}: ${err.message || 'Audio playback error'}`);
      }
    });
  }

  loadStream(streamUrl: string, authToken?: string): Promise<void> {
    this.destroy();
    this.destroyed = false;
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.setupAudioListeners();

    const generation = ++this.loadGeneration;
    const isHls = streamUrl.includes('.m3u8') || streamUrl.includes('/hls/') || streamUrl.includes('/stream/');

    if (!isHls) {
      this.audio.src = streamUrl;
      this.audio.load();
      this.loadPromise = Promise.resolve();
      return this.loadPromise;
    }

    this.loadPromise = this.loadHls(streamUrl, authToken, generation);
    return this.loadPromise;
  }

  private async loadHls(
    streamUrl: string,
    authToken: string | undefined,
    generation: number
  ): Promise<void> {
    let HlsModule: typeof import('hls.js') | null = null;
    try {
      HlsModule = await import('hls.js');
    } catch (error) {
      if (this.destroyed || generation !== this.loadGeneration) return;
      console.error('Failed to lazy-load HLS support:', error);
    }

    if (this.destroyed || generation !== this.loadGeneration) return;

    const HlsCtor = HlsModule?.default;
    if (HlsCtor?.isSupported()) {
      this.hls = new HlsCtor({
        enableWorker: true,
        lowLatencyMode: false,
        xhrSetup: (xhr) => {
          if (authToken) {
            xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);
          }
        },
      });
      this.hls.on(HlsCtor.Events.ERROR, (_event, data) => {
        console.error('HLS error:', data.type, data.details, data.fatal);
        if (data.fatal) {
          this.errorCallback?.(`HLS ${data.type}: ${data.details}`);
        }
      });
      this.hls.loadSource(streamUrl);
      this.hls.attachMedia(this.audio);
      return;
    }

    // Native HLS (Safari) or an HLS-capable media element fallback.
    this.audio.src = streamUrl;
    this.audio.load();
  }

  async play(): Promise<void> {
    const currentLoad = this.loadPromise;
    if (currentLoad) {
      try {
        await currentLoad;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Audio load failed';
        this.errorCallback?.(message);
        throw error;
      }
    }

    if (this.destroyed) {
      throw new Error('Audio engine destroyed');
    }
    if (!this.audio.src) {
      throw new Error('Audio source is not loaded');
    }

    if (this.audio.readyState >= 3) {
      // HAVE_FUTURE_DATA or HAVE_ENOUGH_DATA — can play immediately
      try {
        await this.audio.play();
        return;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Play failed');
        this.errorCallback?.(error.message || 'Play failed');
        throw error;
      }
    }

    return new Promise((resolve, reject) => {
      const audio = this.audio;
      let settled = false;
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const cleanup = () => {
        audio.removeEventListener('canplay', onCanPlay);
        audio.removeEventListener('error', onError);
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
        if (this.pendingPlayAbort === abortWait) {
          this.pendingPlayAbort = null;
        }
      };

      const settle = (error?: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      };

      const abortWait = (error: Error) => {
        settle(error);
      };

      const onCanPlay = () => {
        if (settled) return;
        audio.removeEventListener('canplay', onCanPlay);
        audio.removeEventListener('error', onError);
        if (this.destroyed) {
          settle(new Error('Audio engine destroyed'));
          return;
        }
        audio.play().then(
          () => settle(),
          (err) => {
            const error = err instanceof Error ? err : new Error('Play failed');
            this.errorCallback?.(error.message || 'Play failed');
            settle(error);
          }
        );
      };

      const onError = () => {
        const error = new Error('Audio playback failed');
        this.errorCallback?.(error.message);
        settle(error);
      };

      this.pendingPlayAbort = abortWait;
      audio.addEventListener('canplay', onCanPlay);
      audio.addEventListener('error', onError);
      timeoutId = setTimeout(() => {
        const error = new Error('Audio playback timed out');
        this.errorCallback?.(error.message);
        settle(error);
      }, PLAY_TIMEOUT_MS);
    });
  }

  pause(): void {
    this.audio.pause();
  }

  seek(time: number): void {
    if (this.audio.readyState >= 1) {
      this.audio.currentTime = time;
    } else {
      this.audio.addEventListener('loadedmetadata', () => {
        this.audio.currentTime = time;
      }, { once: true });
    }
  }

  setPlaybackRate(rate: number): void {
    this.audio.playbackRate = rate;
  }

  setVolume(volume: number): void {
    this.audio.volume = Math.max(0, Math.min(1, volume));
  }

  getCurrentTime(): number {
    return this.audio.currentTime;
  }

  getDuration(): number {
    return this.audio.duration || 0;
  }

  getVolume(): number {
    return this.audio.volume;
  }

  getPlaybackRate(): number {
    return this.audio.playbackRate;
  }

  isPaused(): boolean {
    return this.audio.paused;
  }

  onTimeUpdate(callback: (time: number) => void): void {
    this.timeUpdateCallback = callback;
  }

  onEnded(callback: () => void): void {
    this.endedCallback = callback;
  }

  onError(callback: (error: string) => void): void {
    this.errorCallback = callback;
  }

  destroy(): void {
    this.destroyed = true;
    this.loadGeneration += 1;
    this.loadPromise = null;
    this.pendingPlayAbort?.(new Error('Audio engine destroyed'));
    this.pendingPlayAbort = null;
    if (this.hls) {
      this.hls.destroy();
      this.hls = null;
    }
    this.audio.pause();
    this.audio.src = '';
  }
}

import Hls from 'hls.js';
import { debug } from '../utils/debug';

export class AudioEngine {
  private hls: Hls | null = null;
  private audio: HTMLAudioElement;
  private timeUpdateCallback: ((time: number) => void) | null = null;
  private endedCallback: (() => void) | null = null;
  private errorCallback: ((error: string) => void) | null = null;
  private destroyed = false;

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'none';
    this.setupAudioListeners();
  }

  private setupAudioListeners(): void {
    this.audio.addEventListener('canplay', () => {
      debug('Audio canplay, duration:', this.audio.duration);
    });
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

  loadStream(streamUrl: string): void {
    this.destroy();
    this.destroyed = false;
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.setupAudioListeners();

    const isHls = streamUrl.includes('.m3u8') || streamUrl.includes('/hls/') || streamUrl.includes('/stream/');

    if (isHls && Hls.isSupported()) {
      this.hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
      });
      this.hls.on(Hls.Events.ERROR, (_event, data) => {
        console.error('HLS error:', data.type, data.details, data.fatal);
        if (data.fatal) {
          this.errorCallback?.(`HLS ${data.type}: ${data.details}`);
        }
      });
      this.hls.loadSource(streamUrl);
      this.hls.attachMedia(this.audio);
    } else if (isHls && this.audio.canPlayType('application/vnd.apple.mpegurl')) {
      this.audio.src = streamUrl;
    } else {
      this.audio.src = streamUrl;
      this.audio.load();
    }
  }

  play(): Promise<void> {
    if (this.destroyed || !this.audio.src) return Promise.resolve();
    debug('play() called, readyState:', this.audio.readyState, 'src:', this.audio.src?.slice(-40));
    if (this.audio.readyState >= 3) {
      // HAVE_FUTURE_DATA or HAVE_ENOUGH_DATA — can play immediately
      return this.audio.play().then(() => {
        debug('play() immediate success');
      }).catch((err) => {
        debug('play() immediate failed:', err.message);
        this.errorCallback?.(err.message || 'Play failed');
      });
    }
    // Wait for canplay event
    return new Promise((resolve) => {
      const onCanPlay = () => {
        this.audio.removeEventListener('canplay', onCanPlay);
        this.audio.removeEventListener('error', onError);
        if (this.destroyed) { resolve(); return; }
        this.audio.play().then(() => {
          debug('play() deferred success');
          resolve();
        }).catch((err) => {
          debug('play() deferred failed:', err.message);
          this.errorCallback?.(err.message || 'Play failed');
          resolve();
        });
      };
      const onError = () => {
        this.audio.removeEventListener('canplay', onCanPlay);
        this.audio.removeEventListener('error', onError);
        resolve();
      };
      this.audio.addEventListener('canplay', onCanPlay);
      this.audio.addEventListener('error', onError);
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
    if (this.hls) {
      this.hls.destroy();
      this.hls = null;
    }
    this.audio.pause();
    this.audio.src = '';
  }
}

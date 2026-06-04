import Hls from 'hls.js';

export class AudioEngine {
  private hls: Hls | null = null;
  private audio: HTMLAudioElement;
  private timeUpdateCallback: ((time: number) => void) | null = null;
  private endedCallback: (() => void) | null = null;
  private errorCallback: ((error: string) => void) | null = null;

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
      const err = this.audio.error;
      this.errorCallback?.(err?.message || 'Audio playback error');
    });
  }

  loadStream(streamUrl: string): void {
    this.destroy();
    this.audio = new Audio();
    this.audio.preload = 'none';
    this.setupAudioListeners();

    if (Hls.isSupported()) {
      this.hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
      });
      this.hls.loadSource(streamUrl);
      this.hls.attachMedia(this.audio);
    } else if (this.audio.canPlayType('application/vnd.apple.mpegurl')) {
      this.audio.src = streamUrl;
    } else {
      this.errorCallback?.('HLS playback not supported');
    }
  }

  play(): Promise<void> {
    return this.audio.play().catch((err) => {
      this.errorCallback?.(err.message || 'Play failed');
    });
  }

  pause(): void {
    this.audio.pause();
  }

  seek(time: number): void {
    this.audio.currentTime = time;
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
    if (this.hls) {
      this.hls.destroy();
      this.hls = null;
    }
    this.audio.pause();
    this.audio.src = '';
    this.audio.load();
  }
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hlsState = vi.hoisted(() => ({
  instances: [] as any[],
  configs: [] as any[],
  loadSource: vi.fn(),
  attachMedia: vi.fn(),
  on: vi.fn(),
  destroy: vi.fn(),
  isSupported: vi.fn(() => true),
}));

vi.mock('hls.js', () => {
  class MockHls {
    static isSupported = hlsState.isSupported;
    static Events = { ERROR: 'hlsError' };

    on = hlsState.on;
    loadSource = hlsState.loadSource;
    attachMedia = hlsState.attachMedia;
    destroy = hlsState.destroy;

    constructor(config: unknown) {
      hlsState.configs.push(config);
      hlsState.instances.push(this);
    }
  }

  return { default: MockHls };
});

import { AudioEngine } from '../../src/renderer/services/audioEngine';

describe('AudioEngine HLS authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hlsState.instances.length = 0;
    hlsState.configs.length = 0;
    hlsState.isSupported.mockReturnValue(true);
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  it('sends Authorization: Bearer for HLS manifest and segment requests without putting the token in URLs', async () => {
    const engine = new AudioEngine();
    const manifestUrl = 'http://abs.test/hls/book-1/index.m3u8';
    const segmentUrl = 'http://abs.test/hls/book-1/segment-1.ts';

    await engine.loadStream(manifestUrl, 'secret-token');

    expect(hlsState.configs).toHaveLength(1);
    const config = hlsState.configs[0];
    expect(typeof config.xhrSetup).toBe('function');

    const manifestXhr = { setRequestHeader: vi.fn() };
    config.xhrSetup(manifestXhr, manifestUrl);
    expect(manifestXhr.setRequestHeader).toHaveBeenCalledWith(
      'Authorization',
      'Bearer secret-token'
    );

    const segmentXhr = { setRequestHeader: vi.fn() };
    config.xhrSetup(segmentXhr, segmentUrl);
    expect(segmentXhr.setRequestHeader).toHaveBeenCalledWith(
      'Authorization',
      'Bearer secret-token'
    );

    expect(hlsState.loadSource).toHaveBeenCalledWith(manifestUrl);
    expect(hlsState.loadSource.mock.calls[0][0]).not.toContain('token=');
  });

  it('does not set an Authorization header when no token is provided', async () => {
    const engine = new AudioEngine();
    const manifestUrl = 'http://abs.test/hls/book-1/index.m3u8';

    await engine.loadStream(manifestUrl);

    expect(hlsState.configs).toHaveLength(1);
    const config = hlsState.configs[0];

    if (typeof config.xhrSetup === 'function') {
      const xhr = { setRequestHeader: vi.fn() };
      config.xhrSetup(xhr, manifestUrl);
      expect(xhr.setRequestHeader).not.toHaveBeenCalled();
    }
  });
});

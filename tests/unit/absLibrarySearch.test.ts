// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ABSClient } from '../../src/renderer/services/absClient';

const client = new ABSClient('http://abs.test/', 'test-token');

describe('Audiobookshelf library search', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('requests the library search endpoint with the query and limit', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ book: [] }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await client.searchLibrary('lib-1', 'кров', 100);

    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.pathname).toBe('/api/libraries/lib-1/search');
    expect(url.searchParams.get('q')).toBe('кров');
    expect(url.searchParams.get('limit')).toBe('100');
    expect(result).toEqual({ book: [] });
  });
});

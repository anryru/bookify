// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ABSClient } from '../../src/renderer/services/absClient';

const client = new ABSClient('http://abs.test/', 'test-token');

describe('Audiobookshelf library pagination', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('translates an offset into the page parameter used by Audiobookshelf', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ results: [], total: 181 }), { status: 200 })
    );
    vi.stubGlobal('fetch', fetchMock);

    await client.getLibraryItems('lib-1', { limit: 50, offset: 50 });

    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.pathname).toBe('/api/libraries/lib-1/items');
    expect(url.searchParams.get('limit')).toBe('50');
    expect(url.searchParams.get('page')).toBe('1');
    expect(url.searchParams.get('offset')).toBeNull();
  });
});

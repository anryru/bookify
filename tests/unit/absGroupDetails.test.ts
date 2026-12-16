// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ABSClient } from '../../src/renderer/services/absClient';

const client = new ABSClient('http://abs.test/', 'test-token');

function stubFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('Audiobookshelf author and narrator details', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('requests author details with included library items', async () => {
    const fetchMock = stubFetch(
      new Response(JSON.stringify({ id: 'author-1', name: 'Аберкромби Джо', libraryItems: [] }), {
        status: 200,
      })
    );

    const author = await client.getAuthor('author-1', ['items']);

    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.pathname).toBe('/api/authors/author-1');
    expect(url.searchParams.get('include')).toBe('items');
    expect(author.libraryItems).toEqual([]);
  });

  it('passes the narrator filter to the library items endpoint', async () => {
    const fetchMock = stubFetch(new Response(JSON.stringify({ results: [], total: 0 }), { status: 200 }));

    await client.getLibraryItems('lib-1', { limit: 1000, filter: 'narrators.narrator-1' });

    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.pathname).toBe('/api/libraries/lib-1/items');
    expect(url.searchParams.get('limit')).toBe('1000');
    expect(url.searchParams.get('filter')).toBe('narrators.narrator-1');
  });

  it('keeps the library id on narrators loaded for a library', async () => {
    stubFetch(
      new Response(
        JSON.stringify({
          narrators: [{ id: 'narrator-1', name: 'Кирилл Головин', numBooks: 123 }],
        }),
        { status: 200 }
      )
    );

    const narrators = await client.getNarrators('lib-1');

    expect(narrators).toEqual([
      { id: 'narrator-1', name: 'Кирилл Головин', numBooks: 123, libraryId: 'lib-1' },
    ]);
  });
});

// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ABSClient } from '../../src/renderer/services/absClient';

const client = new ABSClient('http://abs.test/', 'test-token');

function stubFetch(...responses: Array<Response | Error>) {
  const fetchMock = vi.fn();
  for (const response of responses) {
    if (response instanceof Error) {
      fetchMock.mockRejectedValueOnce(response);
    } else {
      fetchMock.mockResolvedValueOnce(response);
    }
  }
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('ABSClient request handling', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('resolves a void endpoint when the server replies 204 with no body', async () => {
    stubFetch(new Response(null, { status: 204 }));

    await expect(client.deleteBookmark('book-1', 42)).resolves.toBeUndefined();
  });

  it('resolves a void endpoint when the server replies 200 with an empty body', async () => {
    stubFetch(new Response('', { status: 200 }));

    await expect(client.deleteBookmark('book-1', 42)).resolves.toBeUndefined();
  });

  it('rejects when a JSON endpoint returns a non-JSON success body', async () => {
    stubFetch(
      new Response('<html>not json</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    );

    await expect(client.getMe()).rejects.toThrow();
  });
});

describe('ABSClient progress errors', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('returns null when the server has no progress for the book', async () => {
    stubFetch(new Response('', { status: 404 }));

    await expect(client.getProgress('book-1')).resolves.toBeNull();
  });

  it('propagates a 401 authorization error', async () => {
    stubFetch(new Response('', { status: 401 }));

    await expect(client.getProgress('book-1')).rejects.toThrow('Unauthorized');
  });

  it('propagates a server error', async () => {
    stubFetch(new Response('server failure', { status: 500 }));

    await expect(client.getProgress('book-1')).rejects.toThrow(/HTTP 500/);
  });

  it('propagates a network error', async () => {
    stubFetch(new Error('network down'));

    await expect(client.getProgress('book-1')).rejects.toThrow('network down');
  });
});

describe('author image URLs', () => {
  it('uses the unauthenticated author image endpoint without adding a token', () => {
    expect(client.getAuthorImageUrl('author-1')).toBe(
      'http://abs.test/api/authors/author-1/image'
    );
    expect(client.getAuthorImageUrl('author-1', 123)).toBe(
      'http://abs.test/api/authors/author-1/image?ts=123'
    );
  });
});

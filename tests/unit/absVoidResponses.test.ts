// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ABSClient } from '../../src/renderer/services/absClient';

const client = new ABSClient('http://abs.test/', 'test-token');

function stubFetch(...responses: Response[]) {
  const fetchMock = vi.fn();
  for (const response of responses) {
    fetchMock.mockResolvedValueOnce(response);
  }
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('ABSClient void endpoints', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('accepts the plain OK body returned by session sync and close', async () => {
    stubFetch(
      new Response('OK', { status: 200 }),
      new Response('OK', { status: 200 })
    );

    await expect(
      client.syncSession('session-1', { currentTime: 10, timeListened: 5, duration: 100 })
    ).resolves.toBeUndefined();
    await expect(
      client.closeSession('session-1', { currentTime: 10, timeListened: 5 })
    ).resolves.toBeUndefined();
  });

  it('accepts the plain OK body returned by progress update and bookmark deletion', async () => {
    stubFetch(
      new Response('OK', { status: 200 }),
      new Response('OK', { status: 200 })
    );

    await expect(
      client.updateProgress('book-1', { currentTime: 10, duration: 100 })
    ).resolves.toBeUndefined();
    await expect(client.deleteBookmark('book-1', 10)).resolves.toBeUndefined();
  });
});

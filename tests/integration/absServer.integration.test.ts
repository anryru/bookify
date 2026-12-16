// @vitest-environment node
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ABSClient } from '../../src/renderer/services/absClient';

const serverUrl = process.env.BOOKIFY_INTEGRATION_SERVER_URL;
const token = process.env.BOOKIFY_INTEGRATION_TOKEN;
const itemId = process.env.BOOKIFY_INTEGRATION_ITEM_ID;

const serverEnabled = Boolean(serverUrl && token);
const itemEnabled = serverEnabled && Boolean(itemId);

describe.skipIf(!serverEnabled)('real Audiobookshelf server', () => {
  let client: ABSClient;
  let libraryId: string;

  beforeAll(async () => {
    client = new ABSClient(serverUrl!, token!);
    const libraries = await client.getLibraries();
    const bookLibrary = libraries.find((library) => library.mediaType === 'book');
    if (!bookLibrary) {
      throw new Error('No book library found on the integration server');
    }
    libraryId = bookLibrary.id;
  });

  it('loads a second library page from the real server', async () => {
    const first = await client.getLibraryItems(libraryId, { limit: 50, offset: 0 });
    expect(first.total).toBeGreaterThan(50);

    const second = await client.getLibraryItems(libraryId, { limit: 50, offset: 50 });
    expect(second.items.length).toBeGreaterThan(0);

    const firstIds = new Set(first.items.map((item) => item.id));
    expect(second.items.some((item) => firstIds.has(item.id))).toBe(false);
  });

  it('finds a book from a later library page with server search', async () => {
    const page = await client.getLibraryItems(libraryId, { limit: 50, offset: 50 });
    const target = page.items.find((item) => item.media.metadata?.title);
    if (!target) {
      throw new Error('No titled book found on the second library page');
    }

    const title = target.media.metadata!.title!;
    const result = await client.searchLibrary(libraryId, title, 100);
    expect(result.book?.some((entry) => entry.libraryItem.id === target.id)).toBe(true);
  });
});

describe.skipIf(!itemEnabled)('real Audiobookshelf progress integration', () => {
  let client: ABSClient;
  let otherDevice: ABSClient;

  async function deleteProgress(): Promise<void> {
    const headers = { Authorization: `Bearer ${token}` };
    const existing = await fetch(`${serverUrl}/api/me/progress/${itemId}`, { headers });
    if (!existing.ok) return;
    const progress = await existing.json();
    if (!progress?.id) return;
    await fetch(`${serverUrl}/api/me/progress/${progress.id}`, {
      method: 'DELETE',
      headers,
    });
  }

  beforeAll(async () => {
    client = new ABSClient(serverUrl!, token!);
    otherDevice = new ABSClient(serverUrl!, token!);

    const existing = await otherDevice.getProgress(itemId!);
    if (existing) {
      throw new Error(
        'Integration test item must not have existing progress; use an unstarted book'
      );
    }
  });

  afterEach(async () => {
    await deleteProgress();
  });

  it('syncs progress between two clients', async () => {
    await client.updateProgress(itemId!, { currentTime: 75, duration: 1000 });

    const received = await otherDevice.getProgress(itemId!);
    expect(received?.currentTime).toBeCloseTo(75, 2);
  });

  it('persists pause progress through a real playback session', async () => {
    const session = await client.playItem(itemId!);
    try {
      await client.syncSession(session.id, {
        currentTime: 135,
        timeListened: 10,
        duration: session.duration,
      });
      await client.closeSession(session.id, {
        currentTime: 135,
        timeListened: 10,
      });
    } catch (error) {
      await client.closeSession(session.id, {
        currentTime: 135,
        timeListened: 0,
      }).catch(() => {});
      throw error;
    }

    const received = await otherDevice.getProgress(itemId!);
    expect(received?.currentTime).toBeCloseTo(135, 2);
  });
});

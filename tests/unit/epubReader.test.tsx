import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

const state = vi.hoisted(() => ({
  client: null as any,
  book: null as any,
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client }),
}));

vi.mock('epubjs', () => ({
  default: () => state.book,
}));

import { EpubReader } from '../../src/renderer/components/Reader/EpubReader';

const imageData: Record<string, string> = {
  'OEBPS/images/cover.png': 'A',
  'OEBPS/text/images/cover.png': 'B',
  'OEBPS/images/my cover.png': 'S',
};

const sectionContents: Record<string, string> = {
  'OEBPS/text/chapter1.xhtml':
    '<html><body><img src="../images/cover.png"><img src="../images/my%20cover.png"></body></html>',
  'OEBPS/text/sub/chapter2.xhtml':
    '<html><body><img src="../images/cover.png"></body></html>',
};

function makeBook() {
  const sections = new Map(
    Object.entries(sectionContents).map(([href, html]) => [
      href,
      { href, load: vi.fn().mockResolvedValue(html) },
    ])
  );

  return {
    open: vi.fn().mockResolvedValue(undefined),
    destroy: vi.fn(),
    load: vi.fn(),
    spine: {
      each: vi.fn((callback: (item: { href: string }) => void) => {
        for (const href of Object.keys(sectionContents)) {
          callback({ href });
        }
      }),
      get: vi.fn((href: string) => sections.get(href)),
    },
    archive: {
      zip: {
        files: Object.fromEntries(
          Object.keys(imageData).map((path) => [path, {}])
        ),
        file: vi.fn((path: string) => ({
          async: vi.fn().mockResolvedValue(imageData[path]),
        })),
      },
    },
  };
}

describe('EpubReader resource resolution', () => {
  beforeEach(() => {
    state.book = makeBook();
    state.client = {
      serverUrl: 'http://abs.test',
      authToken: 'test-token',
      getItem: vi.fn().mockResolvedValue({
        id: 'book-1',
        name: 'Book 1',
        media: {
          ebookFile: {
            ino: 'ino',
            filename: 'book.epub',
            path: '/book.epub',
            relPath: 'book.epub',
            extension: '.epub',
            format: 'epub',
            addedAt: 0,
            updatedAt: 0,
            size: 0,
          },
        },
      }),
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        arrayBuffer: async () => new ArrayBuffer(8),
      })
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('loads only the initial section eagerly and resolves section images lazily', async () => {
    render(<EpubReader itemId="book-1" />);

    const iframe = await screen.findByTitle('E-book Reader');
    const srcDoc =
      iframe.getAttribute('srcdoc') ?? (iframe as HTMLIFrameElement).srcdoc;

    const match = srcDoc.match(/var initialSectionHtml = (.*?);\s*var sectionCount = (\d+);/s);
    expect(match).not.toBeNull();

    const initialHtml = JSON.parse(match![1]) as string;
    expect(Number(match![2])).toBe(2);

    expect(initialHtml).toContain('data:image/png;base64,A');
    expect(initialHtml).toContain('data:image/png;base64,S');
    expect(initialHtml).not.toContain('data:image/png;base64,B');
    expect(srcDoc).not.toContain('data:image/png;base64,B');

    const postMessage = vi.spyOn(iframe.contentWindow!, 'postMessage');
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'bookify-epub-request-section', itemId: 'book-1', section: 1 },
        })
      );
    });

    await waitFor(() => {
      expect(postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'bookify-epub-section',
          itemId: 'book-1',
          section: 1,
          html: expect.stringContaining('data:image/png;base64,B'),
        }),
        '*'
      );
    });
  });
});

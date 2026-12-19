import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';

const state = vi.hoisted(() => ({
  client: null as any,
  book: null as any,
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({
    settings: { epubFont: 'serif', epubFontSize: 18, epubLineHeight: 1.8, epubTheme: 'sepia' },
    updateSettings: vi.fn(),
  }),
}));

vi.mock('epubjs', () => ({
  default: () => state.book,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { EpubReader } from '../../src/renderer/components/Reader/EpubReader';

function makeBook() {
  const section = {
    href: 'text/page.xhtml',
    url: '/OEBPS/text/page.xhtml',
    load: vi
      .fn()
      .mockResolvedValue(
        '<html><body><img src="../images/picture.png"></body></html>'
      ),
  };

  return {
    open: vi.fn().mockResolvedValue(undefined),
    destroy: vi.fn(),
    load: vi.fn(),
    spine: {
      each: vi.fn((callback: (item: { href: string }) => void) => {
        callback({ href: 'text/page.xhtml' });
      }),
      get: vi.fn((href: string) => (href === 'text/page.xhtml' ? section : null)),
    },
    archive: {
      zip: {
        files: { 'OEBPS/images/picture.png': {} },
        file: vi.fn(() => ({
          async: vi.fn().mockResolvedValue('A'),
        })),
      },
    },
  };
}

describe('EpubReader image paths', () => {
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

  it('resolves images using the section archive URL when spine hrefs are relative to the OPF', async () => {
    render(<EpubReader itemId="book-1" />);

    const iframe = await screen.findByTitle('E-book Reader');
    const srcDoc =
      iframe.getAttribute('srcdoc') ?? (iframe as HTMLIFrameElement).srcdoc;

    const match = srcDoc.match(/var initialSectionHtml = (.*?);\s*var sectionCount =/s);
    expect(match).not.toBeNull();

    const initialHtml = JSON.parse(match![1]) as string;
    expect(initialHtml).toContain('data:image/png;base64,A');
    expect(initialHtml).not.toContain('src="../images/picture.png"');
  });
});

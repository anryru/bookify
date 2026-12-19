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

const chapter1Cfi = 'epubcfi(/6/2[chapter1]!/4/2)';
const chapter2Cfi = 'epubcfi(/6/4[chapter2]!/4/2)';

const sectionContents: Record<string, string> = {
  'OEBPS/text/chapter1.xhtml': '<html><body><h1>Chapter 1</h1></body></html>',
  'OEBPS/text/chapter2.xhtml': '<html><body><h1>Chapter 2</h1></body></html>',
};

function makeBook() {
  const sectionData: Record<string, any> = {
    'OEBPS/text/chapter1.xhtml': {
      href: 'OEBPS/text/chapter1.xhtml',
      cfi: chapter1Cfi,
      load: vi.fn().mockResolvedValue(sectionContents['OEBPS/text/chapter1.xhtml']),
    },
    'OEBPS/text/chapter2.xhtml': {
      href: 'OEBPS/text/chapter2.xhtml',
      cfi: chapter2Cfi,
      load: vi.fn().mockResolvedValue(sectionContents['OEBPS/text/chapter2.xhtml']),
    },
  };

  for (const section of Object.values(sectionData)) {
    section.document = { body: {} };
    section.cfiFromElement = vi.fn(() => section.cfi);
  }

  return {
    ready: Promise.resolve(),
    open: vi.fn().mockResolvedValue(undefined),
    destroy: vi.fn(),
    load: vi.fn(),
    navigation: { toc: [] },
    loaded: { navigation: Promise.resolve({ toc: [] }) },
    spine: {
      each: vi.fn((callback: (item: { href: string }) => void) => {
        for (const href of Object.keys(sectionContents)) {
          callback({ href });
        }
      }),
      get: vi.fn((target: string) => {
        if (target === chapter1Cfi) return sectionData['OEBPS/text/chapter1.xhtml'];
        if (target === chapter2Cfi) return sectionData['OEBPS/text/chapter2.xhtml'];
        return sectionData[target];
      }),
    },
    archive: {
      zip: {
        files: {},
        file: vi.fn(),
      },
    },
  };
}

function makeServerProgress(overrides: Record<string, unknown> = {}) {
  return {
    id: 'progress-1',
    libraryItemId: 'book-1',
    currentTime: 0,
    duration: 0,
    progress: 0,
    isFinished: false,
    hideFromContinueListening: false,
    lastUpdate: 2000,
    startedAt: 0,
    ebookLocation: chapter2Cfi,
    ebookProgress: 0.5,
    ...overrides,
  };
}

function installFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      arrayBuffer: async () => new ArrayBuffer(8),
    })
  );
}

describe('EPUB server progress synchronization', () => {
  beforeEach(() => {
    localStorage.clear();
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
      getProgress: vi.fn().mockResolvedValue(null),
      updateProgress: vi.fn().mockResolvedValue(undefined),
    };
    installFetch();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('uses server reading progress when there is no local progress', async () => {
    state.client.getProgress.mockResolvedValue(makeServerProgress());

    render(<EpubReader itemId="book-1" />);

    const iframe = await screen.findByTitle('E-book Reader');
    const srcDoc =
      iframe.getAttribute('srcdoc') ?? (iframe as HTMLIFrameElement).srcdoc;

    expect(state.client.getProgress).toHaveBeenCalledWith('book-1');
    expect(srcDoc).toContain('var initialSection = 1;');
  });

  it('uses server reading progress when it is newer than local progress', async () => {
    localStorage.setItem(
      'bookify_epub_progress_book-1',
      JSON.stringify({ section: 0, scrollTop: 0, updatedAt: 1000 })
    );
    state.client.getProgress.mockResolvedValue(makeServerProgress({ lastUpdate: 2000 }));

    render(<EpubReader itemId="book-1" />);

    const iframe = await screen.findByTitle('E-book Reader');
    const srcDoc =
      iframe.getAttribute('srcdoc') ?? (iframe as HTMLIFrameElement).srcdoc;

    expect(srcDoc).toContain('var initialSection = 1;');
  });

  it('keeps newer local progress instead of older server progress', async () => {
    localStorage.setItem(
      'bookify_epub_progress_book-1',
      JSON.stringify({ section: 0, scrollTop: 12, updatedAt: 3000 })
    );
    state.client.getProgress.mockResolvedValue(makeServerProgress({ lastUpdate: 2000 }));

    render(<EpubReader itemId="book-1" />);

    const iframe = await screen.findByTitle('E-book Reader');
    const srcDoc =
      iframe.getAttribute('srcdoc') ?? (iframe as HTMLIFrameElement).srcdoc;

    expect(srcDoc).toContain('var initialSection = 0;');
    expect(srcDoc).toContain('var initialScrollTop = 12;');
  });

  it('saves the current section, CFI and percentage to the server', async () => {
    localStorage.setItem(
      'bookify_epub_progress_book-1',
      JSON.stringify({ section: 1, scrollTop: 0, updatedAt: 0 })
    );

    render(<EpubReader itemId="book-1" />);

    await screen.findByTitle('E-book Reader');

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: {
            type: 'bookify-epub-progress',
            itemId: 'book-1',
            section: 1,
            scrollTop: 42,
            progress: 0.5,
          },
        })
      );
    });

    await waitFor(() => {
      expect(state.client.updateProgress).toHaveBeenCalledWith(
        'book-1',
        expect.objectContaining({
          ebookLocation: chapter2Cfi,
          ebookProgress: 0.5,
        })
      );
    });
  });
});

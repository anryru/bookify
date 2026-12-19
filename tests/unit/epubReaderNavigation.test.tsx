import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

const sectionContents: Record<string, string> = {
  'OEBPS/text/chapter1.xhtml': '<html><body><h1>Chapter 1</h1></body></html>',
  'OEBPS/text/chapter2.xhtml': '<html><body><h1>Chapter 2</h1></body></html>',
};

const tableOfContents = [
  { label: 'Chapter 1', href: 'text/chapter1.xhtml' },
  {
    label: 'Part 2',
    href: '',
    subitems: [{ label: 'Chapter 2', href: 'text/chapter2.xhtml' }],
  },
];

function makeBook() {
  const sections = new Map(
    Object.entries(sectionContents).map(([href, html]) => [
      href,
      { href, load: vi.fn().mockResolvedValue(html) },
    ])
  );

  return {
    ready: Promise.resolve(),
    open: vi.fn().mockResolvedValue(undefined),
    destroy: vi.fn(),
    load: vi.fn(),
    navigation: { toc: tableOfContents },
    loaded: { navigation: Promise.resolve({ toc: tableOfContents }) },
    packaging: { navPath: 'OEBPS/nav.xhtml' },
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
        files: {},
        file: vi.fn(),
      },
    },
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

describe('EPUB reader navigation and reading progress', () => {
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
    };
    installFetch();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('shows the book table of contents, including nested entries', async () => {
    render(<EpubReader itemId="book-1" />);

    const tocButton = await screen.findByRole('button', { name: 'book.toc' });
    fireEvent.click(tocButton);

    expect(await screen.findByText('Chapter 1')).toBeTruthy();
    expect(screen.getByText('Part 2')).toBeTruthy();
    expect(screen.getByText('Chapter 2')).toBeTruthy();
  });

  it('navigates the reader when a table of contents entry is clicked', async () => {
    render(<EpubReader itemId="book-1" />);

    const iframe = await screen.findByTitle('E-book Reader');
    const postMessage = vi.spyOn(iframe.contentWindow!, 'postMessage');

    fireEvent.click(await screen.findByRole('button', { name: 'book.toc' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Chapter 2' }));

    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'bookify-epub-show-section', index: 1 }),
      '*'
    );
  });

  it('restores the saved reading position when the book is opened again', async () => {
    localStorage.setItem(
      'bookify_epub_progress_book-1',
      JSON.stringify({ section: 1, scrollTop: 42, updatedAt: Date.now() })
    );

    render(<EpubReader itemId="book-1" />);

    const iframe = await screen.findByTitle('E-book Reader');
    const srcDoc =
      iframe.getAttribute('srcdoc') ?? (iframe as HTMLIFrameElement).srcdoc;

    expect(srcDoc).toContain('var initialSection = 1;');
    expect(srcDoc).toContain('var initialScrollTop = 42;');
  });

  it('saves reading progress reported by the reader frame', async () => {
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
          },
        })
      );
    });

    await waitFor(() => {
      expect(
        JSON.parse(localStorage.getItem('bookify_epub_progress_book-1') || 'null')
      ).toMatchObject({ section: 1, scrollTop: 42 });
    });
  });
});

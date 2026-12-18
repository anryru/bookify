import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import type { LibraryItem } from '../../src/renderer/types/abs';

const state = vi.hoisted(() => ({
  client: null as any,
  library: null as any,
}));

vi.mock('../../src/renderer/context/AuthContext', () => ({
  useAuth: () => ({ client: state.client }),
}));

vi.mock('../../src/renderer/context/LibraryContext', () => ({
  useLibrary: () => state.library,
}));

vi.mock('../../src/renderer/context/PlayerContext', () => {
  const player = {
    currentBook: null,
    isPlaying: false,
    sessionId: null,
    playBook: vi.fn(),
    togglePlay: vi.fn(),
  };
  return {
    usePlayer: () => player,
    usePlayerPlayback: () => player,
    PLAYBACK_RATES: [0.5, 0.75, 1, 1.2, 1.25, 1.5, 1.75, 2],
  };
});

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({
    settings: {
      gridDensity: 'comfortable',
    },
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { SearchPage } from '../../src/renderer/components/Search/SearchPage';

function makeBook(id: string, title: string): LibraryItem {
  return {
    id,
    name: title,
    media: {
      duration: 100,
      size: 0,
      tracks: [],
      chapters: [],
      displayTitle: title,
      displayAuthor: 'Author',
      metadata: { title },
    },
  };
}

describe('server-backed book search', () => {
  beforeEach(() => {
    const target = makeBook('book-target', 'Кровь и железо');
    state.library = {
      books: [makeBook('book-other', 'Other Book')],
      series: [],
      authors: [],
      narrators: [],
      libraries: [
        { id: 'lib-1', name: 'Library 1', mediaType: 'book', displayOrder: 0 },
      ],
    };
    state.client = {
      searchLibrary: vi.fn().mockResolvedValue({
        book: [{ libraryItem: target }],
      }),
      getItemCoverUrl: vi.fn(() => 'http://abs.test/cover'),
      getAuthorImageUrl: vi.fn(() => 'http://abs.test/author'),
    };
  });

  afterEach(() => {
    cleanup();
  });

  it('finds a book that is not in the first loaded library page', async () => {
    render(
      <SearchPage
        onBookClick={vi.fn()}
        onSeriesClick={vi.fn()}
        onAuthorClick={vi.fn()}
        onNarratorClick={vi.fn()}
      />
    );

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'кров' } });

    await waitFor(
      () => {
        expect(screen.getByText('Кровь и железо')).toBeTruthy();
      },
      { timeout: 2500 }
    );

    expect(state.client.searchLibrary).toHaveBeenCalledWith('lib-1', 'кров', 100);
  });
});

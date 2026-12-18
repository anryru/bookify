import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import type { LibraryItem } from '../../src/renderer/types/abs';

const virtualizerState = vi.hoisted(() => ({
  count: 0,
  items: [{ key: 'row-0', index: 0, start: 0, size: 300 }],
}));

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: (options: { count: number }) => {
    virtualizerState.count = options.count;
    return {
      getVirtualItems: () => virtualizerState.items,
      getTotalSize: () => 9000,
      measureElement: vi.fn(),
      measure: vi.fn(),
    };
  },
}));

vi.mock('../../src/renderer/theme/ThemeContext', () => ({
  useTheme: () => ({
    fonts: { sizeXl: 20, sizeMd: 14, sizeSm: 12 },
    colors: { textSecondary: '#fff', textFaint: '#888', accent: '#f00', borderLight: '#555' },
  }),
}));

vi.mock('../../src/renderer/context/SettingsContext', () => ({
  useSettings: () => ({ settings: { gridDensity: 'comfortable' } }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../src/renderer/components/Book/BookCard', () => ({
  BookCard: ({ book }: { book: LibraryItem }) => <div>{book.name}</div>,
}));

import { BookList } from '../../src/renderer/components/Book/BookList';

function makeBooks(count: number): LibraryItem[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `book-${index + 1}`,
    name: `Book ${index + 1}`,
    media: { metadata: { title: `Book ${index + 1}` } },
  })) as LibraryItem[];
}

describe('BookList virtualization', () => {
  afterEach(() => {
    cleanup();
    virtualizerState.count = 0;
    virtualizerState.items = [{ key: 'row-0', index: 0, start: 0, size: 300 }];
  });

  it('only renders the virtualized visible rows for large libraries', () => {
    render(<BookList books={makeBooks(150)} />);

    expect(virtualizerState.count).toBe(25);
    expect(screen.getByText('Book 1')).toBeTruthy();
    expect(screen.getByText('Book 6')).toBeTruthy();
    expect(screen.queryByText('Book 7')).toBeNull();
  });

  it('keeps the plain grid rendering for small libraries', () => {
    render(<BookList books={makeBooks(10)} />);

    expect(virtualizerState.count).toBe(0);
    expect(screen.getByText('Book 10')).toBeTruthy();
  });
});

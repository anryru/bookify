import { describe, expect, it } from 'vitest';
import { bookmarkMapsEqual, groupBookmarksByItem } from '../../src/renderer/utils/bookmarks';

const bookmarks = [
  { libraryItemId: 'book-1', title: 'One', time: 10, createdAt: 100 },
  { libraryItemId: 'book-2', title: 'Two', time: 20, createdAt: 200 },
  { libraryItemId: 'book-1', title: 'Three', time: 30, createdAt: 300 },
];

describe('bookmark map helpers', () => {
  it('groups bookmarks by library item', () => {
    const grouped = groupBookmarksByItem(bookmarks);

    expect(grouped['book-1']).toHaveLength(2);
    expect(grouped['book-2']).toHaveLength(1);
  });

  it('treats reordered but equivalent lists as unchanged', () => {
    const first = groupBookmarksByItem(bookmarks);
    const second = groupBookmarksByItem([...bookmarks].reverse());

    expect(bookmarkMapsEqual(first, second)).toBe(true);
  });

  it('detects added, removed and changed bookmarks', () => {
    const base = groupBookmarksByItem(bookmarks);

    expect(bookmarkMapsEqual(base, groupBookmarksByItem(bookmarks.slice(0, 2)))).toBe(false);
    expect(bookmarkMapsEqual(base, groupBookmarksByItem([
      ...bookmarks,
      { libraryItemId: 'book-1', title: 'New', time: 40, createdAt: 400 },
    ]))).toBe(false);
    expect(bookmarkMapsEqual(base, groupBookmarksByItem([
      ...bookmarks.slice(0, 2),
      { ...bookmarks[2], title: 'Changed' },
    ]))).toBe(false);
  });
});

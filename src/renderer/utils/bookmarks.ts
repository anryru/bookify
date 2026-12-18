import type { AudioBookmark } from '../types/abs';

export type BookmarksByItem = Record<string, AudioBookmark[]>;

export function groupBookmarksByItem(bookmarks: AudioBookmark[]): BookmarksByItem {
  const grouped: BookmarksByItem = {};
  for (const bookmark of bookmarks) {
    const bucket = grouped[bookmark.libraryItemId] ?? [];
    bucket.push(bookmark);
    grouped[bookmark.libraryItemId] = bucket;
  }
  return grouped;
}

function mapSignature(map: BookmarksByItem): string {
  return Object.keys(map)
    .sort()
    .map((bookId) => {
      const entries = map[bookId]
        .map((bookmark) => `${bookmark.time}|${bookmark.title}|${bookmark.createdAt}`)
        .sort()
        .join(',');
      return `${bookId}:${entries}`;
    })
    .join(';');
}

export function bookmarkMapsEqual(a: BookmarksByItem, b: BookmarksByItem): boolean {
  return mapSignature(a) === mapSignature(b);
}

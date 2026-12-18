import type { MediaProgress } from '../../../types/abs';
import {
  normalizeEpubPath,
  resolveEpubReference,
  safeDecodePath,
  splitFragment,
} from './epubPaths';
import type { EpubBook, EpubNavigationItem, EpubTocEntry } from './epubTypes';

export function mapTocEntries(
  items: EpubNavigationItem[] | undefined,
  book: EpubBook,
  sectionIndexByPath: Map<string, number>,
  sectionIndexByFileName: Map<string, number>
): EpubTocEntry[] {
  if (!Array.isArray(items)) return [];

  const navBase = book.packaging?.navPath ?? book.packaging?.ncxPath ?? '';

  const resolveIndex = (href: string): number => {
    if (!href) return -1;

    const candidates = [
      navBase ? resolveEpubReference(navBase, href) : normalizeEpubPath(href),
      normalizeEpubPath(href),
    ];

    for (const candidate of candidates) {
      const index = sectionIndexByPath.get(
        normalizeEpubPath(splitFragment(candidate).path)
      );
      if (index !== undefined) return index;
    }

    const fileName = normalizeEpubPath(splitFragment(href).path).split('/').pop() ?? '';
    return fileName ? sectionIndexByFileName.get(fileName) ?? -1 : -1;
  };

  const entries: EpubTocEntry[] = [];
  for (const item of items) {
    const label = String(item?.label ?? '').replace(/\s+/g, ' ').trim();
    const index = resolveIndex(typeof item?.href === 'string' ? item.href : '');
    const subitems = mapTocEntries(
      item?.subitems,
      book,
      sectionIndexByPath,
      sectionIndexByFileName
    );

    if (!label && subitems.length === 0) continue;
    if (index < 0 && subitems.length === 0) continue;

    const rawHref = typeof item?.href === 'string' ? item.href : '';
    const fragment = rawHref
      ? safeDecodePath(splitFragment(rawHref).fragment.replace(/^#/, ''))
      : '';

    entries.push({ label, index, fragment, subitems });
  }

  return entries;
}

export function resolveServerProgressSection(
  progress: MediaProgress,
  book: EpubBook,
  hrefs: string[],
  sectionIndexByPath: Map<string, number>,
  sectionCfis: Map<number, string>
): number {
  if (progress.ebookLocation) {
    try {
      const section = book.spine?.get?.(progress.ebookLocation);
      if (section?.href) {
        const index = sectionIndexByPath.get(normalizeEpubPath(splitFragment(section.href).path));
        if (index !== undefined) return index;
      }
    } catch {
      // Invalid or unsupported CFI.
    }

    for (const [index, cfi] of sectionCfis) {
      if (cfi === progress.ebookLocation) return index;
    }
  }

  if (typeof progress.ebookProgress === 'number' && hrefs.length > 0) {
    return Math.min(
      hrefs.length - 1,
      Math.max(0, Math.floor(progress.ebookProgress * hrefs.length))
    );
  }

  return -1;
}

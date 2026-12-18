export interface EpubZipFile {
  async(type: 'base64' | 'string'): Promise<string>;
}

export interface EpubZip {
  files?: Record<string, unknown>;
  file(path: string): EpubZipFile | null | undefined;
}

export interface EpubSection {
  href: string;
  url?: string;
  cfiBase?: string;
  document?: { body?: unknown };
  load(loader: (path: string) => Promise<unknown>): Promise<unknown>;
  cfiFromElement?(element: unknown): string;
}

export interface EpubSpine {
  each(callback: (section: EpubSection) => void): void;
  get(target: string): EpubSection | null | undefined;
}

export interface EpubNavigationItem {
  label?: string;
  href?: string;
  subitems?: EpubNavigationItem[];
}

export interface EpubBook {
  open(buffer: ArrayBuffer, type: 'binary'): Promise<void>;
  ready?: Promise<unknown>;
  load(path: string): Promise<unknown>;
  spine: EpubSpine;
  navigation?: { toc?: EpubNavigationItem[] };
  loaded?: { navigation?: Promise<unknown> };
  packaging?: { navPath?: string; ncxPath?: string };
  archive?: { zip?: EpubZip };
  destroy?: () => void;
}

export interface EpubTocEntry {
  label: string;
  index: number;
  fragment: string;
  subitems: EpubTocEntry[];
}

export interface EpubReadingProgress {
  section: number;
  scrollTop: number;
  updatedAt: number;
}

export type EpubFactory = () => EpubBook;

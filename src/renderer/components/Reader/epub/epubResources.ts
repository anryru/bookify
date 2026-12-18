import {
  isExternalReference,
  normalizeEpubPath,
  resolveEpubReference,
  splitFragment,
} from './epubPaths';

const RESOURCE_ATTRIBUTE = /(src|href|xlink:href)=["']([^"']+)["']/g;

export function imageMimeType(path: string): string {
  const extensions: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    webp: 'image/webp',
    bmp: 'image/bmp',
  };
  const extension = path.split('.').pop()?.toLowerCase() ?? '';
  return extensions[extension] ?? 'image/png';
}

export function contentToHtml(content: unknown): string {
  if (typeof content === 'string') return content;
  if (typeof Document !== 'undefined' && content instanceof Document) {
    return content.documentElement.outerHTML;
  }
  if (typeof HTMLElement !== 'undefined' && content instanceof HTMLElement) {
    return content.outerHTML;
  }
  if (content) return String(content);
  return '';
}

export function collectImageReferences(
  html: string,
  resolutionBase: string,
  imagePaths: Set<string>
): string[] {
  const references = new Set<string>();

  for (const match of html.matchAll(RESOURCE_ATTRIBUTE)) {
    const reference = match[2];
    if (isExternalReference(reference)) continue;

    const resolved = resolveEpubReference(resolutionBase, reference);
    if (!resolved) continue;

    const direct = normalizeEpubPath(splitFragment(reference).path.split('?')[0]);
    if (imagePaths.has(resolved)) references.add(resolved);
    if (imagePaths.has(direct)) references.add(direct);
  }

  return [...references];
}

export function rewriteSectionResources(
  html: string,
  sectionHref: string,
  sectionUrl: string | undefined,
  imageDataUrlByPath: Map<string, string>,
  sectionHrefByPath: Map<string, string>
): string {
  const resolutionBase = sectionUrl || sectionHref;

  return html.replace(RESOURCE_ATTRIBUTE, (match, attr, reference) => {
    if (isExternalReference(reference)) return match;

    const { fragment } = splitFragment(reference);
    const resolved = resolveEpubReference(resolutionBase, reference);
    if (!resolved) return match;
    const direct = normalizeEpubPath(splitFragment(reference).path.split('?')[0]);

    const dataUrl = imageDataUrlByPath.get(resolved) ?? imageDataUrlByPath.get(direct);
    if (dataUrl) {
      return `${attr}="${dataUrl}"`;
    }

    const sectionHrefResult = sectionHrefByPath.get(resolved) ?? sectionHrefByPath.get(direct);
    if (sectionHrefResult) {
      return `${attr}="${sectionHrefResult}${fragment}"`;
    }

    return match;
  });
}

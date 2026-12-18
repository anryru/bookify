export function safeDecodePath(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function splitFragment(reference: string): { path: string; fragment: string } {
  const hashIndex = reference.indexOf('#');
  if (hashIndex === -1) return { path: reference, fragment: '' };
  return { path: reference.slice(0, hashIndex), fragment: reference.slice(hashIndex) };
}

export function normalizeEpubPath(value: string): string {
  const decoded = safeDecodePath(value).replace(/\\/g, '/');
  const parts: string[] = [];

  for (const part of decoded.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      parts.pop();
      continue;
    }
    parts.push(part);
  }

  return parts.join('/');
}

export function isExternalReference(reference: string): boolean {
  return (
    reference.startsWith('#') ||
    reference.startsWith('//') ||
    /^[a-z][a-z0-9+.-]*:/i.test(reference)
  );
}

export function resolveEpubReference(sectionHref: string, reference: string): string {
  const pathOnly = splitFragment(reference).path.split('?')[0];
  if (!pathOnly) return '';

  if (pathOnly.startsWith('/')) {
    return normalizeEpubPath(pathOnly);
  }

  const sectionPath = normalizeEpubPath(splitFragment(sectionHref).path);
  const slashIndex = sectionPath.lastIndexOf('/');
  const sectionDir = slashIndex === -1 ? '' : sectionPath.slice(0, slashIndex);

  return normalizeEpubPath(sectionDir ? `${sectionDir}/${pathOnly}` : pathOnly);
}

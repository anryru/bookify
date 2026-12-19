export interface EpubTextMatch {
  occurrence: number;
  snippet: string;
  snippetMatchStart: number;
  snippetMatchLength: number;
}

function decodeEntitiesFallback(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

export function htmlToPlainText(html: string): string {
  if (typeof DOMParser !== 'undefined') {
    const spacedHtml = html
      .replace(/<\/(p|div|h[1-6]|li|tr|section|article|blockquote|pre)>/gi, (match) => `${match} `)
      .replace(/<br\s*\/?>/gi, ' ');
    const document = new DOMParser().parseFromString(spacedHtml, 'text/html');
    for (const element of document.querySelectorAll('script, style, noscript')) {
      element.remove();
    }
    return (document.body?.textContent ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  return decodeEntitiesFallback(
    html
      .replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

export function findTextMatches(
  text: string,
  query: string,
  maxMatches = 5
): EpubTextMatch[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle || !text) return [];

  const haystack = text.toLocaleLowerCase();
  const matches: EpubTextMatch[] = [];
  const radius = 60;
  let searchFrom = 0;
  let occurrence = 0;

  while (matches.length < maxMatches) {
    const index = haystack.indexOf(needle, searchFrom);
    if (index < 0) break;

    const start = Math.max(0, index - radius);
    const end = Math.min(text.length, index + needle.length + radius);
    const prefix = start > 0 ? '…' : '';
    const suffix = end < text.length ? '…' : '';
    const snippet = `${prefix}${text.slice(start, end)}${suffix}`;

    matches.push({
      occurrence,
      snippet,
      snippetMatchStart: prefix.length + (index - start),
      snippetMatchLength: needle.length,
    });

    occurrence += 1;
    searchFrom = index + Math.max(1, needle.length);
  }

  return matches;
}

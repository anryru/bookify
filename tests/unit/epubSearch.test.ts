import { describe, expect, it } from 'vitest';
import { findTextMatches, htmlToPlainText } from '../../src/renderer/components/Reader/epub/epubSearch';

describe('EPUB book search helpers', () => {
  it('extracts readable text from chapter HTML', () => {
    const text = htmlToPlainText(
      '<html><head><style>.x{color:red}</style><script>alert(1)</script></head><body><h1>Alpha</h1><p>Beta &amp; Gamma</p></body></html>'
    );

    expect(text).toBe('Alpha Beta & Gamma');
  });

  it('finds case-insensitive matches with snippets and occurrence indexes', () => {
    const text = 'Alpha beta alpha beta. More alpha.';
    const matches = findTextMatches(text, 'ALPHA', 10);

    expect(matches).toHaveLength(3);
    expect(matches[0]).toMatchObject({
      occurrence: 0,
      snippet: 'Alpha beta alpha beta. More alpha.',
      snippetMatchStart: 0,
      snippetMatchLength: 5,
    });
    expect(matches[2]?.occurrence).toBe(2);
  });

  it('returns no matches for empty queries and respects the match limit', () => {
    expect(findTextMatches('Some text', '  ')).toEqual([]);
    expect(findTextMatches('a a a a', 'a', 2)).toHaveLength(2);
  });
});

import { describe, expect, it } from 'vitest';
import { normalizeEpubPath, resolveEpubReference } from '../../src/renderer/components/Reader/epub/epubPaths';
import {
  collectImageReferences,
  rewriteSectionResources,
} from '../../src/renderer/components/Reader/epub/epubResources';
import { buildReaderDocument } from '../../src/renderer/components/Reader/epub/epubDocument';

describe('EPUB helper modules', () => {
  it('normalizes and resolves relative EPUB references', () => {
    expect(normalizeEpubPath('OEBPS/Text/../images/%D0%BE%D0%B1%D0%BB%D0%BE%D0%B6%D0%BA%D0%B0.png')).toBe(
      'OEBPS/images/обложка.png'
    );
    expect(resolveEpubReference('OEBPS/text/chapter1.xhtml', '../images/cover.png')).toBe(
      'OEBPS/images/cover.png'
    );
    expect(resolveEpubReference('OEBPS/text/chapter1.xhtml', 'chapter2.xhtml#part-2')).toBe(
      'OEBPS/text/chapter2.xhtml'
    );
  });

  it('collects and rewrites only referenced book resources', () => {
    const html = '<img src="../images/cover.png"><a href="../text/chapter2.xhtml#part-2">Next</a>';
    const imagePaths = new Set(['OEBPS/images/cover.png']);

    expect(collectImageReferences(html, 'OEBPS/text/chapter1.xhtml', imagePaths)).toEqual([
      'OEBPS/images/cover.png',
    ]);

    const rewritten = rewriteSectionResources(
      html,
      'OEBPS/text/chapter1.xhtml',
      undefined,
      new Map([['OEBPS/images/cover.png', 'data:image/png;base64,A']]),
      new Map([['OEBPS/text/chapter2.xhtml', 'OEBPS/text/chapter2.xhtml']])
    );

    expect(rewritten).toContain('src="data:image/png;base64,A"');
    expect(rewritten).toContain('href="OEBPS/text/chapter2.xhtml#part-2"');
  });

  it('builds a lazy reader document with only the initial section embedded', () => {
    const document = buildReaderDocument({
      hrefs: ['OEBPS/text/chapter1.xhtml', 'OEBPS/text/chapter2.xhtml'],
      initialSectionHtml: '<h1>Chapter 1</h1>',
      itemId: 'book-1',
      initialSection: 1,
      initialScrollTop: 42,
    });

    expect(document).toContain('var sectionCount = 2;');
    expect(document).toContain('var initialSectionHtml = "<h1>Chapter 1</h1>";');
    expect(document).not.toContain('Chapter 2');
    expect(document).toContain('bookify-epub-request-section');
  });

  it('applies reader font, line height, and theme settings through CSS variables', () => {
    const document = buildReaderDocument({
      hrefs: ['OEBPS/text/chapter1.xhtml'],
      initialSectionHtml: '<p>Chapter 1</p>',
      itemId: 'book-1',
      initialSection: 0,
      initialScrollTop: 0,
      settings: {
        fontFamily: 'Georgia, serif',
        fontSize: 22,
        lineHeight: 1.6,
        background: '#181818',
        text: '#dddddd',
        toolbar: '#242424',
        border: '#3a3a3a',
        muted: '#999999',
      },
    });

    expect(document).toContain('--reader-font: Georgia, serif;');
    expect(document).toContain('--reader-font-size: 22px;');
    expect(document).toContain('--reader-line-height: 1.6;');
    expect(document).toContain('--reader-bg: #181818;');
    expect(document).toContain('bookify-epub-settings');
    expect(document).toContain('applyReaderSettings');
  });
});

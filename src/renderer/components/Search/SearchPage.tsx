import { useState, useMemo, useCallback, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { useTheme } from '../../theme/ThemeContext';
import { BookList } from '../Book/BookList';
import { BookLoader } from '../BookLoader';
import { SeriesCover } from '../Series/SeriesCover';
import type { LibraryItem, Series, Author, Narrator } from '../../types/abs';

function SearchAvatar({ name, authorId, size }: { name: string; authorId?: string; size: number }) {
  const { client } = useAuth();
  const theme = useTheme();
  const [imgError, setImgError] = useState(false);
  const imageUrl = authorId ? client?.getAuthorImageUrl(authorId) : undefined;

  if (imageUrl && !imgError) {
    return (
      <img src={imageUrl} alt={name} loading="lazy" decoding="async" style={{
        width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0,
        backgroundColor: theme.colors.bgHover, margin: '0 auto 8px',
      }} onError={() => setImgError(true)} />
    );
  }

  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', backgroundColor: theme.colors.bgHover,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: Math.round(size * 0.35), color: theme.colors.textMuted, margin: '0 auto 8px',
    }}>
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

interface SearchPageProps {
  onBookClick: (book: LibraryItem) => void;
  onSeriesClick: (series: Series) => void;
  onAuthorClick: (author: Author) => void;
  onNarratorClick: (narrator: Narrator) => void;
}

interface SearchResults {
  books: LibraryItem[];
  authors: Author[];
  series: Series[];
  narrators: Narrator[];
}

const SEARCH_RESULT_LIMIT = 100;
const SEARCH_DEBOUNCE_MS = 250;

export function SearchPage({ onBookClick, onSeriesClick, onAuthorClick, onNarratorClick }: SearchPageProps) {
  const { t } = useTranslation();
  const { client } = useAuth();
  const { books, series, authors, narrators, libraries } = useLibrary();
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [serverSearch, setServerSearch] = useState<{ query: string; books: LibraryItem[] }>({
    query: '',
    books: [],
  });
  const [searching, setSearching] = useState(false);

  const normalizedQuery = query.toLowerCase().trim();

  useEffect(() => {
    if (!normalizedQuery) {
      setServerSearch({ query: '', books: [] });
      setSearching(false);
      return;
    }

    if (!client) {
      setServerSearch({ query: normalizedQuery, books: [] });
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);

    const timer = setTimeout(() => {
      const bookLibraries = libraries.filter((lib) => lib.mediaType === 'book');
      void Promise.allSettled(
        bookLibraries.map((lib) =>
          client.searchLibrary(lib.id, normalizedQuery, SEARCH_RESULT_LIMIT)
        )
      )
        .then((settled) => {
          if (cancelled) return;

          const foundBooks: LibraryItem[] = [];
          const seen = new Set<string>();

          for (const result of settled) {
            if (result.status !== 'fulfilled') continue;
            for (const match of result.value.book ?? []) {
              const book = match.libraryItem;
              if (book && !seen.has(book.id)) {
                seen.add(book.id);
                foundBooks.push(book);
              }
            }
          }

          setServerSearch({ query: normalizedQuery, books: foundBooks });
          setSearching(false);
        })
        .catch(() => {
          if (!cancelled) {
            setServerSearch({ query: normalizedQuery, books: [] });
            setSearching(false);
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [normalizedQuery, client, libraries]);

  const results: SearchResults = useMemo(() => {
    if (!normalizedQuery) return { books: [], authors: [], series: [], narrators: [] };

    const bookMatches = books.filter((b) => {
      const title = (b.media.metadata?.title ?? b.media.displayTitle ?? b.name ?? '').toLowerCase();
      const author = (b.media.metadata?.authorName ?? b.author ?? b.media.displayAuthor ?? '').toLowerCase();
      const narrator = (b.media.metadata?.narratorName ?? '').toLowerCase();
      const seriesName = (b.media.metadata?.seriesName ?? '').toLowerCase();
      return title.includes(normalizedQuery)
        || author.includes(normalizedQuery)
        || narrator.includes(normalizedQuery)
        || seriesName.includes(normalizedQuery);
    });

    const serverBooks = serverSearch.query === normalizedQuery ? serverSearch.books : [];
    const mergedBooks: LibraryItem[] = [];
    const seenBookIds = new Set<string>();
    for (const book of [...serverBooks, ...bookMatches]) {
      if (!seenBookIds.has(book.id)) {
        seenBookIds.add(book.id);
        mergedBooks.push(book);
      }
    }

    const authorMatches = authors.filter((a) =>
      a.name.toLowerCase().includes(normalizedQuery)
    );

    const seriesMatches = series.filter((s) =>
      s.name.toLowerCase().includes(normalizedQuery)
    );

    const narratorMatches = narrators.filter((n) =>
      n.name.toLowerCase().includes(normalizedQuery)
    );

    return { books: mergedBooks, authors: authorMatches, series: seriesMatches, narrators: narratorMatches };
  }, [normalizedQuery, books, series, authors, narrators, serverSearch]);

  const isSearching = !!normalizedQuery && (searching || serverSearch.query !== normalizedQuery);

  const totalResults = results.books.length + results.authors.length + results.series.length + results.narrators.length;

  const handleQueryChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  }, []);

  const ROOT: CSSProperties = { padding: '24px 32px' };
  const INPUT_WRAP: CSSProperties = { position: 'relative', marginBottom: 24 };
  const INPUT: CSSProperties = {
    width: '100%',
    padding: '12px 16px 12px 44px',
    fontSize: theme.fonts.sizeMd,
    backgroundColor: theme.colors.bgInput,
    color: theme.colors.textPrimary,
    border: `1px solid ${theme.colors.border}`,
    borderRadius: theme.radius.md,
    outline: 'none',
    fontFamily: theme.fonts.family,
    boxSizing: 'border-box' as const,
  };
  const SEARCH_ICON: CSSProperties = {
    position: 'absolute',
    left: 14,
    top: '50%',
    transform: 'translateY(-50%)',
    fontSize: 16,
    color: theme.colors.textMuted,
    pointerEvents: 'none',
  };
  const SECTION_TITLE: CSSProperties = {
    fontSize: theme.fonts.sizeSm,
    fontWeight: 600,
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    margin: '16px 0 8px 0',
  };
  const GRID: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
    gap: 16,
    marginBottom: 24,
  };
  const CARD: CSSProperties = {
    cursor: 'pointer',
    transition: 'transform 0.15s ease',
    textAlign: 'center' as const,
  };
  const NAME: CSSProperties = {
    fontSize: theme.fonts.sizeSm,
    fontWeight: 600,
    color: theme.colors.textSecondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    margin: 0,
  };
  const SUB: CSSProperties = {
    fontSize: 11,
    color: theme.colors.textMuted,
    margin: '2px 0 0 0',
  };

  return (
    <div style={ROOT}>
      <div style={INPUT_WRAP}>
        <span style={SEARCH_ICON}>🔍</span>
        <input
          type="text"
          value={query}
          onChange={handleQueryChange}
          placeholder={t('search.placeholder')}
          style={INPUT}
          autoFocus
        />
      </div>

      {!normalizedQuery && (
        <p style={{ color: theme.colors.textFaint, fontSize: theme.fonts.sizeMd, textAlign: 'center', marginTop: 40 }}>
          {t('search.placeholder')}
        </p>
      )}

      {normalizedQuery && totalResults === 0 && isSearching && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 20 }}>
          <BookLoader size="sm" />
        </div>
      )}

      {normalizedQuery && totalResults === 0 && !isSearching && (
        <p style={{ color: theme.colors.textFaint, fontSize: theme.fonts.sizeMd, textAlign: 'center', marginTop: 40 }}>
          {t('search.noResults')}
        </p>
      )}

      {results.books.length > 0 && (
        <>
          <h3 style={SECTION_TITLE}>{t('search.books')} ({results.books.length})</h3>
          <BookList key={normalizedQuery} books={results.books} onBookClick={onBookClick} paginate />
        </>
      )}

      {results.authors.length > 0 && (
        <>
          <h3 style={SECTION_TITLE}>{t('search.authors')} ({results.authors.length})</h3>
          <div style={GRID}>
            {results.authors.map((author) => (
              <div
                key={author.id}
                style={CARD}
                onClick={() => onAuthorClick(author)}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.05)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
              >
                <SearchAvatar name={author.name} authorId={author.id} size={80} />
                <p style={NAME} title={author.name}>{author.name}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {results.series.length > 0 && (
        <>
          <h3 style={SECTION_TITLE}>{t('search.series')} ({results.series.length})</h3>
          <div style={GRID}>
            {results.series.map((s) => (
              <div
                key={s.id}
                style={CARD}
                onClick={() => onSeriesClick(s)}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.05)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
              >
                <SeriesCover books={s.books} size={140} />
                <p style={NAME} title={s.name}>{s.name}</p>
                <p style={SUB}>{t('booksCount', { count: (s.books ?? []).length })}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {results.narrators.length > 0 && (
        <>
          <h3 style={SECTION_TITLE}>{t('search.narrators')} ({results.narrators.length})</h3>
          <div style={GRID}>
            {results.narrators.map((narrator) => (
              <div
                key={narrator.id}
                style={CARD}
                onClick={() => onNarratorClick(narrator)}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.05)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
              >
                <SearchAvatar name={narrator.name} size={80} />
                <p style={NAME} title={narrator.name}>{narrator.name}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

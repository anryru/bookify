import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useLibrary } from '../../context/LibraryContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import type { Author } from '../../types/abs';

interface AuthorsPageProps {
  onAuthorClick: (author: Author) => void;
}

function AuthorCard({ author, bookCount, onClick }: { author: Author; bookCount: number; onClick: () => void }) {
  const { t } = useTranslation();
  const { client } = useAuth();
  const theme = useTheme();
  const [imgError, setImgError] = useState(false);
  const imageUrl = client?.getAuthorImageUrl(author.id);

  return (
    <div style={{ cursor: 'pointer', transition: 'transform 0.15s ease', textAlign: 'center' }} onClick={onClick}
      onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.03)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}>
      {imageUrl && !imgError ? (
        <img src={imageUrl} alt={author.name} loading="lazy" decoding="async" style={{
          width: 120, height: 120, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 12px auto',
          display: 'block', backgroundColor: theme.colors.bgHover,
        }} onError={() => setImgError(true)} />
      ) : (
        <div style={{
          width: 120, height: 120, borderRadius: '50%', backgroundColor: theme.colors.bgHover,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40,
          color: theme.colors.textMuted, margin: '0 auto 12px auto',
        }}>
          {author.name.charAt(0).toUpperCase()}
        </div>
      )}
      <h3 style={{
        margin: '0 0 4px 0', fontSize: theme.fonts.sizeMd, fontWeight: 600,
        color: theme.colors.textSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      }} title={author.name}>{author.name}</h3>
      <p style={{ margin: 0, fontSize: 12, color: theme.colors.textMuted }}>
        {t('booksCount', { count: bookCount })}
      </p>
    </div>
  );
}

export function AuthorsPage({ onAuthorClick }: AuthorsPageProps) {
  const { t } = useTranslation();
  const { authors, books } = useLibrary();
  const theme = useTheme();

  const sortedAuthors = useMemo(() => [...authors].sort((a, b) => a.name.localeCompare(b.name)), [authors]);

  const getAuthorBookCount = (author: Author): number => {
    if (typeof author.numBooks === 'number') return author.numBooks;

    const key = author.name.toLowerCase();
    let count = 0;
    for (const book of books) {
      const names = [
        book.author,
        book.media.metadata?.authorName,
        ...(book.media.metadata?.authors?.map((item) => item.name) ?? []),
      ];
      if (names.some((name) => name?.toLowerCase() === key)) count++;
    }
    return count;
  };

  const ROOT_STYLE: CSSProperties = { padding: '24px 32px' };
  const TITLE_STYLE: CSSProperties = { margin: '0 0 24px 0', fontSize: theme.fonts.size2xl, fontWeight: 700, color: theme.colors.textSecondary };
  const GRID_STYLE: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 24 };

  if (authors.length === 0) {
    return (
      <div style={ROOT_STYLE}>
        <h1 style={TITLE_STYLE}>{t('authors.title')}</h1>
        <p style={{ color: theme.colors.textFaint, fontSize: theme.fonts.sizeMd }}>{t('authors.empty')}</p>
      </div>
    );
  }

  return (
    <div style={ROOT_STYLE}>
      <h1 style={TITLE_STYLE}>{t('authors.title')}</h1>
      <div style={GRID_STYLE}>
        {sortedAuthors.map((author) => (
          <AuthorCard key={author.id} author={author} bookCount={getAuthorBookCount(author)} onClick={() => onAuthorClick(author)} />
        ))}
      </div>
    </div>
  );
}

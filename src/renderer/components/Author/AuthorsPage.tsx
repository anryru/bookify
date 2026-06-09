import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useLibrary } from '../../context/LibraryContext';
import { useAuth } from '../../context/AuthContext';
import type { Author } from '../../types/abs';

interface AuthorsPageProps {
  onAuthorClick: (author: Author) => void;
}

const ROOT_STYLE: CSSProperties = {
  padding: '24px 32px',
};

const TITLE_STYLE: CSSProperties = {
  margin: '0 0 24px 0',
  fontSize: 24,
  fontWeight: 700,
  color: '#e0e0e0',
};

const GRID_STYLE: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
  gap: 24,
};

const CARD_STYLE: CSSProperties = {
  cursor: 'pointer',
  transition: 'transform 0.15s ease',
  textAlign: 'center',
};

const AVATAR_STYLE: CSSProperties = {
  width: 120,
  height: 120,
  borderRadius: '50%',
  objectFit: 'cover',
  margin: '0 auto 12px auto',
  display: 'block',
  backgroundColor: '#2a2a2a',
};

const AVATAR_PLACEHOLDER_STYLE: CSSProperties = {
  ...AVATAR_STYLE,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 40,
  color: '#888',
};

const NAME_STYLE: CSSProperties = {
  margin: '0 0 4px 0',
  fontSize: 14,
  fontWeight: 600,
  color: '#e0e0e0',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const COUNT_STYLE: CSSProperties = {
  margin: 0,
  fontSize: 12,
  color: '#888',
};

function AuthorCard({ author, bookCount, onClick }: { author: Author; bookCount: number; onClick: () => void }) {
  const { client } = useAuth();
  const [imgError, setImgError] = useState(false);

  const imageUrl = client?.getAuthorImageUrl(author.id);

  return (
    <div
      style={CARD_STYLE}
      onClick={onClick}
      onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.03)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
    >
      {imageUrl && !imgError ? (
        <img
          src={imageUrl}
          alt={author.name}
          style={AVATAR_STYLE}
          onError={() => setImgError(true)}
        />
      ) : (
        <div style={AVATAR_PLACEHOLDER_STYLE}>
          {author.name.charAt(0).toUpperCase()}
        </div>
      )}
      <h3 style={NAME_STYLE} title={author.name}>
        {author.name}
      </h3>
      <p style={COUNT_STYLE}>
        {bookCount} {bookCount === 1 ? 'book' : 'books'}
      </p>
    </div>
  );
}

export function AuthorsPage({ onAuthorClick }: AuthorsPageProps) {
  const { t } = useTranslation();
  const { authors, books } = useLibrary();

  const sortedAuthors = useMemo(
    () => [...authors].sort((a, b) => a.name.localeCompare(b.name)),
    [authors]
  );

  const getAuthorBookCount = (authorName: string): number => {
    const key = authorName.toLowerCase();
    let count = 0;
    for (const book of books) {
      const bookAuthor = (book.author ?? book.media.metadata?.authorName ?? '').toLowerCase();
      if (bookAuthor === key) count++;
    }
    return count;
  };

  if (authors.length === 0) {
    return (
      <div style={ROOT_STYLE}>
        <h1 style={TITLE_STYLE}>{t('authors.title', 'Authors')}</h1>
        <p style={{ color: '#666', fontSize: 14 }}>{t('authors.empty', 'No authors in your library')}</p>
      </div>
    );
  }

  return (
    <div style={ROOT_STYLE}>
      <h1 style={TITLE_STYLE}>{t('authors.title', 'Authors')}</h1>
      <div style={GRID_STYLE}>
        {sortedAuthors.map((author) => (
          <AuthorCard
            key={author.id}
            author={author}
            bookCount={getAuthorBookCount(author.name)}
            onClick={() => onAuthorClick(author)}
          />
        ))}
      </div>
    </div>
  );
}

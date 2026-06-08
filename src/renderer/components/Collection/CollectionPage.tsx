import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useLibrary } from '../../context/LibraryContext';
import { SeriesCover } from '../Series/SeriesCover';
import type { Collection } from '../../types/abs';

interface CollectionPageProps {
  onCollectionClick: (collection: Collection) => void;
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
};

const NAME_STYLE: CSSProperties = {
  margin: '12px 0 4px 0',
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

export function CollectionPage({ onCollectionClick }: CollectionPageProps) {
  const { t } = useTranslation();
  const { collections } = useLibrary();

  const sortedCollections = useMemo(
    () => [...(collections ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [collections]
  );

  if (!collections || collections.length === 0) {
    return (
      <div style={ROOT_STYLE}>
        <h1 style={TITLE_STYLE}>{t('collections.title', 'Collections')}</h1>
        <p style={{ color: '#666', fontSize: 14 }}>{t('collections.empty', 'No collections in your library')}</p>
      </div>
    );
  }

  return (
    <div style={ROOT_STYLE}>
      <h1 style={TITLE_STYLE}>{t('collections.title', 'Collections')}</h1>
      <div style={GRID_STYLE}>
        {sortedCollections.map((c) => (
          <div
            key={c.id}
            style={CARD_STYLE}
            onClick={() => onCollectionClick(c)}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.03)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            <SeriesCover books={c.books} size={160} />
            <h3 style={NAME_STYLE} title={c.name}>
              {c.name}
            </h3>
            <p style={COUNT_STYLE}>
              {(c.books ?? []).length} {(c.books ?? []).length === 1 ? 'book' : 'books'}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

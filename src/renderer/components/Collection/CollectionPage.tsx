import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useLibrary } from '../../context/LibraryContext';
import { useTheme } from '../../theme/ThemeContext';
import { SeriesCover } from '../Series/SeriesCover';
import type { Collection } from '../../types/abs';

interface CollectionPageProps {
  onCollectionClick: (collection: Collection) => void;
}

export function CollectionPage({ onCollectionClick }: CollectionPageProps) {
  const { t } = useTranslation();
  const { collections } = useLibrary();
  const theme = useTheme();

  const sortedCollections = useMemo(
    () => [...(collections ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [collections]
  );

  const ROOT_STYLE: CSSProperties = { padding: '24px 32px' };

  const TITLE_STYLE: CSSProperties = {
    margin: '0 0 24px 0', fontSize: theme.fonts.size2xl, fontWeight: 700, color: theme.colors.textSecondary,
  };

  const GRID_STYLE: CSSProperties = {
    display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 24,
  };

  const CARD_STYLE: CSSProperties = { cursor: 'pointer', transition: 'transform 0.15s ease' };

  const NAME_STYLE: CSSProperties = {
    margin: '12px 0 4px 0', fontSize: theme.fonts.sizeMd, fontWeight: 600,
    color: theme.colors.textSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
  };

  const COUNT_STYLE: CSSProperties = { margin: 0, fontSize: 12, color: theme.colors.textMuted };

  if (!collections || collections.length === 0) {
    return (
      <div style={ROOT_STYLE}>
        <h1 style={TITLE_STYLE}>{t('collections.title')}</h1>
        <p style={{ color: theme.colors.textFaint, fontSize: theme.fonts.sizeMd }}>{t('collections.empty')}</p>
      </div>
    );
  }

  return (
    <div style={ROOT_STYLE}>
      <h1 style={TITLE_STYLE}>{t('collections.title')}</h1>
      <div style={GRID_STYLE}>
        {sortedCollections.map((c) => (
          <div key={c.id} style={CARD_STYLE} onClick={() => onCollectionClick(c)}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.03)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}>
            <SeriesCover books={c.books} size={160} />
            <h3 style={NAME_STYLE} title={c.name}>{c.name}</h3>
            <p style={COUNT_STYLE}>{t('booksCount', { count: (c.books ?? []).length })}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

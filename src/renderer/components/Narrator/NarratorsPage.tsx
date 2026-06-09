import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useLibrary } from '../../context/LibraryContext';
import type { Narrator } from '../../types/abs';

interface NarratorsPageProps {
  onNarratorClick: (narrator: Narrator) => void;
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

const AVATAR_PLACEHOLDER_STYLE: CSSProperties = {
  width: 120,
  height: 120,
  borderRadius: '50%',
  backgroundColor: '#2a2a2a',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 40,
  color: '#888',
  margin: '0 auto 12px auto',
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

export function NarratorsPage({ onNarratorClick }: NarratorsPageProps) {
  const { t } = useTranslation();
  const { narrators, books } = useLibrary();

  const getNarratorBookCount = (narratorName: string): number => {
    const key = narratorName.toLowerCase();
    let count = 0;
    for (const book of books) {
      const bookNarrator = (book.narrators?.[0] ?? book.media.metadata?.narratorName ?? '').toLowerCase();
      if (bookNarrator === key) count++;
    }
    return count;
  };

  const sortedNarrators = useMemo(
    () => [...narrators].sort((a, b) => a.name.localeCompare(b.name)),
    [narrators]
  );

  if (narrators.length === 0) {
    return (
      <div style={ROOT_STYLE}>
        <h1 style={TITLE_STYLE}>{t('narrators.title', 'Narrators')}</h1>
        <p style={{ color: '#666', fontSize: 14 }}>{t('narrators.empty', 'No narrators in your library')}</p>
      </div>
    );
  }

  return (
    <div style={ROOT_STYLE}>
      <h1 style={TITLE_STYLE}>{t('narrators.title', 'Narrators')}</h1>
      <div style={GRID_STYLE}>
        {sortedNarrators.map((narrator) => {
          const bookCount = getNarratorBookCount(narrator.name);
          return (
            <div
              key={narrator.id}
              style={CARD_STYLE}
              onClick={() => onNarratorClick(narrator)}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.03)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              <div style={AVATAR_PLACEHOLDER_STYLE}>
                {narrator.name.charAt(0).toUpperCase()}
              </div>
              <h3 style={NAME_STYLE} title={narrator.name}>
                {narrator.name}
              </h3>
              <p style={COUNT_STYLE}>
                {bookCount} {bookCount === 1 ? 'book' : 'books'}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

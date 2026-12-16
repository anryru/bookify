import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useLibrary } from '../../context/LibraryContext';
import { useTheme } from '../../theme/ThemeContext';
import type { Narrator } from '../../types/abs';

interface NarratorsPageProps {
  onNarratorClick: (narrator: Narrator) => void;
}

export function NarratorsPage({ onNarratorClick }: NarratorsPageProps) {
  const { t } = useTranslation();
  const { narrators, books } = useLibrary();
  const theme = useTheme();

  const getNarratorBookCount = (narrator: Narrator): number => {
    if (typeof narrator.numBooks === 'number') return narrator.numBooks;

    const key = narrator.name.toLowerCase();
    let count = 0;
    for (const book of books) {
      const names = [
        ...(book.narrators ?? []),
        ...(book.media.metadata?.narrators ?? []),
        book.media.metadata?.narratorName,
      ];
      if (names.some((name) => name?.toLowerCase() === key)) count++;
    }
    return count;
  };

  const sortedNarrators = useMemo(() => [...narrators].sort((a, b) => a.name.localeCompare(b.name)), [narrators]);

  const ROOT_STYLE: CSSProperties = { padding: '24px 32px' };
  const TITLE_STYLE: CSSProperties = { margin: '0 0 24px 0', fontSize: theme.fonts.size2xl, fontWeight: 700, color: theme.colors.textSecondary };
  const GRID_STYLE: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 24 };
  const CARD_STYLE: CSSProperties = { cursor: 'pointer', transition: 'transform 0.15s ease', textAlign: 'center' };
  const AVATAR_PLACEHOLDER_STYLE: CSSProperties = { width: 120, height: 120, borderRadius: '50%', backgroundColor: theme.colors.bgHover, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, color: theme.colors.textMuted, margin: '0 auto 12px auto' };
  const NAME_STYLE: CSSProperties = { margin: '0 0 4px 0', fontSize: theme.fonts.sizeMd, fontWeight: 600, color: theme.colors.textSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
  const COUNT_STYLE: CSSProperties = { margin: 0, fontSize: 12, color: theme.colors.textMuted };

  if (narrators.length === 0) {
    return (
      <div style={ROOT_STYLE}>
        <h1 style={TITLE_STYLE}>{t('narrators.title')}</h1>
        <p style={{ color: theme.colors.textFaint, fontSize: theme.fonts.sizeMd }}>{t('narrators.empty')}</p>
      </div>
    );
  }

  return (
    <div style={ROOT_STYLE}>
      <h1 style={TITLE_STYLE}>{t('narrators.title')}</h1>
      <div style={GRID_STYLE}>
        {sortedNarrators.map((narrator) => {
          const bookCount = getNarratorBookCount(narrator);
          return (
            <div key={narrator.id} style={CARD_STYLE} onClick={() => onNarratorClick(narrator)}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.03)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}>
              <div style={AVATAR_PLACEHOLDER_STYLE}>{narrator.name.charAt(0).toUpperCase()}</div>
              <h3 style={NAME_STYLE} title={narrator.name}>{narrator.name}</h3>
              <p style={COUNT_STYLE}>{t('booksCount', { count: bookCount })}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

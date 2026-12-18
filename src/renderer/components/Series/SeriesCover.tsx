import type { CSSProperties } from 'react';
import type { LibraryItem } from '../../types/abs';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';

interface SeriesCoverProps {
  books: LibraryItem[];
  size?: number;
}

export function SeriesCover({ books, size = 160 }: SeriesCoverProps) {
  const { client } = useAuth();
  const theme = useTheme();

  const BASE_STYLE: CSSProperties = {
    position: 'relative', borderRadius: theme.radius.sm, overflow: 'hidden', backgroundColor: theme.colors.borderLight,
  };

  const covers = books
    .slice(0, 5)
    .map((book) => (client ? client.getItemCoverUrl(book.id, size) : null))
    .filter(Boolean) as string[];

  if (covers.length === 0) {
    return (
      <div style={{ ...BASE_STYLE, width: size, height: size * 1.5 }}>
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.3,
        }}>📚</div>
      </div>
    );
  }

  if (covers.length === 1) {
    return (
      <div style={{ ...BASE_STYLE, width: size, height: size * 1.5 }}>
        <img src={covers[0]} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>
    );
  }

  const mainWidth = size * 0.65;
  const stackWidth = size * 0.35;
  const bookHeight = size * 1.5;
  const stackBookHeight = Math.min(bookHeight / (covers.length - 1), bookHeight * 0.45);

  return (
    <div style={{ ...BASE_STYLE, width: size, height: bookHeight, display: 'flex' }}>
      <div style={{ width: mainWidth, height: bookHeight, flexShrink: 0 }}>
        <img src={covers[0]} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>
      <div style={{ width: stackWidth, height: bookHeight, display: 'flex', flexDirection: 'column', gap: 2, paddingLeft: 2 }}>
        {covers.slice(1).map((cover) => (
          <div key={cover} style={{ width: '100%', height: stackBookHeight, flexShrink: 0, position: 'relative' }}>
            <img src={cover} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 2 }} />
            <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.15)', borderRadius: 2 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

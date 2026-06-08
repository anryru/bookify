import type { CSSProperties } from 'react';
import type { LibraryItem } from '../../types/abs';
import { useAuth } from '../../context/AuthContext';

interface SeriesCoverProps {
  books: LibraryItem[];
  size?: number;
}

const BASE_STYLE: CSSProperties = {
  position: 'relative',
  borderRadius: 4,
  overflow: 'hidden',
  backgroundColor: '#333',
};

export function SeriesCover({ books, size = 160 }: SeriesCoverProps) {
  const { client } = useAuth();

  const covers = books
    .slice(0, 5)
    .map((book) => (client ? client.getItemCoverUrl(book.id, size) : null))
    .filter(Boolean) as string[];

  if (covers.length === 0) {
    return (
      <div style={{ ...BASE_STYLE, width: size, height: size * 1.5 }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: size * 0.3,
          }}
        >
          📚
        </div>
      </div>
    );
  }

  if (covers.length === 1) {
    return (
      <div style={{ ...BASE_STYLE, width: size, height: size * 1.5 }}>
        <img
          src={covers[0]}
          alt=""
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </div>
    );
  }

  // Stacked cover: first book large on left, others stacked on right
  const mainWidth = size * 0.65;
  const stackWidth = size * 0.35;
  const bookHeight = size * 1.5;
  const stackBookHeight = Math.min(
    bookHeight / (covers.length - 1),
    bookHeight * 0.45
  );

  return (
    <div
      style={{
        ...BASE_STYLE,
        width: size,
        height: bookHeight,
        display: 'flex',
      }}
    >
      {/* Main cover — first book, takes left 65% */}
      <div style={{ width: mainWidth, height: bookHeight, flexShrink: 0 }}>
        <img
          src={covers[0]}
          alt=""
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </div>
      {/* Stacked covers — remaining books on right 35% */}
      <div
        style={{
          width: stackWidth,
          height: bookHeight,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          paddingLeft: 2,
        }}
      >
        {covers.slice(1).map((cover) => (
          <div
            key={cover}
            style={{
              width: '100%',
              height: stackBookHeight,
              flexShrink: 0,
              position: 'relative',
            }}
          >
            <img
              src={cover}
              alt=""
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                borderRadius: 2,
              }}
            />
            {/* Shadow overlay to create "behind" effect */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backgroundColor: 'rgba(0,0,0,0.15)',
                borderRadius: 2,
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

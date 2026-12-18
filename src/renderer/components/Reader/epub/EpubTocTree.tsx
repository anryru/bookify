import { useTheme } from '../../../theme/ThemeContext';
import type { EpubTocEntry } from './epubTypes';

interface EpubTocTreeProps {
  entries: EpubTocEntry[];
  onSelect: (index: number, fragment: string) => void;
  depth?: number;
}

export function EpubTocTree({ entries, onSelect, depth = 0 }: EpubTocTreeProps) {
  const theme = useTheme();

  return (
    <>
      {entries.map((entry, index) => (
        <div key={`${depth}-${index}-${entry.label}`} style={{ paddingLeft: depth * 12 }}>
          {entry.index >= 0 ? (
            <button
              type="button"
              onClick={() => onSelect(entry.index, entry.fragment)}
              style={{
                display: 'block',
                width: '100%',
                padding: '6px 12px',
                border: 'none',
                background: 'transparent',
                color: theme.colors.textSecondary,
                fontFamily: theme.fonts.family,
                fontSize: theme.fonts.sizeSm,
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              {entry.label}
            </button>
          ) : (
            <div
              style={{
                padding: '6px 12px',
                color: theme.colors.textMuted,
                fontFamily: theme.fonts.family,
                fontSize: theme.fonts.sizeSm,
                fontWeight: 600,
              }}
            >
              {entry.label}
            </div>
          )}
          {entry.subitems.length > 0 && (
            <EpubTocTree entries={entry.subitems} onSelect={onSelect} depth={depth + 1} />
          )}
        </div>
      ))}
    </>
  );
}

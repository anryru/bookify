import { useState, type CSSProperties } from 'react';

interface PlayerTextLinkProps {
  label: string;
  onClick: () => void;
  hoverColor: string;
  style: CSSProperties;
}

/**
 * Text-styled button used for the current book and author in player bars.
 */
export function PlayerTextLink({ label, onClick, hoverColor, style }: PlayerTextLinkProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      style={{
        display: 'block',
        width: '100%',
        minWidth: 0,
        margin: 0,
        padding: 0,
        border: 'none',
        background: 'transparent',
        fontFamily: 'inherit',
        textAlign: 'left',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        ...style,
        color: hovered ? hoverColor : style.color,
        textDecoration: hovered ? 'underline' : 'none',
      }}
    >
      {label}
    </button>
  );
}

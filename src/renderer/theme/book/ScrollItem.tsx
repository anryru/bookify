import { type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '../ThemeContext';

interface ScrollItemProps {
  children: ReactNode;
  onClick?: () => void;
  isActive?: boolean;
}

export function ScrollItem({ children, onClick, isActive }: ScrollItemProps) {
  const theme = useTheme();
  const c = theme.colors;

  return (
    <motion.div
      onClick={onClick}
      whileHover={{ scale: 1.01, y: -1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      style={{
        position: 'relative',
        padding: '14px 20px',
        cursor: onClick ? 'pointer' : 'default',
        background: isActive
          ? `linear-gradient(90deg, ${c.accent}14 0%, ${c.accent}08 100%)`
          : `linear-gradient(90deg, ${c.bgSurface}99 0%, ${c.bgCard}66 100%)`,
        borderRadius: theme.radius.sm,
        marginBottom: 8,
        overflow: 'hidden',
        fontFamily: theme.fonts.family,
      }}
    >
      {/* Left scroll roll */}
      <svg style={{
        position: 'absolute', left: -4, top: -4, bottom: -4, width: 14, pointerEvents: 'none',
      }} viewBox="0 0 14 100" preserveAspectRatio="none">
        <rect x="0" y="0" width="14" height="100" rx="7" fill={c.border} />
        <rect x="3" y="0" width="8" height="100" rx="4" fill={c.bgSurface} />
        <rect x="5" y="0" width="4" height="100" rx="2" fill={c.accent} opacity="0.15" />
      </svg>

      {/* Right scroll roll */}
      <svg style={{
        position: 'absolute', right: -4, top: -4, bottom: -4, width: 14, pointerEvents: 'none',
      }} viewBox="0 0 14 100" preserveAspectRatio="none">
        <rect x="0" y="0" width="14" height="100" rx="7" fill={c.border} />
        <rect x="3" y="0" width="8" height="100" rx="4" fill={c.bgSurface} />
        <rect x="5" y="0" width="4" height="100" rx="2" fill={c.accent} opacity="0.15" />
      </svg>

      {/* Top/bottom aged edges */}
      <div style={{
        position: 'absolute', top: 0, left: 10, right: 10, height: 1,
        background: `linear-gradient(90deg, transparent, ${c.border}, transparent)`,
      }} />
      <div style={{
        position: 'absolute', bottom: 0, left: 10, right: 10, height: 1,
        background: `linear-gradient(90deg, transparent, ${c.border}, transparent)`,
      }} />

      {/* Active highlight */}
      {isActive && (
        <div style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 3,
          background: `linear-gradient(180deg, transparent, ${c.accent}, transparent)`,
          opacity: 0.5,
        }} />
      )}

      <div style={{ position: 'relative', zIndex: 1, padding: '0 8px' }}>
        {children}
      </div>
    </motion.div>
  );
}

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
          ? `linear-gradient(90deg, rgba(196,152,48,0.08) 0%, rgba(196,152,48,0.03) 100%)`
          : `linear-gradient(90deg, rgba(42,26,10,0.6) 0%, rgba(52,32,16,0.4) 100%)`,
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
        <rect x="0" y="0" width="14" height="100" rx="7" fill="#3a2410" />
        <rect x="3" y="0" width="8" height="100" rx="4" fill="#2a1a0a" />
        <rect x="5" y="0" width="4" height="100" rx="2" fill="#c49830" opacity="0.15" />
      </svg>

      {/* Right scroll roll */}
      <svg style={{
        position: 'absolute', right: -4, top: -4, bottom: -4, width: 14, pointerEvents: 'none',
      }} viewBox="0 0 14 100" preserveAspectRatio="none">
        <rect x="0" y="0" width="14" height="100" rx="7" fill="#3a2410" />
        <rect x="3" y="0" width="8" height="100" rx="4" fill="#2a1a0a" />
        <rect x="5" y="0" width="4" height="100" rx="2" fill="#c49830" opacity="0.15" />
      </svg>

      {/* Top/bottom aged edges */}
      <div style={{
        position: 'absolute', top: 0, left: 10, right: 10, height: 1,
        background: `linear-gradient(90deg, transparent, ${theme.colors.border}, transparent)`,
      }} />
      <div style={{
        position: 'absolute', bottom: 0, left: 10, right: 10, height: 1,
        background: `linear-gradient(90deg, transparent, ${theme.colors.border}, transparent)`,
      }} />

      {/* Active highlight */}
      {isActive && (
        <div style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 3,
          background: `linear-gradient(180deg, transparent, ${theme.colors.accent}, transparent)`,
          opacity: 0.5,
        }} />
      )}

      <div style={{ position: 'relative', zIndex: 1, padding: '0 8px' }}>
        {children}
      </div>
    </motion.div>
  );
}

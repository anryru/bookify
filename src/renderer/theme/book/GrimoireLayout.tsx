import { type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTheme } from '../ThemeContext';
import { BookFrame } from './BookFrame';
import { RibbonNav } from './RibbonNav';

interface GrimoireLayoutProps {
  activeView: string;
  onNavigate: (view: string) => void;
  children: ReactNode;
  playerBar: ReactNode;
}

const MINIMIZE = '–';
const MAXIMIZE = '□';
const CLOSE = '✕';

const pageVariants = {
  initial: { opacity: 0, x: 60, rotateY: -2 },
  animate: { opacity: 1, x: 0, rotateY: 0 },
  exit: { opacity: 0, x: -60, rotateY: 2 },
};

export function GrimoireLayout({ activeView, onNavigate, children, playerBar }: GrimoireLayoutProps) {
  const theme = useTheme();

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      display: 'flex', flexDirection: 'column', overflow: 'hidden',
      fontFamily: theme.fonts.family,
    }}>
      {/* Title bar — styled as book spine top */}
      <div style={{
        height: 32,
        background: `linear-gradient(90deg, #0a0402 0%, #1a0e06 30%, #1a0e06 70%, #0a0402 100%)`,
        display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
        WebkitAppRegion: 'drag' as never,
        flexShrink: 0,
        borderBottom: `1px solid ${theme.colors.border}`,
      }}>
        <div style={{ WebkitAppRegion: 'no-drag' as never, display: 'flex' }}>
          {[
            { label: MINIMIZE, action: () => window.electron?.minimize() },
            { label: MAXIMIZE, action: () => window.electron?.maximize() },
            { label: CLOSE, action: () => window.electron?.close(), danger: true },
          ].map((btn) => (
            <button
              key={btn.label}
              onClick={btn.action}
              onMouseEnter={(e) => {
                if ('danger' in btn && btn.danger) {
                  e.currentTarget.style.backgroundColor = '#8b2020';
                  e.currentTarget.style.color = '#e8d5b0';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.color = theme.colors.textMuted;
              }}
              style={{
                width: 46, height: 32, border: 'none', background: 'transparent',
                color: theme.colors.textMuted, fontSize: theme.fonts.sizeMd, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Book spine — left edge */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
        {/* Spine decoration */}
        <div style={{
          width: 40,
          flexShrink: 0,
          background: `linear-gradient(90deg, #0a0402 0%, #1a0e06 40%, #2a1a0a 100%)`,
          borderRight: `1px solid ${theme.colors.border}`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '20px 0',
          position: 'relative',
          zIndex: 2,
        }}>
          {/* Top spine ornament */}
          <svg width="24" height="60" viewBox="0 0 24 60">
            <line x1="12" y1="0" x2="12" y2="60" stroke="#c49830" strokeWidth="1" opacity="0.3" />
            <circle cx="12" cy="15" r="4" fill="none" stroke="#c49830" strokeWidth="0.5" opacity="0.4" />
            <circle cx="12" cy="30" r="3" fill="none" stroke="#c49830" strokeWidth="0.5" opacity="0.3" />
            <circle cx="12" cy="45" r="4" fill="none" stroke="#c49830" strokeWidth="0.5" opacity="0.4" />
          </svg>

          {/* Spine title */}
          <div style={{
            writingMode: 'vertical-rl',
            textOrientation: 'mixed',
            color: theme.colors.accent,
            fontSize: 11,
            letterSpacing: 3,
            fontWeight: 600,
            opacity: 0.5,
            fontFamily: "'UnifrakturMaguntia', 'MedievalSharp', serif",
          }}>
            BOOKPLAYER
          </div>

          {/* Bottom spine ornament */}
          <svg width="24" height="60" viewBox="0 0 24 60">
            <line x1="12" y1="0" x2="12" y2="60" stroke="#c49830" strokeWidth="1" opacity="0.3" />
            <circle cx="12" cy="15" r="4" fill="none" stroke="#c49830" strokeWidth="0.5" opacity="0.4" />
            <circle cx="12" cy="30" r="3" fill="none" stroke="#c49830" strokeWidth="0.5" opacity="0.3" />
            <circle cx="12" cy="45" r="4" fill="none" stroke="#c49830" strokeWidth="0.5" opacity="0.4" />
          </svg>
        </div>

        {/* Book page area */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
        }}>
          {/* Ribbon navigation */}
          <div style={{
            background: `linear-gradient(180deg, #1a0e06 0%, #221608 100%)`,
            borderBottom: `1px solid ${theme.colors.border}`,
            flexShrink: 0,
          }}>
            <RibbonNav activeView={activeView} onNavigate={onNavigate} />
          </div>

          {/* Page content */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            overflowX: 'hidden',
            position: 'relative',
          }}>
            <BookFrame>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeView}
                  variants={pageVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={{ duration: 0.35, ease: 'easeInOut' }}
                  style={{ perspective: 1200 }}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            </BookFrame>
          </div>

          {/* Player footer */}
          {playerBar}
        </div>
      </div>
    </div>
  );
}

import { type ReactNode, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTheme } from '../ThemeContext';
import { BookFrame } from './BookFrame';
import { RibbonNav } from './RibbonNav';
import { RightSidebar } from '../../components/Layout/RightSidebar';
import { SidebarTab } from '../../components/Layout/SidebarTab';

interface GrimoireLayoutProps {
  activeView: string;
  onNavigate: (view: string) => void;
  children: ReactNode;
  playerBar: ReactNode;
  hasPlayer: boolean;
}

const MINIMIZE = '–';
const MAXIMIZE = '□';
const CLOSE = '✕';

const pageVariants = {
  initial: { opacity: 0, x: 60, rotateY: -2 },
  animate: { opacity: 1, x: 0, rotateY: 0 },
  exit: { opacity: 0, x: -60, rotateY: 2 },
};

export function GrimoireLayout({ activeView, onNavigate, children, playerBar, hasPlayer }: GrimoireLayoutProps) {
  const theme = useTheme();
  const c = theme.colors;
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false);

  const toggleSidebar = useCallback(() => {
    const next = !rightSidebarOpen;
    setRightSidebarOpen(next);
    window.electron?.resize(next ? 400 : -400);
  }, [rightSidebarOpen]);

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      display: 'flex', flexDirection: 'column', overflow: 'hidden',
      fontFamily: theme.fonts.family,
    }}>
      {/* Title bar — styled as book spine top */}
      <div style={{
        height: 32,
        background: `linear-gradient(90deg, ${c.bg}dd 0%, ${c.bg} 30%, ${c.bg} 70%, ${c.bg}dd 100%)`,
        display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
        WebkitAppRegion: 'drag' as never,
        flexShrink: 0,
        borderBottom: `1px solid ${c.border}`,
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
                  e.currentTarget.style.backgroundColor = c.danger;
                  e.currentTarget.style.color = c.textPrimary;
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.color = c.textMuted;
              }}
              style={{
                width: 46, height: 32, border: 'none', background: 'transparent',
                color: c.textMuted, fontSize: theme.fonts.sizeMd, cursor: 'pointer',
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
          background: `linear-gradient(90deg, ${c.bg}dd 0%, ${c.bg} 40%, ${c.bgSurface} 100%)`,
          borderRight: `1px solid ${c.border}`,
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
            <line x1="12" y1="0" x2="12" y2="60" stroke={c.accent} strokeWidth="1" opacity="0.3" />
            <circle cx="12" cy="15" r="4" fill="none" stroke={c.accent} strokeWidth="0.5" opacity="0.4" />
            <circle cx="12" cy="30" r="3" fill="none" stroke={c.accent} strokeWidth="0.5" opacity="0.3" />
            <circle cx="12" cy="45" r="4" fill="none" stroke={c.accent} strokeWidth="0.5" opacity="0.4" />
          </svg>

          {/* Spine title */}
          <div style={{
            writingMode: 'vertical-rl',
            textOrientation: 'mixed',
            color: c.accent,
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
            <line x1="12" y1="0" x2="12" y2="60" stroke={c.accent} strokeWidth="1" opacity="0.3" />
            <circle cx="12" cy="15" r="4" fill="none" stroke={c.accent} strokeWidth="0.5" opacity="0.4" />
            <circle cx="12" cy="30" r="3" fill="none" stroke={c.accent} strokeWidth="0.5" opacity="0.3" />
            <circle cx="12" cy="45" r="4" fill="none" stroke={c.accent} strokeWidth="0.5" opacity="0.4" />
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
            background: `linear-gradient(180deg, ${c.bg} 0%, ${c.bgOverlay} 100%)`,
            borderBottom: `1px solid ${c.border}`,
            flexShrink: 0,
          }}>
            <RibbonNav activeView={activeView} onNavigate={onNavigate} />
          </div>

          {/* Page content */}
          <div style={{
            flex: 1,
            minHeight: 0,
            position: 'relative',
            display: 'flex', flexDirection: 'column',
          }}>
            <BookFrame hasPlayer={hasPlayer}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeView}
                  variants={pageVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={{ duration: 0.35, ease: 'easeInOut' }}
                  style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            </BookFrame>
          </div>

          {/* Player footer */}
          {playerBar}
        </div>
        <RightSidebar isOpen={rightSidebarOpen} onClose={toggleSidebar} />
        <SidebarTab isOpen={rightSidebarOpen} onClick={toggleSidebar} />
      </div>
    </div>
  );
}

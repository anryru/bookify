import { type ReactNode, useState, useCallback } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { LeftSidebar } from './LeftSidebar';
import { RightSidebar } from './RightSidebar';
import { SidebarTab } from './SidebarTab';

interface AppLayoutProps {
  activeView: string;
  onNavigate: (view: string) => void;
  children: ReactNode;
  playerBar: ReactNode;
  hasPlayer: boolean;
}

const MINIMIZE = '–';
const MAXIMIZE = '□';
const CLOSE = '✕';

export default function AppLayout({ activeView, onNavigate, children, playerBar, hasPlayer }: AppLayoutProps) {
  const theme = useTheme();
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
    }}>
      <div style={{
        height: 32, backgroundColor: theme.colors.bgSurface,
        display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
        WebkitAppRegion: 'drag' as never, flexShrink: 0,
      }}>
        <div style={{ WebkitAppRegion: 'no-drag' as never, display: 'flex' }}>
          <button onClick={() => window.electron?.minimize()} style={{
            width: 46, height: 32, border: 'none', background: 'transparent',
            color: theme.colors.textMuted, fontSize: theme.fonts.sizeMd, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>{MINIMIZE}</button>
          <button onClick={() => window.electron?.maximize()} style={{
            width: 46, height: 32, border: 'none', background: 'transparent',
            color: theme.colors.textMuted, fontSize: theme.fonts.sizeMd, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>{MAXIMIZE}</button>
          <button onClick={() => window.electron?.close()} style={{
            width: 46, height: 32, border: 'none', background: 'transparent',
            color: theme.colors.textMuted, fontSize: theme.fonts.sizeMd, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }} onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#e81123'; e.currentTarget.style.color = theme.colors.textPrimary; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = theme.colors.textMuted; }}
          >{CLOSE}</button>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
        <LeftSidebar activeView={activeView} onNavigate={onNavigate} />
        <main style={{
          flex: 1,
          backgroundColor: theme.colors.bg,
          overflowY: 'hidden',
          overflowX: 'hidden',
          paddingBottom: hasPlayer ? 20 : 0,
          fontFamily: theme.fonts.family,
          display: 'flex', flexDirection: 'column',
        }}>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {children}
          </div>
        </main>
        <RightSidebar isOpen={rightSidebarOpen} onClose={toggleSidebar} />
        <SidebarTab isOpen={rightSidebarOpen} onClick={toggleSidebar} />
      </div>

      {playerBar}
    </div>
  );
}

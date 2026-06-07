import type { ReactNode } from 'react';
import { LeftSidebar } from './LeftSidebar';
import { PlayerBar } from '../Player/PlayerBar';

interface AppLayoutProps {
  activeView: string;
  onNavigate: (view: string) => void;
  children: ReactNode;
}

const MINIMIZE = '–';
const MAXIMIZE = '□';
const CLOSE = '✕';

export default function AppLayout({ activeView, onNavigate, children }: AppLayoutProps) {
  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
    }}>
      {/* Title bar (draggable, frameless window) */}
      <div style={{
        height: 32,
        backgroundColor: '#000000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        WebkitAppRegion: 'drag' as never,
        flexShrink: 0,
      }}>
        <div style={{ WebkitAppRegion: 'no-drag' as never, display: 'flex' }}>
          <button onClick={() => window.electron?.minimize()} style={{
            width: 46, height: 32, border: 'none', background: 'transparent',
            color: '#aaaaaa', fontSize: 14, cursor: 'pointer', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
          }}>{MINIMIZE}</button>
          <button onClick={() => window.electron?.maximize()} style={{
            width: 46, height: 32, border: 'none', background: 'transparent',
            color: '#aaaaaa', fontSize: 14, cursor: 'pointer', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
          }}>{MAXIMIZE}</button>
          <button onClick={() => window.electron?.close()} style={{
            width: 46, height: 32, border: 'none', background: 'transparent',
            color: '#aaaaaa', fontSize: 14, cursor: 'pointer', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
          }} onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#e81123'; e.currentTarget.style.color = '#fff'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#aaaaaa'; }}
          >{CLOSE}</button>
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <LeftSidebar activeView={activeView} onNavigate={onNavigate} />
        <main style={{
          flex: 1,
          backgroundColor: '#121212',
          overflowY: 'auto',
          overflowX: 'hidden',
          paddingBottom: 80,
        }}>
          {children}
        </main>
      </div>

      <PlayerBar />
    </div>
  );
}

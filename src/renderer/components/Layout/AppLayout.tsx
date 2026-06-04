import type { ReactNode } from 'react';
import { LeftSidebar } from './LeftSidebar';
import { PlayerBar } from '../Player/PlayerBar';

interface AppLayoutProps {
  activeView: string;
  onNavigate: (view: string) => void;
  children: ReactNode;
}

const LAYOUT_STYLE: React.CSSProperties = {
  display: 'flex',
  height: '100vh',
  overflow: 'hidden',
};

const MAIN_STYLE: React.CSSProperties = {
  flex: 1,
  backgroundColor: '#121212',
  overflowY: 'auto',
  paddingBottom: 80,
};

export default function AppLayout({ activeView, onNavigate, children }: AppLayoutProps) {
  return (
    <div style={LAYOUT_STYLE}>
      <LeftSidebar activeView={activeView} onNavigate={onNavigate} />
      <main style={MAIN_STYLE}>
        {children}
      </main>
      <PlayerBar />
    </div>
  );
}

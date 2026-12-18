import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('../../src/renderer/components/Layout/ChaptersPanel', () => ({
  ChaptersPanel: () => React.createElement('div', { 'data-testid': 'chapters-panel' }),
}));

vi.mock('../../src/renderer/components/Layout/LyricsPanel', () => ({
  LyricsPanel: () => React.createElement('div', { 'data-testid': 'lyrics-panel' }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { RightSidebar } from '../../src/renderer/components/Layout/RightSidebar';

describe('RightSidebar mounted content', () => {
  afterEach(() => {
    cleanup();
  });

  it('does not keep panel content mounted while the sidebar is closed', () => {
    const { rerender } = render(<RightSidebar isOpen={false} onClose={vi.fn()} />);

    expect(screen.queryByTestId('chapters-panel')).toBeNull();
    expect(screen.queryByTestId('lyrics-panel')).toBeNull();
    expect(screen.queryByRole('button', { name: 'player.lyrics' })).toBeNull();

    rerender(<RightSidebar isOpen onClose={vi.fn()} />);
    expect(screen.getByTestId('chapters-panel')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'player.lyrics' }));
    expect(screen.getByTestId('lyrics-panel')).toBeTruthy();

    rerender(<RightSidebar isOpen={false} onClose={vi.fn()} />);
    expect(screen.queryByTestId('chapters-panel')).toBeNull();
    expect(screen.queryByTestId('lyrics-panel')).toBeNull();
  });
});

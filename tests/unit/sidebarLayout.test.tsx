import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('../../src/renderer/components/Layout/LeftSidebar', () => ({
  LeftSidebar: () => null,
}));

vi.mock('../../src/renderer/components/Layout/RightSidebar', async () => {
  const React = await import('react');
  return {
    RightSidebar: ({ isOpen }: { isOpen: boolean }) =>
      React.createElement('div', { 'data-testid': 'right-sidebar' }, isOpen ? 'open' : 'closed'),
  };
});

vi.mock('../../src/renderer/components/Layout/SidebarTab', async () => {
  const React = await import('react');
  return {
    SidebarTab: ({ onClick }: { onClick: () => void }) =>
      React.createElement('button', { type: 'button', onClick }, 'toggle-sidebar'),
  };
});

import AppLayout from '../../src/renderer/components/Layout/AppLayout';

describe('Obsidian right sidebar', () => {
  const resize = vi.fn();

  beforeEach(() => {
    resize.mockReset();
    Object.defineProperty(window, 'electron', {
      configurable: true,
      value: {
        resize,
        minimize: vi.fn(),
        maximize: vi.fn(),
        close: vi.fn(),
      },
    });
  });

  afterEach(() => {
    cleanup();
    delete (window as any).electron;
  });

  it('opens inward without resizing the window', () => {
    render(
      <AppLayout
        activeView="home"
        onNavigate={vi.fn()}
        playerBar={null}
        hasPlayer={false}
      >
        <div>content</div>
      </AppLayout>
    );

    expect(screen.getByTestId('right-sidebar').textContent).toBe('closed');

    fireEvent.click(screen.getByRole('button', { name: 'toggle-sidebar' }));

    expect(screen.getByTestId('right-sidebar').textContent).toBe('open');
    expect(resize).not.toHaveBeenCalled();
  });
});

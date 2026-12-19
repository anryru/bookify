import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { BookLoader } from '../../src/renderer/components/BookLoader';
import { LoadingAnimationProvider } from '../../src/renderer/context/LoadingAnimationContext';

describe('BookLoader', () => {
  afterEach(() => {
    cleanup();
  });

  it.each(['shuffle', 'shelf', 'stack'] as const)(
    'renders the %s animation variant as an accessible status',
    (variant) => {
      render(<BookLoader variant={variant} size="sm" />);
      const status = screen.getByRole('status', { name: 'common.loading' });
      expect(status.getAttribute('data-variant')).toBe(variant);
    }
  );

  it('fills and centers its container when centered', () => {
    render(<BookLoader centered />);
    const status = screen.getByRole('status', { name: 'common.loading' });
    expect(status.style.display).toBe('flex');
    expect(status.style.width).toBe('100%');
    expect(status.style.height).toBe('100%');
    expect(status.style.minHeight).toBe('240px');
  });

  it('uses the configured loading animation from settings', () => {
    render(
      <LoadingAnimationProvider value="shelf">
        <BookLoader />
      </LoadingAnimationProvider>
    );

    expect(screen.getByRole('status', { name: 'common.loading' }).getAttribute('data-variant'))
      .toBe('shelf');
  });
});

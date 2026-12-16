import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/renderer/i18n', () => ({
  default: { t: (key: string) => key },
}));

import { describeAuthError } from '../../src/renderer/utils/authErrors';

describe('auth error messages', () => {
  it('maps a failed fetch to a server connection message', () => {
    expect(describeAuthError(new TypeError('Failed to fetch'), 'password')).toBe(
      'auth.errorServer'
    );
    expect(describeAuthError(new TypeError('Failed to parse URL from bad-address'), 'apiKey')).toBe(
      'auth.errorServer'
    );
  });

  it('maps 401 responses to credential errors', () => {
    expect(describeAuthError(new Error('HTTP 401: Unauthorized'), 'password')).toBe(
      'auth.errorAuth'
    );
    expect(describeAuthError(new Error('Unauthorized'), 'password')).toBe('auth.errorAuth');
  });

  it('uses a separate message for an invalid API key', () => {
    expect(describeAuthError(new Error('Unauthorized'), 'apiKey')).toBe('auth.errorApiKey');
  });
});

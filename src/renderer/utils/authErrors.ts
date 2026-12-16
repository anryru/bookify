import i18n from '../i18n';

export type AuthErrorMode = 'password' | 'apiKey';

const SERVER_ERROR_PATTERN =
  /failed to fetch|fetch failed|networkerror|network request failed|failed to parse url|request timeout|aborted/i;

export function describeAuthError(error: unknown, mode: AuthErrorMode): string {
  const message = error instanceof Error ? error.message : '';

  if (/^HTTP (401|403)\b/i.test(message) || /unauthorized/i.test(message)) {
    return String(i18n.t(mode === 'apiKey' ? 'auth.errorApiKey' : 'auth.errorAuth'));
  }

  if (error instanceof TypeError || SERVER_ERROR_PATTERN.test(message)) {
    return String(i18n.t('auth.errorServer'));
  }

  return message || String(i18n.t('auth.errorAuth'));
}

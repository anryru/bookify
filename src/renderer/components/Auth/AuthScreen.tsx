import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';

export function AuthScreen() {
  const { t } = useTranslation();
  const { login, loginWithApiKey, error, isLoading } = useAuth();
  const theme = useTheme();
  const isGrimoire = theme.fonts.family.includes('Georgia');

  const [serverUrl, setServerUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [useApiKey, setUseApiKey] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (useApiKey) {
      await loginWithApiKey(serverUrl, apiKey);
    } else {
      await login(serverUrl, username, password);
    }
  };

  return (
    <div style={{
      backgroundColor: theme.colors.bg, color: theme.colors.textPrimary,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '100vh', margin: 0, fontFamily: theme.fonts.family,
    }}>
      <form onSubmit={handleSubmit} style={{
        backgroundColor: theme.colors.bgCard, borderRadius: theme.radius.lg,
        padding: 32, width: 360, display: 'flex', flexDirection: 'column', gap: 16,
        boxShadow: isGrimoire ? '0 8px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)' : undefined,
        border: isGrimoire ? `1px solid ${theme.colors.border}` : 'none',
      }}>
        <h1 style={{
          margin: 0, fontSize: theme.fonts.size2xl, fontWeight: 600, textAlign: 'center',
          color: isGrimoire ? theme.colors.accent : theme.colors.textPrimary,
        }}>
          {isGrimoire ? '✦ ' : ''}{t('auth.title')}{isGrimoire ? ' ✦' : ''}
        </h1>
        <p style={{ margin: 0, fontSize: theme.fonts.sizeMd, textAlign: 'center', color: theme.colors.textMuted }}>
          {t('auth.subtitle')}
        </p>

        <input type="text" placeholder={t('auth.serverUrlPlaceholder')} value={serverUrl}
          onChange={(e) => setServerUrl(e.target.value)} required
          style={{ backgroundColor: theme.colors.bgInput, color: theme.colors.textPrimary, border: 'none', borderRadius: theme.radius.md, padding: '10px 12px', fontSize: theme.fonts.sizeMd, outline: 'none' }} />

        <button type="button" onClick={() => setUseApiKey(!useApiKey)}
          style={{ backgroundColor: 'transparent', color: '#8888ff', border: 'none', fontSize: theme.fonts.sizeSm, cursor: 'pointer', textAlign: 'left', padding: 0 }}>
          {useApiKey ? t('auth.useLogin') : t('auth.useApiKey')}
        </button>

        {useApiKey ? (
          <input type="text" placeholder={t('auth.apiKey')} value={apiKey}
            onChange={(e) => setApiKey(e.target.value)} required
            style={{ backgroundColor: theme.colors.bgInput, color: theme.colors.textPrimary, border: 'none', borderRadius: theme.radius.md, padding: '10px 12px', fontSize: theme.fonts.sizeMd, outline: 'none' }} />
        ) : (
          <>
            <input type="text" placeholder={t('auth.username')} value={username}
              onChange={(e) => setUsername(e.target.value)} required
              style={{ backgroundColor: theme.colors.bgInput, color: theme.colors.textPrimary, border: 'none', borderRadius: theme.radius.md, padding: '10px 12px', fontSize: theme.fonts.sizeMd, outline: 'none' }} />
            <input type="password" placeholder={t('auth.password')} value={password}
              onChange={(e) => setPassword(e.target.value)} required
              style={{ backgroundColor: theme.colors.bgInput, color: theme.colors.textPrimary, border: 'none', borderRadius: theme.radius.md, padding: '10px 12px', fontSize: theme.fonts.sizeMd, outline: 'none' }} />
          </>
        )}

        {error && (
          <p style={{ margin: 0, fontSize: theme.fonts.sizeSm, color: theme.colors.danger, textAlign: 'center' }}>
            {error}
          </p>
        )}

        <button type="submit" disabled={isLoading}
          style={{
            backgroundColor: isLoading ? theme.colors.textFaint : theme.colors.accent,
            color: theme.colors.textPrimary, border: 'none', borderRadius: theme.radius.md,
            padding: '10px 12px', fontSize: theme.fonts.sizeMd, fontWeight: 600,
            cursor: isLoading ? 'not-allowed' : 'pointer',
          }}>
          {isLoading ? t('common.loading') : useApiKey ? t('auth.connect') : t('auth.login')}
        </button>
      </form>
    </div>
  );
}

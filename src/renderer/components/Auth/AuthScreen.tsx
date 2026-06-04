import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';

export function AuthScreen() {
  const { t } = useTranslation();
  const { login, loginWithApiKey, error, isLoading } = useAuth();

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
    <div
      style={{
        backgroundColor: '#121212',
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        margin: 0,
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          backgroundColor: '#1e1e1e',
          borderRadius: 12,
          padding: 32,
          width: 360,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: 24,
            fontWeight: 600,
            textAlign: 'center',
          }}
        >
          {t('auth.title')}
        </h1>
        <p
          style={{
            margin: 0,
            fontSize: 14,
            textAlign: 'center',
            color: '#aaaaaa',
          }}
        >
          {t('auth.subtitle')}
        </p>

        <input
          type="text"
          placeholder={t('auth.serverUrlPlaceholder')}
          value={serverUrl}
          onChange={(e) => setServerUrl(e.target.value)}
          required
          style={{
            backgroundColor: '#2a2a2a',
            color: '#ffffff',
            border: 'none',
            borderRadius: 8,
            padding: '10px 12px',
            fontSize: 14,
            outline: 'none',
          }}
        />

        <button
          type="button"
          onClick={() => setUseApiKey(!useApiKey)}
          style={{
            backgroundColor: 'transparent',
            color: '#8888ff',
            border: 'none',
            fontSize: 13,
            cursor: 'pointer',
            textAlign: 'left',
            padding: 0,
          }}
        >
          {useApiKey ? t('auth.useLogin') : t('auth.useApiKey')}
        </button>

        {useApiKey ? (
          <input
            type="text"
            placeholder={t('auth.apiKey')}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            required
            style={{
              backgroundColor: '#2a2a2a',
              color: '#ffffff',
              border: 'none',
              borderRadius: 8,
              padding: '10px 12px',
              fontSize: 14,
              outline: 'none',
            }}
          />
        ) : (
          <>
            <input
              type="text"
              placeholder={t('auth.username')}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              style={{
                backgroundColor: '#2a2a2a',
                color: '#ffffff',
                border: 'none',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 14,
                outline: 'none',
              }}
            />
            <input
              type="password"
              placeholder={t('auth.password')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{
                backgroundColor: '#2a2a2a',
                color: '#ffffff',
                border: 'none',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 14,
                outline: 'none',
              }}
            />
          </>
        )}

        {error && (
          <p
            style={{
              margin: 0,
              fontSize: 13,
              color: '#ff6666',
              textAlign: 'center',
            }}
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isLoading}
          style={{
            backgroundColor: isLoading ? '#555555' : '#6c5ce7',
            color: '#ffffff',
            border: 'none',
            borderRadius: 8,
            padding: '10px 12px',
            fontSize: 14,
            fontWeight: 600,
            cursor: isLoading ? 'not-allowed' : 'pointer',
          }}
        >
          {isLoading ? t('common.loading') : useApiKey ? t('auth.connect') : t('auth.login')}
        </button>
      </form>
    </div>
  );
}

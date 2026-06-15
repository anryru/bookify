import { useTranslation } from 'react-i18next';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import type { DesignId } from '../../theme/ThemeContext';
import { DesignPreview } from '../DesignSettings/DesignPreview';
import type { CSSProperties } from 'react';
import type { PlaybackRate } from '../../context/PlayerContext';
import { PLAYBACK_RATES } from '../../context/PlayerContext';

export function SettingsPage() {
  const { t } = useTranslation();
  const { settings, isLoading, updateSettings, disconnect } = useSettings();
  const { serverConfig } = useAuth();
  const theme = useTheme();
  const isGrimoire = theme.fonts.family.includes('Crimson Text');

  if (isLoading) {
    return (
      <div style={{ padding: '24px 32px', color: theme.colors.textMuted }}>
        {t('common.loading')}
      </div>
    );
  }

  const volumePercent = Math.round(settings.volume * 100);

  const PAGE_STYLE: CSSProperties = {
    padding: '24px 32px',
    paddingBottom: 40,
    maxWidth: 640,
  };

  const TITLE_STYLE: CSSProperties = {
    fontSize: theme.fonts.size3xl,
    fontWeight: 700,
    margin: '0 0 24px 0',
    color: theme.colors.textSecondary,
  };

  const SECTION_STYLE: CSSProperties = { marginBottom: 28 };

  const SECTION_TITLE_STYLE: CSSProperties = {
    fontSize: theme.fonts.sizeSm,
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    color: theme.colors.textMuted,
    margin: '0 0 12px 0',
    letterSpacing: 0.5,
  };

  const CARD_STYLE: CSSProperties = {
    backgroundColor: theme.colors.bgSurface,
    borderRadius: theme.radius.lg,
    padding: '16px 20px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 16,
  };

  const ROW_STYLE: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  };

  const LABEL_STYLE: CSSProperties = {
    fontSize: theme.fonts.sizeMd,
    color: theme.colors.textSecondary,
    flexShrink: 0,
  };

  const SUB_LABEL_STYLE: CSSProperties = {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  };

  const VALUE_STYLE: CSSProperties = {
    fontSize: theme.fonts.sizeSm,
    color: theme.colors.textMuted,
    textAlign: 'right' as const,
    wordBreak: 'break-all' as const,
  };

  const SELECT_STYLE: CSSProperties = {
    backgroundColor: theme.colors.bgInput,
    color: theme.colors.textPrimary,
    border: 'none',
    borderRadius: theme.radius.md,
    padding: '8px 12px',
    fontSize: theme.fonts.sizeMd,
    outline: 'none',
    cursor: 'pointer',
    minWidth: 120,
  };

  const RANGE_STYLE: CSSProperties = {
    accentColor: theme.colors.accent,
    cursor: 'pointer',
    flex: 1,
    minWidth: 100,
  };

  const RANGE_VALUE_STYLE: CSSProperties = {
    fontSize: theme.fonts.sizeSm,
    color: theme.colors.textMuted,
    minWidth: 48,
    textAlign: 'right' as const,
  };

  const TOGGLE_STYLE = (on: boolean): CSSProperties => ({
    width: 44, height: 24, borderRadius: 12, border: 'none', cursor: 'pointer',
    background: on ? theme.colors.accent : theme.colors.bgInput,
    position: 'relative' as const, transition: 'background 0.15s', flexShrink: 0,
  });

  const TOGGLE_KNOB_STYLE = (on: boolean): CSSProperties => ({
    width: 20, height: 20, borderRadius: '50%', background: theme.colors.textPrimary,
    position: 'absolute' as const, top: 2, left: on ? 22 : 2, transition: 'left 0.15s',
  });

  const BUTTON_STYLE: CSSProperties = {
    backgroundColor: theme.colors.bgInput,
    color: theme.colors.textSecondary,
    border: 'none',
    borderRadius: theme.radius.md,
    padding: '8px 16px',
    fontSize: theme.fonts.sizeMd,
    cursor: 'pointer',
    transition: 'background 0.15s',
  };

  const DANGER_BUTTON_STYLE: CSSProperties = {
    backgroundColor: 'transparent',
    color: theme.colors.danger,
    border: `1px solid ${theme.colors.danger}`,
    borderRadius: theme.radius.md,
    padding: '10px 20px',
    fontSize: theme.fonts.sizeMd,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'background 0.15s',
  };

  const PATH_ROW_STYLE: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  };

  const PATH_VALUE_STYLE: CSSProperties = {
    flex: 1,
    fontSize: theme.fonts.sizeSm,
    color: theme.colors.textMuted,
    backgroundColor: theme.colors.bgInput,
    borderRadius: theme.radius.md,
    padding: '8px 12px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  };

  return (
    <div style={PAGE_STYLE}>
      <h1 style={TITLE_STYLE}>{t('settings.title')}</h1>

      {/* SERVER */}
      <div style={SECTION_STYLE}>
        <h3 style={SECTION_TITLE_STYLE}>{t('settings.server')}</h3>
        <div style={CARD_STYLE}>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.serverAddress')}</span>
            <span style={VALUE_STYLE}>{serverConfig?.url || '—'}</span>
          </div>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('auth.username')}</span>
            <span style={VALUE_STYLE}>{serverConfig?.username || '—'}</span>
          </div>
          <div style={ROW_STYLE}>
            <div style={{ flex: 1 }} />
            <button style={DANGER_BUTTON_STYLE} onClick={disconnect}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = theme.colors.danger; e.currentTarget.style.color = theme.colors.textPrimary; }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = theme.colors.danger; }}>
              {t('settings.changeServer')}
            </button>
          </div>
        </div>
      </div>

      {/* AUDIO */}
      <div style={SECTION_STYLE}>
        <h3 style={SECTION_TITLE_STYLE}>{t('settings.audio')}</h3>
        <div style={CARD_STYLE}>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.volume')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, justifyContent: 'flex-end' }}>
              <input type="range" min={0} max={100} value={volumePercent}
                onChange={(e) => updateSettings({ volume: Number(e.target.value) / 100 })}
                style={RANGE_STYLE} />
              <span style={RANGE_VALUE_STYLE}>{volumePercent}%</span>
            </div>
          </div>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.defaultSpeed')}</span>
            <select value={settings.defaultPlaybackRate}
              onChange={(e) => updateSettings({ defaultPlaybackRate: Number(e.target.value) as PlaybackRate })}
              style={SELECT_STYLE}>
              {PLAYBACK_RATES.map((rate) => (
                <option key={rate} value={rate}>{rate}x</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* PLAYER */}
      <div style={SECTION_STYLE}>
        <h3 style={SECTION_TITLE_STYLE}>{t('settings.player')}</h3>
        <div style={CARD_STYLE}>
          <div style={ROW_STYLE}>
            <div>
              <span style={LABEL_STYLE}>{t('settings.sliderMode')}</span>
              <div style={SUB_LABEL_STYLE}>
                {settings.progressMode === 'book' ? t('player.bookProgress') : t('player.chapterProgress')}
              </div>
            </div>
            <select value={settings.progressMode}
              onChange={(e) => updateSettings({ progressMode: e.target.value as 'book' | 'chapter' })}
              style={SELECT_STYLE}>
              <option value="book">{t('player.bookProgress')}</option>
              <option value="chapter">{t('player.chapterProgress')}</option>
            </select>
          </div>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.autoPause')}</span>
            <button style={TOGGLE_STYLE(settings.autoPauseOnMinimize)}
              onClick={() => updateSettings({ autoPauseOnMinimize: !settings.autoPauseOnMinimize })}>
              <div style={TOGGLE_KNOB_STYLE(settings.autoPauseOnMinimize)} />
            </button>
          </div>
        </div>
      </div>

      {/* INTERFACE */}
      <div style={SECTION_STYLE}>
        <h3 style={SECTION_TITLE_STYLE}>{t('settings.interface')}</h3>
        <div style={CARD_STYLE}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span style={LABEL_STYLE}>{t('settings.design')}</span>
            <div style={{ display: 'flex', gap: 20 }}>
              <DesignPreview design="obsidian" selected={settings.design === 'obsidian'} onSelect={(d) => updateSettings({ design: d })} />
              <DesignPreview design="grimoire" selected={settings.design === 'grimoire'} onSelect={(d) => updateSettings({ design: d })} />
            </div>
          </div>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.theme')}</span>
            <select value={settings.theme}
              onChange={(e) => updateSettings({ theme: e.target.value as 'dark' | 'light' | 'system' })}
              style={SELECT_STYLE}>
              <option value="dark">{t('settings.themeDark')}</option>
              <option value="light">{t('settings.themeLight')}</option>
              <option value="system">{t('settings.themeSystem')}</option>
            </select>
          </div>
          <div style={ROW_STYLE}>
            <div>
              <span style={LABEL_STYLE}>{t('settings.gridDensity')}</span>
              <div style={SUB_LABEL_STYLE}>
                {settings.gridDensity === 'comfortable' ? t('settings.gridDensityComfortable') : t('settings.gridDensityCompact')}
              </div>
            </div>
            <select value={settings.gridDensity}
              onChange={(e) => updateSettings({ gridDensity: e.target.value as 'compact' | 'comfortable' })}
              style={SELECT_STYLE}>
              <option value="comfortable">{t('settings.gridDensityComfortable')}</option>
              <option value="compact">{t('settings.gridDensityCompact')}</option>
            </select>
          </div>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.language')}</span>
            <select value={settings.language}
              onChange={(e) => updateSettings({ language: e.target.value as 'en' | 'ru' })}
              style={SELECT_STYLE}>
              <option value="en">English</option>
              <option value="ru">Русский</option>
            </select>
          </div>
        </div>
      </div>

      {/* BOOK LYRICS */}
      <div style={SECTION_STYLE}>
        <h3 style={SECTION_TITLE_STYLE}>{t('settings.bookLyrics')}</h3>
        <div style={CARD_STYLE}>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.bookLyricsEnabled')}</span>
            <button style={TOGGLE_STYLE(settings.bookLyricsEnabled)}
              onClick={() => updateSettings({ bookLyricsEnabled: !settings.bookLyricsEnabled })}>
              <div style={TOGGLE_KNOB_STYLE(settings.bookLyricsEnabled)} />
            </button>
          </div>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.bookLyricsPath')}</span>
          </div>
          <div style={PATH_ROW_STYLE}>
            <div style={PATH_VALUE_STYLE}>{settings.bookLyricsPath || '—'}</div>
            <button style={BUTTON_STYLE} onClick={async () => {
              const result = await window.api.lyrics.browse();
              if (result) {
                updateSettings({ bookLyricsPath: result });
              }
            }}>{t('settings.browse')}</button>
          </div>
        </div>
      </div>

      {/* SYNC */}
      <div style={SECTION_STYLE}>
        <h3 style={SECTION_TITLE_STYLE}>{t('settings.sync')}</h3>
        <div style={CARD_STYLE}>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.syncInterval')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, justifyContent: 'flex-end' }}>
              <input type="range" min={5} max={60} step={5} value={settings.syncInterval}
                onChange={(e) => updateSettings({ syncInterval: Number(e.target.value) })}
                style={RANGE_STYLE} />
              <span style={RANGE_VALUE_STYLE}>{settings.syncInterval}s</span>
            </div>
          </div>
        </div>
      </div>

      {/* ACCOUNT */}
      <div style={SECTION_STYLE}>
        <h3 style={SECTION_TITLE_STYLE}>{t('settings.account')}</h3>
        <div style={CARD_STYLE}>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.disconnect')}</span>
            <button style={DANGER_BUTTON_STYLE} onClick={disconnect}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = theme.colors.danger; e.currentTarget.style.color = theme.colors.textPrimary; }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = theme.colors.danger; }}>
              {t('settings.disconnect')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

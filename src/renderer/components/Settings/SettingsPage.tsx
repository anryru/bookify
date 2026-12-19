import { useTranslation } from 'react-i18next';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';

import { DesignPreview } from '../DesignSettings/DesignPreview';
import { BookLoader } from '../BookLoader';
import { useEffect, useState, type CSSProperties } from 'react';
import type { PlaybackRate } from '../../context/PlayerContext';
import { PLAYBACK_RATES } from '../../context/PlayerContext';
import type { UpdateState } from '../../../shared/updater';
import type { EpubFont, EpubTheme, LoadingAnimation } from '../../../shared/settings';

export function SettingsPage() {
  const { t } = useTranslation();
  const { settings, isLoading, updateSettings, disconnect } = useSettings();
  const { serverConfig } = useAuth();
  const theme = useTheme();
  const [syncerApiKeyInput, setSyncerApiKeyInput] = useState('');
  const [syncerKeySaved, setSyncerKeySaved] = useState(false);
  const [syncerTesting, setSyncerTesting] = useState(false);
  const [syncerTestResult, setSyncerTestResult] = useState<{ ok: boolean; version?: string; error?: string } | null>(null);
  const [updateState, setUpdateState] = useState<UpdateState | null>(null);
  const [updateBusy, setUpdateBusy] = useState(false);

  useEffect(() => {
    const api = window.api?.updater;
    if (!api) return;

    let cancelled = false;
    api.getState()
      .then((state) => {
        if (!cancelled) setUpdateState(state);
      })
      .catch(() => {});

    const unsubscribe = api.onState((state) => {
      if (!cancelled) setUpdateState(state);
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  if (isLoading) {
    return <BookLoader size="lg" centered />;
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

  const NUMBER_INPUT_STYLE: CSSProperties = {
    backgroundColor: theme.colors.bgInput,
    color: theme.colors.textPrimary,
    border: 'none',
    borderRadius: theme.radius.md,
    padding: '8px 12px',
    fontSize: theme.fonts.sizeMd,
    outline: 'none',
    width: 120,
    textAlign: 'right',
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

  const INPUT_STYLE: CSSProperties = {
    backgroundColor: theme.colors.bgInput,
    color: theme.colors.textPrimary,
    border: 'none',
    borderRadius: theme.radius.md,
    padding: '8px 12px',
    fontSize: theme.fonts.sizeMd,
    outline: 'none',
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

  const handleSaveSyncerApiKey = async () => {
    const apiKey = syncerApiKeyInput.trim();
    if (!apiKey || !window.api.lyricsSyncer) return;
    try {
      await window.api.lyricsSyncer.setApiKey(apiKey);
      setSyncerApiKeyInput('');
      setSyncerKeySaved(true);
      setSyncerTestResult(null);
    } catch {
      setSyncerKeySaved(false);
    }
  };

  const handleCheckForUpdates = async () => {
    const api = window.api?.updater;
    if (!api) return;
    setUpdateBusy(true);
    try {
      await api.check();
    } finally {
      setUpdateBusy(false);
    }
  };

  const handleDownloadUpdate = async () => {
    const api = window.api?.updater;
    if (!api?.download) return;
    setUpdateBusy(true);
    try {
      await api.download();
    } finally {
      setUpdateBusy(false);
    }
  };

  const handleInstallUpdate = async () => {
    const api = window.api?.updater;
    if (!api) return;
    await api.install();
  };

  const handleTestSyncer = async () => {
    if (!window.api.lyricsSyncer) return;
    setSyncerTesting(true);
    try {
      const result = await window.api.lyricsSyncer.testConnection();
      setSyncerTestResult(result);
    } catch (error) {
      setSyncerTestResult({
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setSyncerTesting(false);
    }
  };

  const updateStatus = updateState?.status ?? 'idle';
  const updateVersion = updateState?.latestVersion || updateState?.currentVersion || '';
  const updateInProgress =
    updateBusy ||
    updateStatus === 'checking' ||
    updateStatus === 'downloading' ||
    updateStatus === 'available';
  const updateApiAvailable = !!window.api?.updater;
  const updateProgress = updateState?.progress ?? 0;

  let updateStatusText = t('settings.updatesIdle');
  if (updateStatus === 'checking') {
    updateStatusText = t('settings.updatesChecking');
  } else if (updateStatus === 'available') {
    updateStatusText = t('settings.updateAvailable', { version: updateVersion });
  } else if (updateStatus === 'downloading') {
    updateStatusText = t('settings.updatesDownloadingProgress', {
      percent: Math.round(updateProgress),
    });
  } else if (updateStatus === 'downloaded') {
    updateStatusText = t('settings.updateReady', { version: updateVersion });
  } else if (updateStatus === 'not-available') {
    updateStatusText = t('settings.updateLatest');
  } else if (updateStatus === 'error') {
    updateStatusText = t('settings.updateFailed');
  } else if (updateStatus === 'disabled') {
    updateStatusText = t('settings.updatesDisabled');
  }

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
            <div>
              <label htmlFor="smart-rewind" style={LABEL_STYLE}>{t('settings.smartRewind')}</label>
              <div style={SUB_LABEL_STYLE}>{t('settings.smartRewindHint')}</div>
            </div>
            <input
              id="smart-rewind"
              type="checkbox"
              checked={settings.smartRewind !== false}
              onChange={(e) => updateSettings({ smartRewind: e.target.checked })}
            />
          </div>
        </div>
      </div>

      {/* EPUB */}
      <div style={SECTION_STYLE}>
        <h3 style={SECTION_TITLE_STYLE}>{t('settings.epub')}</h3>
        <div style={CARD_STYLE}>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.epubFont')}</span>
            <select
              aria-label={t('settings.epubFont')}
              value={settings.epubFont}
              onChange={(e) => updateSettings({ epubFont: e.target.value as EpubFont })}
              style={SELECT_STYLE}
            >
              <option value="serif">{t('settings.epubFontSerif')}</option>
              <option value="sans">{t('settings.epubFontSans')}</option>
              <option value="mono">{t('settings.epubFontMono')}</option>
            </select>
          </div>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.epubFontSize')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, justifyContent: 'flex-end' }}>
              <input
                type="range"
                min={12}
                max={32}
                step={1}
                value={settings.epubFontSize}
                aria-label={t('settings.epubFontSize')}
                onChange={(e) => updateSettings({ epubFontSize: Number(e.target.value) })}
                style={RANGE_STYLE}
              />
              <span style={RANGE_VALUE_STYLE}>{settings.epubFontSize}px</span>
            </div>
          </div>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.epubLineHeight')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, justifyContent: 'flex-end' }}>
              <input
                type="range"
                min={1.2}
                max={2.4}
                step={0.1}
                value={settings.epubLineHeight}
                aria-label={t('settings.epubLineHeight')}
                onChange={(e) => updateSettings({ epubLineHeight: Number(e.target.value) })}
                style={RANGE_STYLE}
              />
              <span style={RANGE_VALUE_STYLE}>{settings.epubLineHeight}</span>
            </div>
          </div>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.epubTheme')}</span>
            <select
              aria-label={t('settings.epubTheme')}
              value={settings.epubTheme}
              onChange={(e) => updateSettings({ epubTheme: e.target.value as EpubTheme })}
              style={SELECT_STYLE}
            >
              <option value="light">{t('settings.epubThemeLight')}</option>
              <option value="sepia">{t('settings.epubThemeSepia')}</option>
              <option value="dark">{t('settings.epubThemeDark')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* GOALS */}
      <div style={SECTION_STYLE}>
        <h3 style={SECTION_TITLE_STYLE}>{t('settings.goals')}</h3>
        <div style={CARD_STYLE}>
          <div style={ROW_STYLE}>
            <div>
              <span style={LABEL_STYLE}>{t('settings.dailyGoal')}</span>
              <div style={SUB_LABEL_STYLE}>{t('settings.goalDisabledHint')}</div>
            </div>
            <input
              type="number"
              min={0}
              max={1440}
              step={1}
              value={settings.dailyGoalMinutes}
              onChange={(e) => {
                const next = Number(e.target.value);
                updateSettings({
                  dailyGoalMinutes: Math.max(0, Math.min(1440, Number.isFinite(next) ? next : 0)),
                });
              }}
              style={NUMBER_INPUT_STYLE}
              aria-label={t('settings.dailyGoal')}
            />
          </div>
          <div style={ROW_STYLE}>
            <div>
              <span style={LABEL_STYLE}>{t('settings.yearlyGoal')}</span>
              <div style={SUB_LABEL_STYLE}>{t('settings.goalDisabledHint')}</div>
            </div>
            <input
              type="number"
              min={0}
              max={10000}
              step={1}
              value={settings.yearlyGoalHours}
              onChange={(e) => {
                const next = Number(e.target.value);
                updateSettings({
                  yearlyGoalHours: Math.max(0, Math.min(10000, Number.isFinite(next) ? next : 0)),
                });
              }}
              style={NUMBER_INPUT_STYLE}
              aria-label={t('settings.yearlyGoal')}
            />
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
            <span style={LABEL_STYLE}>{t('settings.loadingAnimation')}</span>
            <select
              aria-label={t('settings.loadingAnimation')}
              value={settings.loadingAnimation}
              onChange={(e) => updateSettings({ loadingAnimation: e.target.value as LoadingAnimation })}
              style={SELECT_STYLE}
            >
              <option value="shuffle">{t('settings.loadingAnimationShuffle')}</option>
              <option value="shelf">{t('settings.loadingAnimationShelf')}</option>
              <option value="stack">{t('settings.loadingAnimationStack')}</option>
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

      {/* TEXT SYNC */}
      <div style={SECTION_STYLE}>
        <h3 style={SECTION_TITLE_STYLE}>{t('settings.lyricsSyncer')}</h3>
        <div style={CARD_STYLE}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="lyrics-syncer-url" style={LABEL_STYLE}>
              {t('settings.lyricsSyncerUrl')}
            </label>
            <input
              id="lyrics-syncer-url"
              type="url"
              value={settings.lyricsSyncerUrl || ''}
              onChange={(e) => updateSettings({ lyricsSyncerUrl: e.target.value })}
              placeholder="http://127.0.0.1:8787"
              style={INPUT_STYLE}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="lyrics-syncer-api-key" style={LABEL_STYLE}>
              {t('settings.lyricsSyncerApiKey')}
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="lyrics-syncer-api-key"
                type="password"
                autoComplete="off"
                value={syncerApiKeyInput}
                onChange={(e) => setSyncerApiKeyInput(e.target.value)}
                style={{ ...INPUT_STYLE, flex: 1, minWidth: 0 }}
              />
              <button
                type="button"
                style={BUTTON_STYLE}
                onClick={() => { void handleSaveSyncerApiKey(); }}
              >
                {t('settings.lyricsSyncerSaveKey')}
              </button>
            </div>
            {syncerKeySaved && (
              <span style={SUB_LABEL_STYLE}>{t('settings.lyricsSyncerKeySaved')}</span>
            )}
          </div>
          <div style={ROW_STYLE}>
            <label htmlFor="lyrics-syncer-auto" style={LABEL_STYLE}>
              {t('settings.lyricsSyncerAutoGenerate')}
            </label>
            <input
              id="lyrics-syncer-auto"
              type="checkbox"
              checked={!!settings.lyricsSyncerAutoGenerate}
              onChange={(e) => updateSettings({ lyricsSyncerAutoGenerate: e.target.checked })}
            />
          </div>
          <div style={ROW_STYLE}>
            <button
              type="button"
              style={BUTTON_STYLE}
              onClick={() => { void handleTestSyncer(); }}
              disabled={syncerTesting}
            >
              {t('settings.lyricsSyncerTest')}
            </button>
            {syncerTestResult && (
              <span
                style={{
                  ...VALUE_STYLE,
                  color: syncerTestResult.ok ? theme.colors.accent : theme.colors.danger,
                }}
              >
                {syncerTestResult.ok
                  ? t('settings.lyricsSyncerTestOk')
                  : t('settings.lyricsSyncerTestError')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* UPDATES */}
      <div style={SECTION_STYLE}>
        <h3 style={SECTION_TITLE_STYLE}>{t('settings.updates')}</h3>
        <div style={CARD_STYLE}>
          <div style={ROW_STYLE}>
            <span style={LABEL_STYLE}>{t('settings.currentVersion')}</span>
            <span style={VALUE_STYLE}>{updateState?.currentVersion || '—'}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span
              style={{
                ...VALUE_STYLE,
                textAlign: 'left',
                color:
                  updateStatus === 'error'
                    ? theme.colors.danger
                    : updateStatus === 'downloaded'
                      ? theme.colors.accent
                      : theme.colors.textSecondary,
              }}
            >
              {updateStatusText}
            </span>
            {updateStatus === 'error' && updateState?.error && (
              <span style={{ ...VALUE_STYLE, textAlign: 'left', color: theme.colors.danger }}>
                {updateState.error}
              </span>
            )}
            {updateStatus === 'downloading' && (
              <div
                style={{
                  height: 6,
                  backgroundColor: theme.colors.bgInput,
                  borderRadius: 3,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.max(0, Math.min(100, updateProgress))}%`,
                    height: '100%',
                    backgroundColor: theme.colors.accent,
                    transition: 'width 0.2s',
                  }}
                />
              </div>
            )}
          </div>
          <div style={ROW_STYLE}>
            <span style={{ ...SUB_LABEL_STYLE, marginTop: 0 }}>
              {updateStatus === 'downloaded'
                ? t('settings.updateQuitNote')
                : t('settings.updateHint')}
            </span>
            {updateStatus === 'downloaded' ? (
              <button
                type="button"
                style={BUTTON_STYLE}
                onClick={() => {
                  void handleInstallUpdate();
                }}
              >
                {t('settings.quitToInstall')}
              </button>
            ) : updateStatus === 'available' ? (
              <button
                type="button"
                style={BUTTON_STYLE}
                disabled={!updateApiAvailable || updateBusy}
                onClick={() => {
                  void handleDownloadUpdate();
                }}
              >
                {t('settings.downloadUpdate')}
              </button>
            ) : (
              <button
                type="button"
                style={BUTTON_STYLE}
                disabled={!updateApiAvailable || updateInProgress || updateStatus === 'disabled'}
                onClick={() => {
                  void handleCheckForUpdates();
                }}
              >
                {t('settings.checkForUpdates')}
              </button>
            )}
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

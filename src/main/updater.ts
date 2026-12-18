import * as electron from 'electron';
import type { AppUpdater, ProgressInfo, UpdateInfo } from 'electron-updater';
import type { UpdateState } from '../shared/updater';

const UPDATE_STATE_CHANNEL = 'updater:state';

let updaterPromise: Promise<AppUpdater> | null = null;
let updateState: UpdateState | null = null;

function currentState(): UpdateState {
  if (!updateState) {
    updateState = {
      status: 'idle',
      currentVersion: electron.app?.getVersion?.() ?? '',
      latestVersion: null,
      progress: null,
      error: null,
    };
  }
  return updateState;
}

function publishState(patch: Partial<UpdateState>): void {
  updateState = { ...currentState(), ...patch };

  for (const win of electron.BrowserWindow?.getAllWindows?.() ?? []) {
    if (win.isDestroyed?.()) continue;
    win.webContents.send(UPDATE_STATE_CHANNEL, updateState);
  }
}

function readModuleExport<T>(module: unknown, name: string): T | undefined {
  if (!module || typeof module !== 'object') return undefined;
  try {
    return (module as Record<string, unknown>)[name] as T | undefined;
  } catch {
    return undefined;
  }
}

async function loadAutoUpdater(): Promise<AppUpdater> {
  // electron-updater is CommonJS in packaged builds. Depending on how the main
  // bundle is loaded, dynamic import exposes it either on the `default` export
  // or directly on the module namespace.
  type UpdaterDefault = { autoUpdater?: AppUpdater };
  const updaterModule = await import('electron-updater');
  const defaultExport = readModuleExport<UpdaterDefault>(updaterModule, 'default');
  const autoUpdater =
    defaultExport?.autoUpdater ?? readModuleExport<AppUpdater>(updaterModule, 'autoUpdater');
  if (!autoUpdater) {
    throw new Error('electron-updater did not expose autoUpdater');
  }
  return autoUpdater;
}

async function getAutoUpdater(): Promise<AppUpdater> {
  if (!updaterPromise) {
    updaterPromise = (async () => {
      const autoUpdater = await loadAutoUpdater();
      autoUpdater.autoDownload = false;
      autoUpdater.autoInstallOnAppQuit = true;

      autoUpdater.on('checking-for-update', () => {
        publishState({ status: 'checking', error: null, progress: null });
      });
      autoUpdater.on('update-available', (info: UpdateInfo) => {
        publishState({
          status: 'available',
          latestVersion: info.version,
          progress: null,
          error: null,
        });
      });
      autoUpdater.on('update-not-available', () => {
        publishState({
          status: 'not-available',
          latestVersion: null,
          progress: null,
          error: null,
        });
      });
      autoUpdater.on('download-progress', (progress: ProgressInfo) => {
        publishState({
          status: 'downloading',
          progress: Math.round(progress.percent),
          error: null,
        });
      });
      autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
        publishState({
          status: 'downloaded',
          latestVersion: info.version,
          progress: 100,
          error: null,
        });
      });
      autoUpdater.on('error', (error: Error) => {
        publishState({ status: 'error', error: error.message, progress: null });
      });

      return autoUpdater;
    })();
  }

  return updaterPromise;
}

export function getUpdateState(): UpdateState {
  return { ...currentState() };
}

export async function checkForUpdates(): Promise<void> {
  const app = electron.app;
  if (!app?.isPackaged) {
    publishState({ status: 'disabled', error: null, progress: null });
    return;
  }

  const state = currentState();
  if (state.status === 'checking' || state.status === 'downloading') {
    return;
  }

  try {
    const autoUpdater = await getAutoUpdater();
    await autoUpdater.checkForUpdates();
  } catch (error) {
    publishState({
      status: 'error',
      error: error instanceof Error ? error.message : String(error),
      progress: null,
    });
    console.warn('[updater] Update check failed:', error);
  }
}

export async function downloadUpdate(): Promise<void> {
  const app = electron.app;
  if (!app?.isPackaged) return;

  const state = currentState();
  if (state.status !== 'available') return;

  try {
    const autoUpdater = await getAutoUpdater();
    publishState({ status: 'downloading', progress: 0, error: null });
    await autoUpdater.downloadUpdate();
  } catch (error) {
    publishState({
      status: 'error',
      error: error instanceof Error ? error.message : String(error),
      progress: null,
    });
    console.warn('[updater] Update download failed:', error);
  }
}

export function quitAndInstallUpdate(): void {
  const app = electron.app;
  if (!app?.isPackaged) return;
  if (currentState().status !== 'downloaded') return;

  // electron-updater installs downloaded updates when the app quits. Use the
  // regular quit path so the renderer can flush playback progress first.
  app.quit();
}

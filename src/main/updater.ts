import * as electron from 'electron';

export async function checkForUpdates(): Promise<void> {
  const app = electron.app;
  if (!app?.isPackaged) return;

  try {
    const { autoUpdater } = await import('electron-updater');
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('error', (error) => {
      console.warn('[updater] Update check failed:', error);
    });
    await autoUpdater.checkForUpdatesAndNotify();
  } catch (error) {
    console.warn('[updater] Unable to configure auto-update:', error);
  }
}

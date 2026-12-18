import * as electron from 'electron';
import path from 'path';

export type MediaCommand = 'play-pause' | 'next' | 'previous';

let tray: electron.Tray | null = null;
let desktopQuitting = false;

// Electron mocks in older tests only expose the APIs used by those tests.
// Access optional modules defensively so those tests keep working.
function getElectronValue<T>(name: string): T | undefined {
  try {
    return (electron as unknown as Record<string, unknown>)[name] as T | undefined;
  } catch {
    return undefined;
  }
}

function trayLabels(): Record<'show' | 'playPause' | 'next' | 'previous' | 'quit', string> {
  const app = electron.app;
  const locale = typeof app?.getLocale === 'function' ? app.getLocale() : 'en';
  if (locale.toLowerCase().startsWith('ru')) {
    return {
      show: 'Показать Bookify',
      playPause: 'Воспроизведение / Пауза',
      next: 'Следующая глава',
      previous: 'Предыдущая глава',
      quit: 'Выйти',
    };
  }

  return {
    show: 'Show Bookify',
    playPause: 'Play / Pause',
    next: 'Next chapter',
    previous: 'Previous chapter',
    quit: 'Quit',
  };
}

export function isDesktopQuitting(): boolean {
  return desktopQuitting;
}

export function markDesktopQuitting(): void {
  desktopQuitting = true;
}

export function isTrayAvailable(): boolean {
  return tray !== null;
}

export function sendMediaCommand(
  win: electron.BrowserWindow | null | undefined,
  command: MediaCommand
): void {
  if (!win || (typeof win.isDestroyed === 'function' && win.isDestroyed())) return;
  win.webContents.send('media-key', command);
}

function showWindow(win: electron.BrowserWindow): void {
  if (typeof win.isMinimized === 'function' && win.isMinimized()) {
    win.restore();
  }
  win.show();
  win.focus();
}

function hideWindow(win: electron.BrowserWindow): void {
  win.hide();
}

function toggleWindow(win: electron.BrowserWindow): void {
  if (typeof win.isVisible === 'function' && win.isVisible()) {
    hideWindow(win);
  } else {
    showWindow(win);
  }
}

export function createTray(win: electron.BrowserWindow): boolean {
  if (tray) return true;

  const Tray = getElectronValue<typeof electron.Tray>('Tray');
  const Menu = getElectronValue<typeof electron.Menu>('Menu');
  const nativeImage = getElectronValue<typeof electron.nativeImage>('nativeImage');
  if (
    typeof Tray !== 'function'
    || typeof nativeImage?.createFromPath !== 'function'
    || typeof Menu?.buildFromTemplate !== 'function'
  ) {
    return false;
  }

  try {
    const icon = nativeImage.createFromPath(path.join(__dirname, '../../assets/icon.png'));
    if (typeof icon?.isEmpty === 'function' && icon.isEmpty()) {
      return false;
    }

    const nextTray = new Tray(icon);
    const labels = trayLabels();

    nextTray.setToolTip('Bookify');
    nextTray.setContextMenu(
      Menu.buildFromTemplate([
        {
          label: labels.show,
          click: () => showWindow(win),
        },
        { type: 'separator' },
        { label: labels.playPause, click: () => sendMediaCommand(win, 'play-pause') },
        { label: labels.next, click: () => sendMediaCommand(win, 'next') },
        { label: labels.previous, click: () => sendMediaCommand(win, 'previous') },
        { type: 'separator' },
        {
          label: labels.quit,
          click: () => {
            const app = electron.app;
            if (typeof app?.quit === 'function') {
              app.quit();
            }
          },
        },
      ])
    );

    nextTray.on('click', () => toggleWindow(win));

    win.on('minimize', (event?: electron.Event) => {
      event?.preventDefault?.();
      hideWindow(win);
    });

    tray = nextTray;
    return true;
  } catch (error) {
    console.warn('[desktop] Unable to create tray:', error);
    return false;
  }
}

export function destroyDesktopResources(): void {
  if (tray) {
    try {
      tray.destroy();
    } catch {
      // The tray may already have been destroyed by the operating system.
    }
    tray = null;
  }
}

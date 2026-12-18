import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import path from 'path'
import { registerIpcHandlers } from './ipc-handlers'
import { closeMiniPlayer, setMiniPlayerMainWindow } from './miniPlayer'
import {
  createTray,
  destroyDesktopResources,
  isDesktopQuitting,
  isTrayAvailable,
  markDesktopQuitting,
} from './desktop'
import { checkForUpdates } from './updater'

const FLUSH_TIMEOUT_MS = 3000

if (process.env.BOOKIFY_E2E_USER_DATA) {
  app.setPath('userData', process.env.BOOKIFY_E2E_USER_DATA)
  app.setPath('sessionData', process.env.BOOKIFY_E2E_USER_DATA)
}

// GSMTC on Windows uses the AppUserModelID to identify the media application.
if (process.platform === 'win32' && typeof app.setAppUserModelId === 'function') {
  app.setAppUserModelId('com.bookify.app')
}

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    icon: path.join(__dirname, '../../assets/icon.png'),
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: !process.env.ELECTRON_RENDERER_URL,
    }
  })

  mainWindow = win
  setMiniPlayerMainWindow(win)
  createTray(win)

  let allowClose = false
  let quitPending = false
  let quitTimer: ReturnType<typeof setTimeout> | null = null

  const closeWindow = () => {
    allowClose = true
    if (!win.isDestroyed()) {
      win.close()
    }
  }

  const finishQuit = async (result: { ok: boolean; error?: string }) => {
    if (!quitPending) return

    quitPending = false
    if (quitTimer) {
      clearTimeout(quitTimer)
      quitTimer = null
    }

    if (result.ok) {
      closeWindow()
      return
    }

    try {
      await dialog.showMessageBox(win, {
        type: 'error',
        title: 'Bookify',
        message: 'Не удалось сохранить прогресс прослушивания',
        detail: result.error || 'Сервер не ответил вовремя.',
        buttons: ['OK'],
      })
    } finally {
      closeWindow()
    }
  }

  const onQuitReady = (_event: Electron.IpcMainEvent, result: { ok: boolean; error?: string }) => {
    void finishQuit(result)
  }
  ipcMain.on('app:quit-ready', onQuitReady)

  win.on('close', (event) => {
    if (allowClose) return

    if (isTrayAvailable() && !isDesktopQuitting() && !quitPending) {
      event.preventDefault()
      win.hide()
      return
    }

    event.preventDefault()

    if (quitPending) return

    quitPending = true
    win.webContents.send('app:before-quit')
    quitTimer = setTimeout(() => {
      quitTimer = null
      void finishQuit({ ok: false, error: 'timeout' })
    }, FLUSH_TIMEOUT_MS)
  })

  win.on('closed', () => {
    if (quitTimer) {
      clearTimeout(quitTimer)
      quitTimer = null
    }
    ipcMain.removeListener('app:quit-ready', onQuitReady)
    if (mainWindow === win) {
      mainWindow = null
      closeMiniPlayer()
      setMiniPlayerMainWindow(null)
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

const hasSingleInstanceLock = typeof app.requestSingleInstanceLock === 'function'
  ? app.requestSingleInstanceLock()
  : true

if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) {
      mainWindow.restore()
    }
    mainWindow.show()
    mainWindow.focus()
  })

  app.whenReady().then(() => {
    app.on('before-quit', () => {
      markDesktopQuitting()
      destroyDesktopResources()
    })

    registerIpcHandlers()
    createWindow()
    void checkForUpdates()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
      }
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}

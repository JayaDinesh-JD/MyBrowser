const { app, BrowserWindow, session, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const DownloadManager = require('./downloadManager');
const SettingsManager = require('./settingsManager');
const HistoryManager = require('./historyManager');
const BookmarkManager = require('./bookmarkManager');
const AuthManager = require('./authManager');
const SyncManager = require('./syncManager');

let mainWindow;
let downloadManager;
let settingsManager;
let historyManager;
let bookmarkManager;
let authManager;
let syncManager;
let browserTabsSession;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 760,
    minHeight: 480,
    title: 'MyBrowser',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  settingsManager = new SettingsManager(app.getPath('userData'), app.getPath('downloads'));
  historyManager = new HistoryManager(app.getPath('userData'));
  bookmarkManager = new BookmarkManager(app.getPath('userData'));
  authManager = new AuthManager(app.getPath('userData'));
  syncManager = new SyncManager(bookmarkManager, authManager);
  downloadManager = new DownloadManager(app.getPath('userData'), settingsManager);
  downloadManager.setMainWindow(mainWindow);
  downloadManager.attachSession(session.defaultSession);

  // <webview> tabs use this partitioned session - attach downloads and keep
  // a reference so Settings > Clear browsing data can clear it too.
  browserTabsSession = session.fromPartition('persist:browsertabs');
  downloadManager.attachSession(browserTabsSession);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ---------- IPC: downloads ----------

ipcMain.handle('downloads:getAll', () => downloadManager.getAll());
ipcMain.on('downloads:toggleAutoResume', (e, { id, value }) => downloadManager.toggleAutoResume(id, value));
ipcMain.on('downloads:pause', (e, id) => downloadManager.pause(id));
ipcMain.on('downloads:resume', (e, id) => downloadManager.resume(id));
ipcMain.on('downloads:cancel', (e, id) => downloadManager.cancel(id));
ipcMain.on('downloads:remove', (e, id) => downloadManager.remove(id));
ipcMain.on('downloads:clearCompleted', () => downloadManager.clearCompleted());
ipcMain.on('downloads:openFolder', (e, filePath) => {
  if (filePath) shell.showItemInFolder(filePath);
});

// ---------- IPC: options / settings ----------

ipcMain.handle('settings:get', () => settingsManager.get());
ipcMain.handle('settings:set', (e, partial) => settingsManager.set(partial));
ipcMain.handle('settings:chooseFolder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  const dir = result.filePaths[0];
  settingsManager.set({ defaultDownloadDir: dir });
  return dir;
});
ipcMain.handle('settings:chooseWallpaper', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }]
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  const filePath = result.filePaths[0];
  settingsManager.set({ wallpaperPath: filePath });
  return filePath;
});
ipcMain.handle('settings:clearWallpaper', () => {
  settingsManager.set({ wallpaperPath: null });
  return true;
});

// ---------- IPC: history ----------

ipcMain.on('history:add', (e, entry) => historyManager.add(entry));
ipcMain.handle('history:getAll', () => historyManager.getAll());
ipcMain.on('history:clear', () => historyManager.clear());

ipcMain.handle('browsing:clearData', async (e, opts) => {
  try {
    const storages = [];
    if (opts.cookies) storages.push('cookies');
    if (opts.siteData) {
      storages.push('localstorage', 'indexdb', 'websql', 'serviceworkers', 'cachestorage', 'shadercache', 'filesystem', 'appcache');
    }
    if (storages.length > 0) {
      await browserTabsSession.clearStorageData({ storages });
    }
    if (opts.cache) {
      await browserTabsSession.clearCache();
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ---------- IPC: bookmarks ----------

ipcMain.handle('bookmarks:getAll', () => bookmarkManager.getAll());
ipcMain.handle('bookmarks:addFolder', (e, name) => bookmarkManager.addFolder(name));
ipcMain.on('bookmarks:removeFolder', (e, id) => bookmarkManager.removeFolder(id));
ipcMain.handle('bookmarks:add', (e, data) => bookmarkManager.add(data));
ipcMain.on('bookmarks:remove', (e, id) => bookmarkManager.remove(id));

// ---------- IPC: auth + sync ----------

ipcMain.handle('auth:getSession', () => authManager.getSession());
ipcMain.handle('auth:signIn', async () => {
  try {
    const authSession = await authManager.signInWithGoogle();
    return { ok: true, session: authSession };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});
ipcMain.handle('auth:signOut', () => {
  authManager.signOut();
  return true;
});
ipcMain.handle('sync:now', async () => {
  try {
    const merged = await syncManager.syncNow();
    return { ok: true, data: merged };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ---------- IPC: window/nav helpers ----------

ipcMain.handle('app:getVersion', () => app.getVersion());

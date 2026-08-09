const { app, BrowserWindow, session, ipcMain, shell, dialog, Menu } = require('electron');
const path = require('path');
const crypto = require('crypto');
const DownloadManager = require('./downloadManager');
const SettingsManager = require('./settingsManager');
const HistoryManager = require('./historyManager');
const BookmarkManager = require('./bookmarkManager');
const AuthManager = require('./authManager');
const SyncManager = require('./syncManager');
const PermissionManager = require('./permissionManager');

let mainWindow;
let downloadManager;
let settingsManager;
let historyManager;
let bookmarkManager;
let authManager;
let syncManager;
let browserTabsSession;
let permissionManager;
const pendingPermissionRequests = new Map(); // requestId -> Electron's callback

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
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.webContents.on("did-attach-webview", (event, webContents) => {
    console.log("WEBVIEW ATTACHED");

    webContents.on("context-menu", (event, params) => {
        console.log("CONTEXT MENU EVENT", params);

        const menu = Menu.buildFromTemplate([

            {
                label: "Back",
                enabled: webContents.canGoBack(),
                click: () => webContents.goBack()
            },

            {
                label: "Forward",
                enabled: webContents.canGoForward(),
                click: () => webContents.goForward()
            },

            {
                label: "Reload",
                click: () => webContents.reload()
            },

            { type: "separator" },

            {
                label: "Copy",
                role: "copy",
                enabled: params.editFlags.canCopy
            },

            {
                label: "Cut",
                role: "cut",
                enabled: params.editFlags.canCut
            },

            {
                label: "Paste",
                role: "paste",
                enabled: params.editFlags.canPaste
            },

            { type: "separator" },

            ...(params.linkURL
                ? [{
                    label: "Open Link in New Tab",
                    click: () => {
                        mainWindow.webContents.send("context-open-link", params.linkURL);
                    }
                }]
                : []),

            ...(params.linkURL
                ? [{
                    label: "Copy Link Address",
                    click: () => {
                        require("electron").clipboard.writeText(params.linkURL);
                    }
                }]
                : []),

            { type: "separator" },

            {
                label: "Inspect",
                click: () => webContents.inspectElement(params.x, params.y)
            }

        ]);

        menu.popup({ window: mainWindow });

    });

});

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

  permissionManager = new PermissionManager(app.getPath('userData'));

  // Permissions that are actually privacy-sensitive get a prompt (and the
  // choice is remembered per-site, like a real browser). Everything else is
  // auto-allowed since it's not a meaningful privacy concern (fullscreen
  // video, pointer lock for games/maps dragging, etc).
  const PROMPT_PERMISSIONS = ['media', 'geolocation', 'notifications'];

  browserTabsSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    if (!PROMPT_PERMISSIONS.includes(permission)) {
      callback(true);
      return;
    }

    let origin;
    try { origin = new URL(details.requestingUrl).origin; } catch (err) { callback(false); return; }

    const remembered = permissionManager.get(origin, permission);
    if (typeof remembered === 'boolean') {
      callback(remembered);
      return;
    }

    const requestId = crypto.randomUUID();
    pendingPermissionRequests.set(requestId, callback);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('permission:prompt', { requestId, origin, permission });
    } else {
      callback(false);
    }
  });

  // Keeps navigator.permissions.query() answers consistent with the above.
  browserTabsSession.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
    if (!PROMPT_PERMISSIONS.includes(permission)) return true;
    const remembered = permissionManager.get(requestingOrigin, permission);
    return remembered === true;
  });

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

// ---------- IPC: permissions ----------

ipcMain.on('permission:respond', (e, { requestId, origin, permission, allow, remember }) => {
  const callback = pendingPermissionRequests.get(requestId);
  pendingPermissionRequests.delete(requestId);
  if (remember) permissionManager.set(origin, permission, allow);
  if (callback) callback(allow);
});
ipcMain.handle('permission:resetAll', () => {
  permissionManager.resetAll();
  return true;
});

// ---------- IPC: window/nav helpers ----------

ipcMain.handle('app:getVersion', () => app.getVersion());
ipcMain.on('app:quit', () => app.quit());


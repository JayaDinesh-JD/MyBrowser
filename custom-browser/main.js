const { app, BrowserWindow, session, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const DownloadManager = require('./downloadManager');
const SettingsManager = require('./settingsManager');

let mainWindow;
let downloadManager;
let settingsManager;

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
  downloadManager = new DownloadManager(app.getPath('userData'), settingsManager);
  downloadManager.setMainWindow(mainWindow);
  downloadManager.attachSession(session.defaultSession);

  // If any <webview> tabs use a partitioned session, attach those too.
  session.fromPartition('persist:browsertabs').then((s) => {
    downloadManager.attachSession(s);
  }).catch(() => {});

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

// ---------- IPC: window/nav helpers ----------

ipcMain.handle('app:getVersion', () => app.getVersion());

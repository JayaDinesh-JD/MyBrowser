const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('downloadsAPI', {
  getAll: () => ipcRenderer.invoke('downloads:getAll'),
  onUpdate: (callback) => {
    const listener = (event, data) => callback(data);
    ipcRenderer.on('downloads-updated', listener);
    return () => ipcRenderer.removeListener('downloads-updated', listener);
  },
  toggleAutoResume: (id, value) => ipcRenderer.send('downloads:toggleAutoResume', { id, value }),
  pause: (id) => ipcRenderer.send('downloads:pause', id),
  resume: (id) => ipcRenderer.send('downloads:resume', id),
  cancel: (id) => ipcRenderer.send('downloads:cancel', id),
  remove: (id) => ipcRenderer.send('downloads:remove', id),
  clearCompleted: () => ipcRenderer.send('downloads:clearCompleted'),
  openFolder: (filePath) => ipcRenderer.send('downloads:openFolder', filePath)
});

contextBridge.exposeInMainWorld('settingsAPI', {
  get: () => ipcRenderer.invoke('settings:get'),
  set: (partial) => ipcRenderer.invoke('settings:set', partial),
  chooseFolder: () => ipcRenderer.invoke('settings:chooseFolder'),
  chooseWallpaper: () => ipcRenderer.invoke('settings:chooseWallpaper'),
  clearWallpaper: () => ipcRenderer.invoke('settings:clearWallpaper')
});

contextBridge.exposeInMainWorld('historyAPI', {
  add: (entry) => ipcRenderer.send('history:add', entry),
  getAll: () => ipcRenderer.invoke('history:getAll'),
  clear: () => ipcRenderer.send('history:clear')
});

contextBridge.exposeInMainWorld('browsingAPI', {
  clearData: (opts) => ipcRenderer.invoke('browsing:clearData', opts)
});

contextBridge.exposeInMainWorld('bookmarksAPI', {
  getAll: () => ipcRenderer.invoke('bookmarks:getAll'),
  addFolder: (name) => ipcRenderer.invoke('bookmarks:addFolder', name),
  removeFolder: (id) => ipcRenderer.send('bookmarks:removeFolder', id),
  add: (data) => ipcRenderer.invoke('bookmarks:add', data),
  remove: (id) => ipcRenderer.send('bookmarks:remove', id)
});

contextBridge.exposeInMainWorld('authAPI', {
  getSession: () => ipcRenderer.invoke('auth:getSession'),
  signIn: () => ipcRenderer.invoke('auth:signIn'),
  signOut: () => ipcRenderer.invoke('auth:signOut')
});

contextBridge.exposeInMainWorld('syncAPI', {
  now: () => ipcRenderer.invoke('sync:now')
});

contextBridge.exposeInMainWorld('permissionAPI', {
  onPrompt: (callback) => {
    const listener = (event, data) => callback(data);
    ipcRenderer.on('permission:prompt', listener);
    return () => ipcRenderer.removeListener('permission:prompt', listener);
  },
  respond: (data) => ipcRenderer.send('permission:respond', data),
  resetAll: () => ipcRenderer.invoke('permission:resetAll')
});

contextBridge.exposeInMainWorld('appAPI', {
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
  quit: () => ipcRenderer.send('app:quit')
});

contextBridge.exposeInMainWorld('contextMenuAPI', {
    show: (params) => ipcRenderer.send('show-context-menu', params),

    onBack: (callback) => {
        ipcRenderer.on('context-back', callback);
    },

    onForward: (callback) => {
        ipcRenderer.on('context-forward', callback);
    },

    onReload: (callback) => {
        ipcRenderer.on('context-reload', callback);
    },

    onOpenLink: (callback) => {
        ipcRenderer.on('context-open-link', (event, url) => callback(url));
    },

    onCopyLink: (callback) => {
        ipcRenderer.on('context-copy-link', (event, url) => callback(url));
    }
});
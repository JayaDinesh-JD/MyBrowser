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
  chooseFolder: () => ipcRenderer.invoke('settings:chooseFolder')
});

contextBridge.exposeInMainWorld('appAPI', {
  getVersion: () => ipcRenderer.invoke('app:getVersion')
});

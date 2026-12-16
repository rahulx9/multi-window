const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('multiWindowAPI', {
  platform: process.platform,
  toggleFullscreen: () => ipcRenderer.invoke('toggle-fullscreen'),
  getFullscreen: () => ipcRenderer.invoke('get-fullscreen'),
  onFullscreenChanged: (cb) => {
    const listener = (_event, isFullscreen) => cb(isFullscreen);
    ipcRenderer.on('fullscreen-changed', listener);
    return () => ipcRenderer.removeListener('fullscreen-changed', listener);
  },
  onOpenUrlInNewPane: (cb) => {
    const listener = (_event, url) => cb(url);
    ipcRenderer.on('open-url-in-new-pane', listener);
    return () => ipcRenderer.removeListener('open-url-in-new-pane', listener);
  },
  onAppShortcut: (cb) => {
    const listener = (_event, action) => cb(action);
    ipcRenderer.on('app-shortcut', listener);
    return () => ipcRenderer.removeListener('app-shortcut', listener);
  },
});

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('harnessAPI', {
  saveProject: (payload) => ipcRenderer.invoke('project:save', payload),
  saveProjectAs: (payload) => ipcRenderer.invoke('project:save-as', payload),
  openProject: () => ipcRenderer.invoke('project:open'),
  exportPdf: (payload) => ipcRenderer.invoke('pdf:export', payload),
  getVersion: () => ipcRenderer.invoke('app:get-version'),
  setDirty: (value) => ipcRenderer.send('app:set-dirty', value),

  /* Uygulama menüsünden gelen komutlar */
  onMenuCommand: (fn) => ipcRenderer.on('menu:command', (evt, cmd) => fn(cmd)),
  onMenuTab: (fn) => ipcRenderer.on('menu:tab', (evt, tab) => fn(tab))
});

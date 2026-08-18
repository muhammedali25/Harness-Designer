const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('harnessAPI', {
  saveProject: (payload) => ipcRenderer.invoke('project:save', payload),
  saveProjectAs: (payload) => ipcRenderer.invoke('project:save-as', payload),
  openProject: () => ipcRenderer.invoke('project:open'),
  exportPdf: (payload) => ipcRenderer.invoke('pdf:export', payload),
  setDirty: (value) => ipcRenderer.send('app:set-dirty', value)
});

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('harnessAPI', {
  saveProject: (payload) => ipcRenderer.invoke('project:save', payload),
  saveProjectAs: (payload) => ipcRenderer.invoke('project:save-as', payload),
  openProject: () => ipcRenderer.invoke('project:open'),
  /* Son açılanlar listesinden doğrudan yol ile açar (dosya seçme kipi yok).
     Dosya yoksa { missing: true } döner — çökmez; gerekçe main.js'te. */
  openProjectPath: (filePath) => ipcRenderer.invoke('project:open-path', { filePath }),
  exportPdf: (payload) => ipcRenderer.invoke('pdf:export', payload),
  getVersion: () => ipcRenderer.invoke('app:get-version'),
  setDirty: (value) => ipcRenderer.send('app:set-dirty', value),

  /* Otomatik kayıt / kurtarma. Kullanıcının proje dosyasına DEĞİL, userData
     altındaki kurtarma konumuna yazılır (gerekçe: core/autosave.js başlığı).
     Üçü de hata durumunda istisna yerine sonuç nesnesi döndürür. */
  autosaveWrite: (json) => ipcRenderer.invoke('autosave:write', { json }),
  autosaveRead: () => ipcRenderer.invoke('autosave:read'),
  autosaveClear: () => ipcRenderer.invoke('autosave:clear'),

  /* Uygulama menüsünden gelen komutlar */
  onMenuCommand: (fn) => ipcRenderer.on('menu:command', (evt, cmd) => fn(cmd)),
  onMenuTab: (fn) => ipcRenderer.on('menu:tab', (evt, tab) => fn(tab))
});

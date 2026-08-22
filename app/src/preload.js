const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('harnessAPI', {
  saveProject: (payload) => ipcRenderer.invoke('project:save', payload),
  saveProjectAs: (payload) => ipcRenderer.invoke('project:save-as', payload),
  openProject: () => ipcRenderer.invoke('project:open'),
  /* Son açılanlar listesinden doğrudan yol ile açar (dosya seçme kipi yok).
     Dosya yoksa { missing: true } döner — çökmez; gerekçe main.js'te. */
  openProjectPath: (filePath) => ipcRenderer.invoke('project:open-path', { filePath }),
  exportPdf: (payload) => ipcRenderer.invoke('pdf:export', payload),
  setDirty: (value) => ipcRenderer.send('app:set-dirty', value),

  /* Otomatik kayıt / kurtarma. Kullanıcının proje dosyasına DEĞİL, userData
     altındaki kurtarma konumuna yazılır (gerekçe: core/autosave.js başlığı).
     Üçü de hata durumunda istisna yerine sonuç nesnesi döndürür. */
  autosaveWrite: (json) => ipcRenderer.invoke('autosave:write', { json }),
  autosaveRead: () => ipcRenderer.invoke('autosave:read'),
  autosaveClear: () => ipcRenderer.invoke('autosave:clear')

  /* KALDIRILDI: onMenuCommand / onMenuTab.
   *
   * Bu iki köprü, işletim sistemi menüsündeki komutları renderer'a taşıyordu.
   * O menü artık komut taşımıyor (gerekçe: main.js menü başlığı), yani
   * 'menu:command' ve 'menu:tab' kanallarına GÖNDEREN kalmadı. Bırakılsalardı
   * hiçbir zaman çağrılmayacak iki dinleyici olarak dururlardı; bir sonraki
   * okuyan "demek ki menüden komut geliyor" diye yanlış bir harita çıkarırdı.
   *
   * Neden "ileride tepsi menüsü lazım olur" diye tutulmadı: köprünün tamamı
   * altı satır ve geri getirilmesi ancak GÖNDEREN tarafla birlikte anlamlı.
   * Ayrıca bu preload yüzeyinin küçük kalması, web dağıtımının en ucuz
   * yanı — WEB-DAGITIM.md tam olarak "Electron'a bağlı yüzey altı metot"
   * diye sayıyor; ölü metotlar o sayımı da yalancı çıkarır.
   *
   * AYRICA KALDIRILDI: getVersion.
   * Köprünün ölü kalmadığını sınayan test (tests/menubridge-test.js —
   * "preload'da açılan HER metot renderer'da gerçekten çağrılıyor") bunu da
   * yakaladı: hiçbir renderer modülü çağırmıyordu, bu değişiklikten ÖNCE de
   * çağırmıyordu. Sürüm numarasının kanonik yeri core/version.js
   * (HVersion.APP_VERSION); pencere başlığı, marka rozeti ve "Hakkında"
   * penceresi oradan besleniyor ve tarayıcı kipinde de çalışıyor. İkinci bir
   * sürüm kaynağı, ikisi ayrıldığı gün hangisinin doğru olduğunu bilinmez
   * yapardı. Ana süreçte gerekirse app.getVersion() zaten doğrudan var. */
});

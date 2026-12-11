const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow;
let isDirty = false;
let forceClose = false;

/* ================= İŞLETİM SİSTEMİ MENÜSÜ =================
 *
 * BURADA ARTIK HİÇBİR UYGULAMA KOMUTU YOK. NEDEN:
 *
 *   Aynı komutlar iki ayrı menüde duruyordu — buradaki Electron menüsü ve
 *   uygulama içi menü çubuğu (index.html #menubar, app.js bindMenubar()).
 *   İki yüzeyi elde eşit tutmak, birine eklenip ötekine eklenmeyen her komutu
 *   sessiz bir tutarsızlığa çeviriyordu.
 *
 *   İkisinden yalnızca BİRİ geleceğe taşınabilir: uygulama iç ağda TARAYICI
 *   üzerinden de sunulacak (bkz. depo kökündeki WEB-DAGITIM.md; Nextcloud üst
 *   çubuğundaki düğme uygulamayı bir sekmede açacak). Tarayıcıda Electron'un
 *   işletim sistemi menüsü YOKTUR; buradaki komutlara hiçbir şekilde
 *   ulaşılamaz. Menü çubuğu ise her iki ortamda da çalışır — zaten tam bu
 *   boşluğu kapatmak için eklenmişti (gerekçe: index.html #menubar yorumu).
 *   Bu yüzden komut taşıyan kanonik yüzey menü çubuğudur, bu menü değildir.
 *
 * MENÜ NEDEN TAMAMEN SİLİNMEDİ (Menu.setApplicationMenu(null) DEĞİL)
 *
 *   ÖNCE ÖLÇÜLDÜ. Korkulan şey şuydu: Kes / Kopyala / Yapıştır kısayolları
 *   menünün `role` tanımlarından gelir; menü null yapılırsa metin
 *   kutularında Ctrl+C/V/X ölür ve antet alanları, pin adları, yerinde
 *   düzenleme kutuları kullanılamaz hale gelir. Bu, Electron'da menüsü
 *   kaldırılmış uygulamaların bilinen tuzağıdır.
 *   Ölçüm (Windows 11 + Electron 31, gerçek pencerede, tuşlar
 *   webContents.sendInputEvent ile gönderilip metin kutusundaki copy/cut/
 *   paste olayları sayılarak): menü TAMAMEN kaldırıldığında da üçü de
 *   çalışıyor — Chromium'un kendi düzenleyici tuş eşlemeleri devrede.
 *   Yani bu platformda menüyü silmek panoyu kırmıyor.
 *
 *   Menü yine de silinmedi, ama artık gerekçe pano değil:
 *     - Tam Ekran (F11), Geliştirici Araçları (F12) ve Çıkış (Ctrl+Q)
 *       yalnızca menüden gelir. Menü null yapılsaydı bu üçü uygulamada
 *       hiçbir yoldan erişilemez olurdu; menü çubuğuna konmaları da anlamsız,
 *       çünkü tarayıcı sürümünde karşılıklarını tarayıcının kendisi sağlar.
 *     - Pano rolleri, ölçülen davranışın Chromium sürümleri ve platformlar
 *       arasında değişmeyeceği varsayımını gereksiz kılıyor (macOS'ta bu
 *       kısayollar gerçekten menüye bağlıdır). Roller dururken davranış
 *       bugünküyle BİREBİR aynı kalıyor: aynı hızlandırıcılar, aynı roller.
 *     - Bedeli sıfır: görünmez menü ekranda yer kaplamıyor.
 *
 *   Reddedilen alternatifler:
 *     - Menu.setApplicationMenu(null) — F11/F12/Ctrl+Q'yu da götürüyor,
 *       karşılığında hiçbir şey kazandırmıyor.
 *     - autoHideMenuBar: true — menü Alt'a basınca geri gelir; kaldırdığımız
 *       menünün yarısı geri gelmiş olurdu. Onun yerine autoHideMenuBar false
 *       bırakılıp setMenuBarVisibility(false) çağrılıyor (aşağıda).
 *     - Pano kısayollarını renderer'da keydown ile taklit etmek — en kırılgan
 *       yol. Yapıştırma için document.execCommand('paste') güvenlik nedeniyle
 *       çalışmaz, navigator.clipboard eşzamansızdır ve imleç konumu ile seçim
 *       aralığını elde yönetmek gerekir. Çalışan bir işletim sistemi yolu
 *       varken yeniden yazılmaz.
 *
 * NEDEN ROLLERE ACCELERATOR VAR AMA RENDERER KOMUTLARINA YOK
 *   Menü hızlandırıcısı odağa bakmaz; metin kutusuna yazarken de tetiklenir.
 *   Roller için bu zaten doğrudur (Ctrl+C metin kutusunun kendi işidir).
 *   Uygulama komutları için değildir. Bu yüzden Ctrl+S, Ctrl+Z, Ctrl+A,
 *   Ctrl+1…6 gibi kısayolların tamamı artık tek bir yerde — app.js
 *   initShortcuts() — odak denetimiyle birlikte ele alınıyor. Aynı kısayolu
 *   hem burada hem orada tanımlamak komutu iki kez çalıştırırdı (ör. iki
 *   kaydetme penceresi); eskiden bu yüzden renderer tarafı Electron'da
 *   kapatılmak zorundaydı.
 *
 *   "Hakkında" penceresi de renderer'a taşındı (app.js showAbout): sürüm
 *   numarasını core/version.js'ten okuyan, tarayıcıda da açılan tek bir
 *   pencere kaldı — burada dialog ile ikinci bir kopyasını tutmak, sürüm
 *   metninin iki yerde yaşaması demekti.
 */
function buildSystemMenu() {
  const template = [
    {
      label: 'Düzen',
      submenu: [
        { label: 'Kes', accelerator: 'CmdOrCtrl+X', role: 'cut' },
        { label: 'Kopyala', accelerator: 'CmdOrCtrl+C', role: 'copy' },
        { label: 'Yapıştır', accelerator: 'CmdOrCtrl+V', role: 'paste' },
        /* selectAll rolü BİLEREK YOK: rol, odak kanvastayken sayfadaki tüm
           METNİ seçer — kullanıcının beklediği "tüm öğeleri seç" değil.
           Ctrl+A'nın iki dalı da renderer'da: metin kutusundayken app.js
           initShortcuts(), kanvastayken ui/diagram.js (orada "yalnızca blok
           şema görünürken" koşulu zaten var). */
        { type: 'separator' },
        /* Bu üçü menü çubuğunda YOK ve olamaz da: pencere/işletim sistemi
           işleridir, tarayıcı sürümünde karşılıklarını tarayıcının kendisi
           sağlar. Menüden düşerlerse Electron'da hiçbir yoldan erişilemez
           hale gelirlerdi. */
        { label: 'Tam Ekran', accelerator: 'F11', role: 'togglefullscreen' },
        { label: 'Geliştirici Araçları', accelerator: 'F12', role: 'toggleDevTools' },
        { type: 'separator' },
        /* Çıkış: kaydedilmemiş değişiklik uyarısını atlamaz — app.quit()
           pencerenin 'close' olayını tetikler, aşağıdaki muhafız orada. */
        { label: 'Çıkış', accelerator: 'CmdOrCtrl+Q', role: 'quit' }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1680,
    height: 1000,
    minWidth: 1180,
    minHeight: 720,
    backgroundColor: '#eef1f5',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    /* AÇIKÇA false: true olsaydı menü Alt'a basınca geri gelirdi. Menü
       çubuğunun görünmemesi bir tasarım kararı (yukarıdaki menü başlığı),
       kullanıcının yanlışlıkla geri getirebileceği bir durum değil. */
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  buildSystemMenu();
  /* Menü CANLI ama GÖRÜNMEZ: hızlandırıcıları (pano rolleri, F11, F12)
     kaydedilmiş durumda kalır, ekranda satır kaplamaz. Pencere yüklenmeden
     çağrılır ki açılışta menü çubuğu bir an görünüp kaybolmasın. */
  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('close', (e) => {
    /* TEMİZ KAPANIŞTA KURTARMA DOSYASI SİLİNİR.
     * Kalırsa uygulama her açılışta "kurtarılacak iş var" der; birkaç yanlış
     * alarmdan sonra kullanıcı uyarıyı okumadan kapatmayı öğrenir ve gerçek
     * bir çökmede de kapatır. Uyarının değeri, YALNIZCA gerçekten gerektiğinde
     * çıkmasından gelir.
     * Bu iki dal birlikte tüm temiz çıkışları kapsar: değişiklik yokken
     * doğrudan, "Kaydetmeden Çık" seçildiğinde ise forceClose ile ikinci kez
     * girilen bu daldan. Uygulama çökerse buraya hiç girilmez — dosya kalır,
     * kurtarma da zaten o durum için vardır. */
    if (forceClose || !isDirty) return; // Kurtarma yalnız başarılı kayıt veya açık silme isteğiyle temizlenir.
    e.preventDefault();
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'warning',
      buttons: ['Kaydetmeden Çık', 'İptal'],
      defaultId: 1,
      cancelId: 1,
      title: 'Kaydedilmemiş Değişiklikler',
      message: 'Kaydedilmemiş değişiklikleriniz var. Yine de çıkmak istiyor musunuz?'
    });
    if (choice === 0) {
      forceClose = true;
      mainWindow.close();
    }
  });

  /* Dış bağlantılar varsayılan tarayıcıda açılsın */
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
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

ipcMain.on('app:set-dirty', (evt, value) => {
  isDirty = !!value;
});

/* KALDIRILDI: ipcMain.handle('app:get-version').
 * Renderer sürümü core/version.js'ten okuyor ve bu ucu hiç çağırmıyordu —
 * gerekçenin tamamı preload.js'te. Ana süreç kendi içinde app.getVersion()
 * kullanmaya devam edebilir; kaldırılan yalnızca köprü. */

// ---- Otomatik kayıt / kurtarma dosyası ----
//
// NEREYE YAZILIR VE NEDEN
//   app.getPath('userData') altındaki "recovery" klasörüne. Kullanıcının proje
//   klasörüne DEĞİL: orası konfigürasyon kontrolü altındaki bir teslim dizini
//   olabilir, salt okunur bir ağ payı olabilir, ya da yanına bırakılan yardımcı
//   dosya yanlışlıkla teslim paketine girebilir. userData işletim sisteminin
//   uygulamaya ayırdığı, yazma izni garantili, kullanıcıya özel yerdir.
//
// NEDEN KULLANICININ DOSYASININ ÜZERİNE YAZILMAZ
//   Gerekçe core/autosave.js başlığında: kaydetme kararı kullanıcınındır.
//   Burada yalnızca o kararın dosya sistemi tarafı uygulanır.
//
// NEDEN ÖNCE GEÇİCİ DOSYAYA YAZILIP SONRA TAŞINIR
//   Doğrudan üzerine yazarken elektrik kesilirse geriye YARIM bir kurtarma
//   dosyası kalır — yani tam da koruma gereken anda koruma yok olur. Geçici
//   dosya + rename ile eski kayıt, yenisi tamamlanana kadar yerinde durur.

function recoveryDir() { return path.join(app.getPath('userData'), 'recovery'); }
function recoveryFile() { return path.join(recoveryDir(), 'autosave.json'); }

function clearRecoverySync() {
  try { fs.unlinkSync(recoveryFile()); } catch (e) { /* yoksa zaten temiz */ }
}

ipcMain.handle('autosave:write', (evt, { json }) => {
  /* HİÇBİR KOŞULDA İSTİSNA FIRLATMAZ: disk dolu, klasör kilitli ya da antivirüs
     dosyayı tutuyor olabilir. Otomatik kayıt bir arka plan güvencesidir;
     başarısızlığı kullanıcının işini durdurmamalı. Sonuç renderer'a bildirilir,
     orada yalnızca durum çubuğundaki gösterge değişir. */
  try {
    const dir = recoveryDir();
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const target = recoveryFile();
    const tmp = target + '.tmp';
    fs.writeFileSync(tmp, json, 'utf-8');
    fs.renameSync(tmp, target);
    return { ok: true, filePath: target, at: Date.now() };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
});

ipcMain.handle('autosave:read', () => {
  try {
    const target = recoveryFile();
    if (!fs.existsSync(target)) return { exists: false };
    return { exists: true, json: fs.readFileSync(target, 'utf-8') };
  } catch (err) {
    /* Okunamayan kurtarma dosyası, olmayan kurtarma dosyası gibi ele alınır —
       açılış yolunda hata kipi göstermek uygulamayı açılmaz gibi hissettirir. */
    return { exists: false, error: String(err && err.message ? err.message : err) };
  }
});

ipcMain.handle('autosave:clear', () => {
  clearRecoverySync();
  return { ok: true };
});

// ---- Proje kaydet / aç ----

const PROJECT_FILTERS = [
  { name: 'WIREx Projesi (.mah)', extensions: ['mah'] },
  { name: 'Eski Harness Projesi (.json)', extensions: ['json'] },
  { name: 'Tüm Dosyalar', extensions: ['*'] }
];

function writeProjectFile(targetPath, json) {
  if (typeof json !== 'string' || Buffer.byteLength(json, 'utf8') > 64 * 1024 * 1024)
    throw new Error('Proje dosyası en fazla 64 MB olabilir.');
  const tempPath = targetPath + '.writing-' + process.pid + '-' + Date.now();
  let fd;
  let created = false;
  try {
    fd = fs.openSync(tempPath, 'wx');
    created = true;
    fs.writeFileSync(fd, json, 'utf-8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(tempPath, targetPath);
    created = false;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    if (created) { try { fs.unlinkSync(tempPath); } catch (error) { console.warn(error.message); } }
  }
  return new Date(fs.statSync(targetPath).mtimeMs).toISOString();
}

function readProjectFile(filePath) {
  const stat = fs.statSync(filePath);
  if (!stat.isFile() || stat.size > 64 * 1024 * 1024)
    throw new Error('Proje dosyası en fazla 64 MB olabilir.');
  return { filePath, json: fs.readFileSync(filePath, 'utf-8'), savedAt: stat.mtime.toISOString() };
}

ipcMain.handle('project:save', async (evt, { json, suggestedName, existingPath }) => {
  let targetPath = existingPath;
  if (!targetPath) {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Harness Projesini Kaydet',
      defaultPath: path.join(app.getPath('desktop'), suggestedName || 'harness-projesi.mah'),
      filters: PROJECT_FILTERS.slice(0,1)
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    targetPath = /\.mah$/i.test(res.filePath) ? res.filePath : res.filePath + '.mah';
  }
  return { canceled: false, filePath: targetPath, savedAt: writeProjectFile(targetPath, json) };
});

ipcMain.handle('project:save-as', async (evt, { json, suggestedName }) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Farklı Kaydet',
    defaultPath: path.join(app.getPath('desktop'), suggestedName || 'harness-projesi.mah'),
    filters: PROJECT_FILTERS.slice(0,1)
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  const targetPath=/\.mah$/i.test(res.filePath)?res.filePath:res.filePath+'.mah';
  return { canceled: false, filePath: targetPath, savedAt: writeProjectFile(targetPath, json) };
});

ipcMain.handle('project:open', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Harness Projesi Aç',
    properties: ['openFile'],
    filters: PROJECT_FILTERS
  });
  if (res.canceled || !res.filePaths.length) return { canceled: true };
  return { canceled: false, ...readProjectFile(res.filePaths[0]) };
});

/* Son açılanlar listesinden gelen dosyayı açar — dosya seçme kipi AÇILMAZ.
 *
 * SİLİNMİŞ / TAŞINMIŞ DOSYA: bu kesinlikle olacak bir durumdur, o yüzden hata
 * değil BEKLENEN bir sonuç olarak modellenir. { missing: true } döner; renderer
 * girdiyi listeden düşürür ve kullanıcıya söyler. İstisna fırlatılsaydı,
 * arşivlenmiş bir projeye tıklamak uygulamayı yakalanmamış hatayla bırakırdı. */
ipcMain.handle('project:open-path', (evt, { filePath }) => {
  try {
    if (!filePath || !fs.existsSync(filePath)) return { missing: true };
    return { missing: false, ...readProjectFile(filePath) };
  } catch (err) {
    return { missing: true, error: String(err && err.message ? err.message : err) };
  }
});

// ---- PDF dışa aktarma ----

ipcMain.handle('pdf:export', async (evt, { html, suggestedName }) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'PDF Olarak Dışa Aktar',
    defaultPath: suggestedName || 'harness-raporu.pdf',
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (res.canceled || !res.filePath) return { canceled: true };

  const tmpFile = path.join(os.tmpdir(), 'harness-print-' + Date.now() + '.html');
  fs.writeFileSync(tmpFile, html, 'utf-8');

  const printWin = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });

  try {
    await printWin.loadFile(tmpFile);
    await new Promise((r) => setTimeout(r, 300));
    const pdfBuffer = await printWin.webContents.printToPDF({
      landscape: true,
      pageSize: 'A4',
      printBackground: true,
      margins: { marginType: 'none' }
    });
    fs.writeFileSync(res.filePath, pdfBuffer);
    return { canceled: false, filePath: res.filePath };
  } catch (err) {
    return { canceled: false, error: String(err && err.message ? err.message : err) };
  } finally {
    printWin.destroy();
    fs.unlink(tmpFile, () => {});
  }
});

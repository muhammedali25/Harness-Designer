const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow;
let isDirty = false;
let forceClose = false;

/* Menü, klavye kısayollarını (accelerator) kaydeder; komutlar renderer'a
 * iletilir ve orada app.js içindeki işleyicilere bağlanır. */
function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}

function buildMenu() {
  const template = [
    {
      label: 'Dosya',
      submenu: [
        { label: 'Yeni Proje', accelerator: 'CmdOrCtrl+N', click: () => send('menu:command', 'new') },
        { label: 'Aç...', accelerator: 'CmdOrCtrl+O', click: () => send('menu:command', 'open') },
        { type: 'separator' },
        { label: 'Kaydet', accelerator: 'CmdOrCtrl+S', click: () => send('menu:command', 'save') },
        { label: 'Farklı Kaydet...', accelerator: 'CmdOrCtrl+Shift+S', click: () => send('menu:command', 'saveAs') },
        { type: 'separator' },
        { label: 'PDF Dışa Aktar...', accelerator: 'CmdOrCtrl+E', click: () => send('menu:command', 'exportPdf') },
        { type: 'separator' },
        { label: 'Çıkış', accelerator: 'CmdOrCtrl+Q', role: 'quit' }
      ]
    },
    {
      label: 'Düzen',
      submenu: [
        { label: 'Geri Al', accelerator: 'CmdOrCtrl+Z', click: () => send('menu:command', 'undo') },
        { label: 'Yinele', accelerator: 'CmdOrCtrl+Y', click: () => send('menu:command', 'redo') },
        { type: 'separator' },
        { label: 'Kes', accelerator: 'CmdOrCtrl+X', role: 'cut' },
        { label: 'Kopyala', accelerator: 'CmdOrCtrl+C', role: 'copy' },
        { label: 'Yapıştır', accelerator: 'CmdOrCtrl+V', role: 'paste' },
        /* selectAll rolü yalnızca metin alanlarına uygulanır ve kısayolu menüde
           tuttuğu için kanvasa hiç ulaşmaz. Komutu renderer'a iletiyoruz; orada
           odak metin alanındaysa metin, değilse kanvas seçimi yapılıyor. */
        { label: 'Tümünü Seç', accelerator: 'CmdOrCtrl+A', click: () => send('menu:command', 'selectAll') },
        { type: 'separator' },
        /* Delete için accelerator tanımlanmaz: menü kısayolları metin kutularında
           da tetiklendiğinden yazarken karakter silmeyi bozardı. Renderer,
           odak bir giriş alanında değilken Delete tuşunu kendisi işler. */
        { label: 'Seçili Öğeyi Sil (Delete)', click: () => send('menu:command', 'delete') }
      ]
    },
    {
      label: 'Görünüm',
      submenu: [
        { label: 'Ekrana Sığdır', accelerator: 'CmdOrCtrl+0', click: () => send('menu:command', 'fit') },
        { label: 'Yakınlaştır', accelerator: 'CmdOrCtrl+Plus', click: () => send('menu:command', 'zoomIn') },
        { label: 'Uzaklaştır', accelerator: 'CmdOrCtrl+-', click: () => send('menu:command', 'zoomOut') },
        { type: 'separator' },
        { label: 'Açık / Koyu Tema', accelerator: 'CmdOrCtrl+Shift+D', click: () => send('menu:command', 'theme') },
        { type: 'separator' },
        { label: 'Tam Ekran', accelerator: 'F11', role: 'togglefullscreen' },
        { label: 'Geliştirici Araçları', accelerator: 'F12', role: 'toggleDevTools' }
      ]
    },
    {
      label: 'Sayfalar',
      submenu: [
        { label: 'Blok Şema', accelerator: 'CmdOrCtrl+1', click: () => send('menu:tab', 'diagram') },
        { label: 'Montaj Çizimi', accelerator: 'CmdOrCtrl+2', click: () => send('menu:tab', 'assembly') },
        { label: 'Wiring Diagram', accelerator: 'CmdOrCtrl+3', click: () => send('menu:tab', 'wiring') },
        { label: 'Montaj Notları', accelerator: 'CmdOrCtrl+4', click: () => send('menu:tab', 'notes') },
        { label: 'Malzeme Listesi', accelerator: 'CmdOrCtrl+5', click: () => send('menu:tab', 'bom') },
        { label: 'Test Planı', accelerator: 'CmdOrCtrl+6', click: () => send('menu:tab', 'testplan') }
      ]
    },
    {
      label: 'Yardım',
      submenu: [
        { label: 'Klavye Kısayolları', accelerator: 'F1', click: () => send('menu:command', 'help') },
        {
          label: 'Hakkında',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Hakkında',
              message: 'EHSİM Harness Designer',
              detail: 'Sürüm ' + app.getVersion() +
                '\n\nAskeri kablo demeti (harness) tasarım, montaj çizimi, malzeme listesi ve test planı üretim aracı.'
            });
          }
        }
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
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  buildMenu();
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('close', (e) => {
    if (forceClose || !isDirty) return;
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

ipcMain.handle('app:get-version', () => app.getVersion());

// ---- Proje kaydet / aç ----

const PROJECT_FILTERS = [
  { name: 'Harness Projesi', extensions: ['json'] },
  { name: 'Tüm Dosyalar', extensions: ['*'] }
];

ipcMain.handle('project:save', async (evt, { json, suggestedName, existingPath }) => {
  let targetPath = existingPath;
  if (!targetPath) {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Harness Projesini Kaydet',
      defaultPath: suggestedName || 'harness-projesi.hwproj.json',
      filters: PROJECT_FILTERS
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    targetPath = res.filePath;
  }
  fs.writeFileSync(targetPath, json, 'utf-8');
  return { canceled: false, filePath: targetPath };
});

ipcMain.handle('project:save-as', async (evt, { json, suggestedName }) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Farklı Kaydet',
    defaultPath: suggestedName || 'harness-projesi.hwproj.json',
    filters: PROJECT_FILTERS
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  fs.writeFileSync(res.filePath, json, 'utf-8');
  return { canceled: false, filePath: res.filePath };
});

ipcMain.handle('project:open', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Harness Projesi Aç',
    properties: ['openFile'],
    filters: PROJECT_FILTERS
  });
  if (res.canceled || !res.filePaths.length) return { canceled: true };
  const content = fs.readFileSync(res.filePaths[0], 'utf-8');
  return { canceled: false, filePath: res.filePaths[0], json: content };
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

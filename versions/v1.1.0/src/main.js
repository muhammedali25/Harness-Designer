const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow;
let isDirty = false;
let forceClose = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 1000,
    minWidth: 1100,
    minHeight: 700,
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  Menu.setApplicationMenu(null);
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('close', (e) => {
    if (forceClose || !isDirty) return;
    e.preventDefault();
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'warning',
      buttons: ['Kaydetmeden Cik', 'Iptal'],
      defaultId: 1,
      cancelId: 1,
      title: 'Kaydedilmemis Degisiklikler',
      message: 'Kaydedilmemis degisiklikleriniz var. Yine de cikmak istiyor musunuz?'
    });
    if (choice === 0) {
      forceClose = true;
      mainWindow.close();
    }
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

// ---- Project save/open ----

ipcMain.handle('project:save', async (evt, { json, suggestedName, existingPath }) => {
  let targetPath = existingPath;
  if (!targetPath) {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Harness Projesini Kaydet',
      defaultPath: suggestedName || 'harness-project.hwproj.json',
      filters: [{ name: 'Harness Project', extensions: ['json'] }]
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    targetPath = res.filePath;
  }
  fs.writeFileSync(targetPath, json, 'utf-8');
  return { canceled: false, filePath: targetPath };
});

ipcMain.handle('project:save-as', async (evt, { json, suggestedName }) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Farkli Kaydet',
    defaultPath: suggestedName || 'harness-project.hwproj.json',
    filters: [{ name: 'Harness Project', extensions: ['json'] }]
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  fs.writeFileSync(res.filePath, json, 'utf-8');
  return { canceled: false, filePath: res.filePath };
});

ipcMain.handle('project:open', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Harness Projesi Ac',
    properties: ['openFile'],
    filters: [{ name: 'Harness Project', extensions: ['json'] }]
  });
  if (res.canceled || !res.filePaths.length) return { canceled: true };
  const content = fs.readFileSync(res.filePaths[0], 'utf-8');
  return { canceled: false, filePath: res.filePaths[0], json: content };
});

// ---- PDF export ----

ipcMain.handle('pdf:export', async (evt, { html, suggestedName }) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'PDF Olarak Disa Aktar',
    defaultPath: suggestedName || 'harness-report.pdf',
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (res.canceled || !res.filePath) return { canceled: true };

  const tmpFile = path.join(os.tmpdir(), `harness-print-${Date.now()}.html`);
  fs.writeFileSync(tmpFile, html, 'utf-8');

  const printWin = new BrowserWindow({
    show: false,
    webPreferences: { offscreen: true }
  });

  try {
    await printWin.loadFile(tmpFile);
    await new Promise((r) => setTimeout(r, 200));
    const pdfBuffer = await printWin.webContents.printToPDF({
      landscape: true,
      pageSize: 'A4',
      printBackground: true,
      margins: { marginType: 'none' }
    });
    fs.writeFileSync(res.filePath, pdfBuffer);
    return { canceled: false, filePath: res.filePath };
  } finally {
    printWin.destroy();
    fs.unlink(tmpFile, () => {});
  }
});

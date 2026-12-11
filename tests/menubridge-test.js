/* Menü birleştirme bekçisi — işletim sistemi menüsü, menü çubuğu, sayfa menüsü
 *
 * NE BEKÇİLİYOR
 *   Uygulamada aynı komutlar iki ayrı menüde duruyordu: Electron'un işletim
 *   sistemi menüsü (app/src/main.js) ve uygulama içi menü çubuğu (index.html
 *   #menubar). Komut taşıyan yüzey olarak menü çubuğu seçildi, işletim sistemi
 *   menüsü boşaltıldı — çünkü uygulama iç ağda tarayıcıdan da sunulacak
 *   (WEB-DAGITIM.md) ve tarayıcıda Electron menüsü yoktur. Aynı hamlede sekme
 *   çubuğu da açılır bir sayfa menüsüne dönüştü.
 *
 *   Bu paket üç sessiz gerilemeyi yakalar:
 *
 *   1. KOMUT MENÜSÜNÜN GERİ GELMESİ. main.js'e bir gün "şuraya bir menü
 *      girdisi ekleyiverelim" denirse iki menü yeniden ayrışmaya başlar.
 *      Kalan menüde yalnızca `role` tabanlı öğeler olmalı.
 *   2. PANO KISAYOLLARININ ÖLMESİ. Ctrl+C/V/X hızlandırıcıları menünün `role`
 *      tanımlarından gelir. Menü tamamen kaldırılırsa (setApplicationMenu(null))
 *      metin kutularında pano kısayolları Chromium'un yerleşik davranışına
 *      kalır — antet alanları ve pin adları buna bağlı. Menü GÖRÜNMEZ ama
 *      CANLI kalmalı.
 *   3. KOMUT KAYBI. Kaldırılan menüdeki her komutun bir karşılığı olmalı:
 *      ya menü çubuğu satırı, ya klavye kısayolu, ya da kalan `role`.
 *
 * NEDEN KAYNAK METNİ SINANIYOR
 *   Bu üç şey de "kod çalışıyor mu" sorusu değil, "karar yerinde duruyor mu"
 *   sorusudur. main.js Electron olmadan yüklenemez, app.js tam bir DOM ister;
 *   ikisini de sahte ortamda koşturmak, asıl korunmak istenen kararı değil
 *   taklidini sınardı. Kaynak metni sınamak burada daha dürüst.
 *
 *   Klavye kısayolları için ayrıca app.js'in SHORTCUTS listesi ile gerçek
 *   işleyiciler karşılaştırılıyor: yardım ekranında yazan ama hiçbir yerde
 *   ele alınmayan bir kısayol, kullanıcıya söylenmiş bir yalandır.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const R = path.join(ROOT, 'app', 'src', 'renderer');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const mainSrc = read('app/src/main.js');
const preloadSrc = read('app/src/preload.js');
const appSrc = read(path.join('app', 'src', 'renderer', 'app.js'));
const htmlSrc = read(path.join('app', 'src', 'renderer', 'index.html'));
const diagramSrc = read(path.join('app', 'src', 'renderer', 'ui', 'diagram.js'));

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }
function has(src, needle, m) { ok(src.indexOf(needle) >= 0, (m || '') + ' bulunamadı: ' + needle); }
function hasNot(src, needle, m) { ok(src.indexOf(needle) < 0, (m || '') + ' hâlâ var: ' + needle); }

/* Bir işlevin gövdesini süslü parantez sayarak çıkarır. Kaynak metni
 * sınayacağımız yerlerde "dosyanın herhangi bir yerinde geçiyor mu" yetmez:
 * kısayolun İŞLEYİCİDE olduğunu görmek istiyoruz, yorumda değil. */
function fnBody(src, name) {
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) throw new Error(name + '() kaynakta yok');
  const open = src.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (!depth) return src.slice(open, i + 1); }
  }
  throw new Error(name + '() gövdesi kapanmıyor');
}

const shortcutsBody = fnBody(appSrc, 'initShortcuts');
const switchTabBody = fnBody(appSrc, 'switchTab');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

console.log('\n=== 1. İşletim sistemi menüsü artık komut taşımıyor ===');

t('menu:command / menu:tab kanalları main.js\'ten kalktı', () => {
  hasNot(mainSrc, 'menu:command', 'main.js');
  hasNot(mainSrc, 'menu:tab', 'main.js');
});

t('menüde tek bir click: öğesi bile kalmadı (rol dışı komut yok)', () => {
  /* click: olan her öğe bir UYGULAMA komutudur ve menü çubuğundakini
     tekrarlar. Tek satırlık bir eklemeyi bile burada yakalamak istiyoruz. */
  hasNot(stripComments(mainSrc), 'click:', 'main.js menüsü');
});

t('eski komut menüsü kurucusu (buildMenu) geri gelmemiş', () => {
  hasNot(mainSrc, 'function buildMenu(', 'main.js');
  has(mainSrc, 'function buildSystemMenu(', 'main.js');
});

t('kalan menüdeki HER öğe role tabanlı ya da ayraç', () => {
  const body = fnBody(mainSrc, 'buildSystemMenu');
  const items = stripComments(body).match(/\{[^{}]*\}/g) || [];
  ok(items.length > 0, 'menü şablonunda öğe yok');
  items.forEach((it) => {
    if (it.indexOf('type:') >= 0) return;             /* ayraç */
    ok(it.indexOf('role:') >= 0, 'rolsüz menü öğesi: ' + it.trim());
  });
});

console.log('\n=== 2. Pano kısayolları (asıl risk) ===');

t('menü tamamen kaldırılmamış — setApplicationMenu(null) yok', () => {
  /* Menü null yapılırsa F11 (tam ekran), F12 (geliştirici araçları) ve
     Ctrl+Q uygulamada hiçbir yoldan erişilemez olur; pano rolleri de
     Chromium'un yerleşik davranışına kalır (ölçüldü: Windows'ta çalışıyor,
     ama macOS'ta menüye bağlı). Gerekçenin tamamı main.js menü başlığında.
     Yorumlar ayıklanır: orada "setApplicationMenu(null)" reddedilen
     alternatif olarak geçiyor — sınanan şey koddaki çağrı. */
  hasNot(stripComments(mainSrc).replace(/\s/g, ''), 'setApplicationMenu(null)', 'main.js');
  has(mainSrc, 'Menu.setApplicationMenu(Menu.buildFromTemplate(', 'main.js');
});

t('kes / kopyala / yapıştır rolleri duruyor', () => {
  ['cut', 'copy', 'paste'].forEach((r) => has(mainSrc, "role: '" + r + "'", 'pano rolü'));
  ["CmdOrCtrl+X", "CmdOrCtrl+C", "CmdOrCtrl+V"].forEach((a) => has(mainSrc, a, 'pano hızlandırıcısı'));
});

t('menü çubuğu GÖRÜNMEZ ve Alt ile geri gelmiyor', () => {
  const code = stripComments(mainSrc);
  has(code, 'setMenuBarVisibility(false)', 'main.js');
  has(code, 'autoHideMenuBar: false', 'main.js');
  /* autoHideMenuBar: true olsaydı Alt tuşu kaldırdığımız menüyü geri
     getirirdi — reddedilen alternatif, yorumda anlatılıyor, kodda olmamalı. */
  hasNot(code, 'autoHideMenuBar: true', 'main.js');
});

t('selectAll rolü BİLEREK yok — Ctrl+A renderer\'da ayrışıyor', () => {
  /* Rol, odak kanvastayken sayfanın tüm metnini seçerdi. Metin dalı app.js'te,
     kanvas dalı ui/diagram.js'te. */
  hasNot(mainSrc, "role: 'selectAll'", 'main.js');
  has(shortcutsBody, 'doSelectAll()', 'app.js metin dalı');
  ok(/e\.key === 'a' \|\| e\.key === 'A'/.test(diagramSrc), 'diagram.js kanvas dalı yok');
});

t('pencere/işletim sistemi rolleri korunmuş (menü çubuğunda karşılığı yok)', () => {
  ['togglefullscreen', 'toggleDevTools', 'quit'].forEach((r) => has(mainSrc, "role: '" + r + "'", 'rol'));
});

t('kaydedilmemiş değişiklik uyarısı yerinde', () => {
  has(mainSrc, "mainWindow.on('close'", 'main.js');
  has(mainSrc, 'Kaydedilmemiş Değişiklikler', 'main.js');
  has(mainSrc, 'forceClose', 'main.js');
});

t('dosya / PDF / otomatik kayıt uçları menüden bağımsız duruyor', () => {
  ['project:save', 'project:save-as', 'project:open', 'project:open-path',
    'pdf:export', 'autosave:write', 'autosave:read', 'autosave:clear',
    'app:set-dirty'].forEach((c) => has(mainSrc, "'" + c + "'", 'IPC ucu'));
});

console.log('\n=== 3. Ölü köprü kalmadı (initMenuBridge kararı) ===');

t('preload\'da onMenuCommand / onMenuTab yok', () => {
  const code = stripComments(preloadSrc);
  hasNot(code, 'onMenuCommand', 'preload.js');
  hasNot(code, 'onMenuTab', 'preload.js');
});

t('app.js\'te initMenuBridge ve menü köprüsü çağrısı yok', () => {
  const code = stripComments(appSrc);
  hasNot(code, 'initMenuBridge', 'app.js');
  hasNot(code, 'harnessAPI.onMenu', 'app.js');
});

t('preload\'da açılan HER metot renderer\'da gerçekten çağrılıyor', () => {
  /* Ölü API yakalayıcı: köprü silinirken bir metot unutulursa ya da ileride
     kullanılmayan bir metot eklenirse burada görünür. */
  const body = stripComments(preloadSrc);
  const names = (body.match(/^\s{2}([A-Za-z][A-Za-z0-9]*):/gm) || [])
    .map((s) => s.trim().replace(':', ''));
  ok(names.length >= 6, 'preload metotları okunamadı: ' + names.join(','));
  const rendererSrc = ['app.js', 'core/autosave.js', 'core/theme.js', 'ui/library.js', 'ui/diffui.js']
    .map((f) => fs.readFileSync(path.join(R, f), 'utf8')).join('\n');
  names.forEach((n) => ok(rendererSrc.indexOf(n) >= 0, 'preload metodu hiç çağrılmıyor: ' + n));
});

console.log('\n=== 4. SHORTCUTS listesindeki her kısayolun işleyicisi var ===');

/* SHORTCUTS metinden okunur; yardım ekranında kullanıcıya GÖSTERİLEN liste
 * budur, işleyicilerle karşılaştırılacak doğruluk kaynağı da odur. */
function readShortcuts() {
  const start = appSrc.indexOf('const SHORTCUTS = [');
  ok(start >= 0, 'SHORTCUTS listesi yok');
  const end = appSrc.indexOf('];', start);
  const block = stripComments(appSrc.slice(start, end));
  return (block.match(/\['([^']+)',\s*'([^']*)'\]/g) || []).map((row) => {
    const m = row.match(/\['([^']+)',\s*'([^']*)'\]/);
    return { key: m[1], desc: m[2] };
  });
}
const SHORTCUTS = readShortcuts();

/* Klavye satırı mı, fare hareketi mi? Fare satırlarının işleyici sınaması
 * anlamsız; ama yeni bir KLAVYE satırı eklenirse tabloya girmek zorunda. */
const isKeyRow = (k) => /^(Ctrl|Alt|Shift|Delete|Esc|F\d|\+)/.test(k);

const HANDLERS = {
  'Ctrl + N': [[shortcutsBody, /k === 'n'/]],
  'Ctrl + O': [[shortcutsBody, /k === 'o'/]],
  'Ctrl + S': [[shortcutsBody, /k === 's'/]],
  'Ctrl + Shift + S': [[shortcutsBody, /saveProject\(e\.shiftKey\)/]],
  'Ctrl + E': [[shortcutsBody, /k === 'e'/]],
  'Ctrl + Z / Ctrl + Y': [[shortcutsBody, /k === 'z'/], [shortcutsBody, /k === 'y'/]],
  'Ctrl + A': [[shortcutsBody, /k === 'a'/], [shortcutsBody, /doSelectAll\(\)/]],
  'Ctrl + L': [[diagramSrc, /e\.key === 'l' \|\| e\.key === 'L'/]],
  'Alt + 1…0': [[shortcutsBody, /pageByDigit\[e\.key\]/]],
  'Ctrl + 0': [[shortcutsBody, /e\.key === '0'/]],
  'Ctrl + Shift + D': [[shortcutsBody, /shiftKey && k === 'd'/]],
  'Ctrl + F': [[shortcutsBody, /openSearch\(\)/]],
  'F1': [[shortcutsBody, /e\.key === 'F1'/]],
  'Delete': [[shortcutsBody, /e\.key === 'Delete'/]],
  'Esc': [[shortcutsBody, /e\.key === 'Escape'/]],
  '+ / −': [[shortcutsBody, /e\.key === '\+'/]]
};

t('liste okunabildi ve klavye satırları tanındı', () => {
  ok(SHORTCUTS.length >= 15, 'SHORTCUTS çok kısa: ' + SHORTCUTS.length);
  ok(SHORTCUTS.filter((s) => isKeyRow(s.key)).length >= 14, 'klavye satırı az');
});

t('yardım ekranındaki HER klavye kısayolunun işleyicisi var', () => {
  SHORTCUTS.filter((s) => isKeyRow(s.key)).forEach((s) => {
    const probes = HANDLERS[s.key];
    ok(probes, 'işleyicisi sınanmayan yeni kısayol: "' + s.key + '" — tabloya ekleyin');
    probes.forEach(([src, re]) => ok(re.test(src), s.key + ' için işleyici yok (' + re + ')'));
  });
});

t('tabloda olup listeden düşen kısayol yok', () => {
  const keys = SHORTCUTS.map((s) => s.key);
  Object.keys(HANDLERS).forEach((k) => ok(keys.indexOf(k) >= 0, 'SHORTCUTS\'tan düşmüş: ' + k));
});

t('Ctrl kısayolları artık Electron\'da da çalışıyor (isElectron guard\'ı kalktı)', () => {
  /* Guard kalsaydı menü accelerator'ları da gittiği için masaüstünde Ctrl+S
     hiçbir şey yapmazdı — bu paketin en pahalı hatası bu olurdu. */
  ok(!/if \(ctrl && !isElectron\)/.test(shortcutsBody), 'ctrl bloğu hâlâ isElectron ile kapalı');
  ok(/if \(ctrl\) \{/.test(shortcutsBody), 'ctrl bloğu yok');
});

t('Ctrl+A metin kutusunda metni seçer, kanvası ui/diagram.js\'e bırakır', () => {
  ok(/if \(!isTyping\(e\)\) return;/.test(shortcutsBody), 'metin/kanvas ayrımı yok');
});

console.log('\n=== 5. Kısayollar birbiriyle çakışmıyor ===');

/* İki satır aynı tuşu tarif ederse biri ötekini sessizce ezer; yardım ekranı
 * ise ikisini de doğruymuş gibi gösterir. Çakışma sınaması bu yüzden var. */
const DIGIT_ORDER = '1234567890';
function expandKey(part) {
  const bits = part.split('+').map((s) => s.trim()).filter(Boolean);
  /* "+" ve "−" tuşlarının kendisi: bölme sonrası değiştirici kalmaz. */
  if (!bits.length) return [part.trim().toLowerCase()];
  const last = bits.pop();
  const mods = bits.map((b) => b.toLowerCase()).sort().join('+');
  const pre = mods ? mods + '+' : '';
  const range = last.match(/^(\d)…(\d)$/);
  if (!range) return [pre + last.toLowerCase()];
  const a = DIGIT_ORDER.indexOf(range[1]);
  const b = DIGIT_ORDER.indexOf(range[2]);
  ok(a >= 0 && b >= 0 && b >= a, 'anlaşılmayan aralık: ' + last);
  return DIGIT_ORDER.slice(a, b + 1).split('').map((d) => pre + d);
}
function keyTokens(text) {
  return text.split('/').map((s) => s.trim()).filter(Boolean)
    .reduce((acc, part) => acc.concat(expandKey(part)), []);
}

t('aynı tuş iki ayrı komuta bağlanmamış', () => {
  const seen = {};
  SHORTCUTS.filter((s) => isKeyRow(s.key)).forEach((s) => {
    keyTokens(s.key).forEach((tok) => {
      ok(!seen[tok], 'çakışma: "' + tok + '" hem "' + seen[tok] + '" hem "' + s.desc + '" için');
      seen[tok] = s.desc;
    });
  });
});

t('sayfa kısayolları Alt tabanlı ve Ctrl+0 (ekrana sığdır) ile çakışmıyor', () => {
  const pageRow = SHORTCUTS.find((s) => /Sayfalar arasında geçiş/.test(s.desc));
  ok(pageRow, 'sayfa geçişi satırı SHORTCUTS\'ta yok — yardım ekranında görünmez');
  const toks = keyTokens(pageRow.key);
  eq(toks.length, 10, 'on sayfanın hepsi kapsanmamış');
  toks.forEach((tok) => ok(tok.indexOf('alt+') === 0, 'sayfa kısayolu Alt tabanlı değil: ' + tok));
  ok(toks.indexOf('alt+0') >= 0, '10. sayfa kısayolsuz');
  /* Ctrl+0 yerinde durmalı: sayfa şeması onu ele geçirmiş olsaydı çizim
     "ekrana sığdır" kısayolunu kaybederdi. */
  ok(SHORTCUTS.some((s) => s.key === 'Ctrl + 0' && /sığdır/.test(s.desc)), 'Ctrl+0 kaybolmuş');
});

console.log('\n=== 6. Kaldırılan Electron menüsünden komut kaybı yok ===');

/* Eski menünün TAM envanteri. Her satır "bu komuta bugün nereden ulaşılıyor"
 * sorusunu yanıtlar; yanıtı kalmayan satır burada patlar. */
const OLD_MENU = [
  { cmd: 'Yeni Proje', item: 'btnNew', key: 'Ctrl + N' },
  { cmd: 'Aç…', item: 'btnOpen', key: 'Ctrl + O' },
  { cmd: 'Kaydet', item: 'btnSave', key: 'Ctrl + S' },
  { cmd: 'Farklı Kaydet…', item: 'btnSaveAs', key: 'Ctrl + Shift + S' },
  { cmd: 'PDF Dışa Aktar…', item: 'mnExportPdf', key: 'Ctrl + E' },
  { cmd: 'Geri Al', item: 'mnUndo', key: 'Ctrl + Z / Ctrl + Y' },
  { cmd: 'Yinele', item: 'mnRedo', key: 'Ctrl + Z / Ctrl + Y' },
  { cmd: 'Tümünü Seç', item: 'mnSelectAll', key: 'Ctrl + A' },
  { cmd: 'Seçili Öğeyi Sil', item: 'mnDelete', key: 'Delete' },
  { cmd: 'Ekrana Sığdır', item: 'mnFit', key: 'Ctrl + 0' },
  { cmd: 'Yakınlaştır', item: 'mnZoomIn', key: '+ / −' },
  { cmd: 'Uzaklaştır', item: 'mnZoomOut', key: '+ / −' },
  { cmd: 'Açık / Koyu Tema', item: 'mnTheme', key: 'Ctrl + Shift + D' },
  { cmd: 'Klavye Kısayolları', item: 'btnHelp', key: 'F1' },
  { cmd: 'Hakkında', item: 'mnAbout', key: null }
];

t('eski menüdeki her komutun menü çubuğunda bir satırı var', () => {
  OLD_MENU.forEach((m) => {
    has(htmlSrc, 'id="' + m.item + '"', m.cmd + ' satırı');
    ok(appSrc.indexOf(m.item) >= 0, m.cmd + ' satırı hiçbir yere bağlanmamış: ' + m.item);
  });
});

t('eski menüdeki komutların kısayolları da yerinde', () => {
  const keys = SHORTCUTS.map((s) => s.key);
  OLD_MENU.filter((m) => m.key).forEach((m) => {
    ok(keys.indexOf(m.key) >= 0, m.cmd + ' kısayolu listeden düşmüş: ' + m.key);
  });
});

t('eski "Sayfalar" menüsündeki altı sayfa hâlâ seçilebiliyor', () => {
  ['diagram', 'assembly', 'wiring', 'notes', 'bom', 'testplan'].forEach((tab) => {
    has(htmlSrc, 'data-tab="' + tab + '"', 'sayfa');
  });
});

console.log('\n=== 7. Sayfa menüsü (eski sekme çubuğu) ===');

const pageMenu = (() => {
  const s = htmlSrc.indexOf('id="ddPageMenu"');
  ok(s >= 0, '#ddPageMenu yok');
  return htmlSrc.slice(s, htmlSrc.indexOf('</div>', s));
})();
const pageTabs = (pageMenu.match(/data-tab="([a-z]+)"/g) || []).map((m) => m.match(/"([a-z]+)"/)[1]);

t('mevcut on sayfa sırasını korur, Tezgâh Modu son sırada listelenir', () => {
  eq(pageTabs.length, 11, 'listedeki sayfa sayısı');
  ['diagram', 'assembly', 'wiring', 'faces', 'crimp', 'drc', 'notes', 'bom', 'testplan', 'cirris', 'bench']
    .forEach((tab, i) => eq(pageTabs[i], tab, i + '. sayfa'));
});

t('her sayfanın gövdesi (.tab-panel) duruyor', () => {
  pageTabs.forEach((tab) => {
    ok(new RegExp('id="tab-' + tab + '"[^>]*class="tab-panel').test(htmlSrc), tab + ' paneli yok');
  });
});

t('kısayol numaraları listenin sırasından türetiliyor (ikinci liste yok)', () => {
  const body = fnBody(appSrc, 'initPageMenu');
  has(body, 'pageItems()', 'initPageMenu listeyi DOM\'dan okumuyor');
  has(fnBody(appSrc, 'pageItems'), '#ddPageMenu', 'pageItems() sayfa menüsünü okumuyor');
  has(body, 'PAGE_DIGITS', 'rakam sırası yok');
  has(body, "'Alt+'", 'kısayol rozetleri yazılmıyor');
  /* Sayfa adlarının app.js'te ikinci bir kopyası olmamalı. */
  const code = stripComments(appSrc);
  ok(code.indexOf("'testplan', 'cirris'") < 0, 'app.js\'te ikinci bir sayfa listesi var');
});

t('etkin sayfa menü düğmesinde görünüyor ("buradasınız")', () => {
  const body = fnBody(appSrc, 'updatePageButton');
  has(body, 'btnPageMenu', 'düğme okunmuyor');
  has(body, 'pg-name', 'sayfa adı yazılmıyor');
  has(body, 'beta-badge', 'BETA rozeti düğmeye taşınmıyor');
  has(htmlSrc, 'id="btnPageMenu"', 'index.html');
  /* switchTab her geçişte düğmeyi tazelemeli, yoksa gösterge yalan söyler. */
  has(switchTabBody, 'updatePageButton()', 'switchTab düğmeyi güncellemiyor');
});

t('listede etkin sayfa işaretli', () => {
  has(switchTabBody, 'page-active', 'etkin satır işaretlenmiyor');
  has(switchTabBody, "aria-current", 'erişilebilirlik işareti yok');
  has(read('app/src/renderer/styles/tabs.css'), '.dropdown-item.page-active', 'tabs.css');
});

t('BETA rozeti Cirris satırında duruyor', () => {
  const row = pageMenu.slice(pageMenu.indexOf('data-tab="cirris"'));
  has(row, 'beta-badge', 'Cirris satırı');
  has(row, 'BETA', 'Cirris satırı');
});

t('switchTab tek giriş noktası ve dışarıya açık', () => {
  has(switchTabBody, 'renderActiveTab()', 'switchTab render etmiyor');
  has(switchTabBody, 'tab-panel', 'panel değişimi switchTab dışına kaçmış');
  ok(/window\.HApp = \{[\s\S]*switchTab[\s\S]*\};/.test(appSrc), 'HApp.switchTab dışa verilmiyor');
  /* Dış çağıranlar: bunlar kırılırsa "Kural Denetimi" / "Şemada göster"
     düğmeleri sessizce ölür — hata vermezler, hiçbir şey yapmazlar. */
  ['ui/drc.js', 'ui/faces.js', 'ui/cirris.js', 'ui/diagram.js'].forEach((f) => {
    const src = fs.readFileSync(path.join(R, f), 'utf8');
    ok(src.indexOf('HApp.switchTab') >= 0, f + ' HApp.switchTab çağırmıyor — bağ kopmuş olabilir');
  });
});

t('sayfa menüsü menü çubuğunun kendi desenini kullanıyor (yeni mekanizma yok)', () => {
  has(pageMenu, 'class="dropdown-item"', 'satırlar .dropdown-item değil');
  ok(/id="ddPage"[\s\S]{0,400}data-dd-toggle/.test(htmlSrc), 'açılır düğme deseni kullanılmamış');
  /* #menubar içinde olması ok tuşu gezinmesini ve Esc'i bedavaya getirir
     (app.js initMenubarNav yalnızca #menubar altını dinler). */
  const bar = htmlSrc.slice(htmlSrc.indexOf('id="menubar"'), htmlSrc.indexOf('</nav>'));
  has(bar, 'id="ddPage"', 'sayfa menüsü #menubar dışında');
});

t('tabs.css bağlı ve shell.css\'ten SONRA geliyor', () => {
  const a = htmlSrc.indexOf('styles/shell.css');
  const b = htmlSrc.indexOf('styles/tabs.css');
  ok(b > 0, 'tabs.css bağlanmamış');
  ok(b > a, 'tabs.css shell.css\'ten önce — .mb-btn kuralları onu ezer');
});

console.log('\n=== 8. Sekme çubuğundan ölü referans kalmadı ===');

t('#tabbar, .tab-btn ve #tabIndicator DOM\'dan kalktı', () => {
  const html = htmlSrc.replace(/<!--[\s\S]*?-->/g, '');
  hasNot(html, 'id="tabbar"', 'index.html');
  hasNot(html, 'class="tab-btn', 'index.html');
  hasNot(html, 'id="tabIndicator"', 'index.html');
});

t('app.js kaldırılan kimlikleri artık aramıyor', () => {
  const code = stripComments(appSrc);
  hasNot(code, 'tabIndicator', 'app.js');
  hasNot(code, 'moveTabIndicator', 'app.js');
  hasNot(code, '.tab-btn', 'app.js');
});

t('başka hiçbir renderer modülü sekme çubuğuna dokunmuyor', () => {
  ['ui', 'core', 'render'].forEach((dir) => {
    const d = path.join(R, dir);
    if (!fs.existsSync(d)) return;
    fs.readdirSync(d).filter((f) => f.endsWith('.js')).forEach((f) => {
      const src = stripComments(fs.readFileSync(path.join(d, f), 'utf8'));
      ok(src.indexOf('tabIndicator') < 0, dir + '/' + f + ' #tabIndicator arıyor');
      ok(src.indexOf('.tab-btn') < 0, dir + '/' + f + ' .tab-btn arıyor');
    });
  });
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' başarısız');
process.exit(fail ? 1 : 0);

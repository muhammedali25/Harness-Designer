/* Antet (meta) alanları testleri — özellikle EHSİM Parça No
 *
 * meta.ehsimPartNumber, EHSİM'in kendi iç parça numarasıdır ve müşteri/proje
 * parça numarasından (meta.partNumber) TAMAMEN BAĞIMSIZDIR. Varsayılanı boş
 * bırakılır: gerçek numara bilinmediği için yer tutucu uydurulmaz.
 *
 * Bu paket ayrıca eski proje dosyalarının taşınmasını (migrate) doğrular:
 * meta bloğunda olmayan alanlar varsayılanlarıyla tamamlanmalıdır.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');
const store = {};
const sandbox = {
  console,
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
  parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'data/inserts.js',
  'data/wirespec.js', 'data/cables.js', 'data/teststd.js', 'core/migrate.js', 'core/derive.js',
  'core/demo.js', 'render/assembly.js', 'render/wiredrawing.js', 'pdf-template.js'].forEach(load);

const { HSchema, HMigrate, HDemo, HDerive, HPdf } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

function buildDoc(state) {
  HDerive.syncAll(state);
  return HPdf.buildPdfHtml(state, null);
}

/* Antetteki "Parça No" satırını kaba biçimde ayıklar */
function antetPnRow(html) {
  const i = html.indexOf('<b>Parça No :</b>');
  if (i < 0) return '';
  const start = html.lastIndexOf('<tr>', i);
  const end = html.indexOf('</tr>', i);
  return html.slice(start, end + 5);
}

console.log('\n=== Yeni proje meta bloğu ===');

t('ehsimPartNumber alanı var', () => {
  const s = HSchema.createEmpty();
  ok(Object.prototype.hasOwnProperty.call(s.meta, 'ehsimPartNumber'), 'meta.ehsimPartNumber yok');
});

t('varsayılanı boş (uydurma numara yok)', () => {
  const s = HSchema.createEmpty();
  eq(s.meta.ehsimPartNumber, '');
});

t('partNumber varsayılanı korunuyor', () => {
  const s = HSchema.createEmpty();
  eq(s.meta.partNumber, '999-99-9999-99');
});

t('iki alan birbirinden bağımsız', () => {
  const s = HSchema.createEmpty();
  s.meta.ehsimPartNumber = 'EHS-0001';
  eq(s.meta.partNumber, '999-99-9999-99', 'EHSİM numarası partNumber\'ı değiştirmemeli:');
  s.meta.partNumber = 'ABC-123';
  eq(s.meta.ehsimPartNumber, 'EHS-0001', 'partNumber EHSİM numarasını değiştirmemeli:');
});

t('iki proje birbirini etkilemiyor (paylaşılan nesne yok)', () => {
  const a = HSchema.createEmpty();
  const b = HSchema.createEmpty();
  a.meta.ehsimPartNumber = 'EHS-A';
  eq(b.meta.ehsimPartNumber, '');
});

console.log('\n=== Eski dosyaların taşınması ===');

t('v2 dosyasında alan yoksa boş olarak ekleniyor', () => {
  const raw = {
    schemaVersion: 2,
    meta: { projectName: 'Eski Proje', partNumber: 'ESK-001', drawingNumber: 'ESK-001WW' },
    connectors: [], terminals: [], nodes: [], components: [], cables: [], wires: [], segments: []
  };
  const s = HMigrate.migrate(raw);
  eq(s.meta.ehsimPartNumber, '');
  eq(s.meta.partNumber, 'ESK-001', 'mevcut partNumber ezilmemeli:');
});

t('taşımada diğer eksik meta alanları da tamamlanıyor', () => {
  const raw = {
    schemaVersion: 2,
    meta: { projectName: 'Eski Proje' },
    connectors: [], wires: []
  };
  const s = HMigrate.migrate(raw);
  const base = HSchema.createEmpty();
  Object.keys(base.meta).forEach((k) => {
    ok(s.meta[k] !== undefined, 'taşımadan sonra meta.' + k + ' tanımsız kaldı');
  });
  eq(s.meta.projectName, 'Eski Proje', 'girilmiş değer korunmalı:');
});

t('dolu EHSİM numarası taşımada korunuyor', () => {
  const raw = {
    schemaVersion: 2,
    meta: { projectName: 'P', ehsimPartNumber: 'EHS-9042' },
    connectors: [], wires: []
  };
  eq(HMigrate.migrate(raw).meta.ehsimPartNumber, 'EHS-9042');
});

t('v1 (şemasız) dosya taşındığında alan boş geliyor', () => {
  const raw = {
    meta: { projectName: 'v1 Proje' },
    connectors: [], looseEnds: [], wires: []
  };
  const s = HMigrate.migrate(raw);
  eq(s.schemaVersion, 2);
  eq(s.meta.ehsimPartNumber, '');
});

console.log('\n=== PDF anteti ===');

const demo = HDemo.build();

t('alan boşken belge yine üretiliyor', () => {
  demo.meta.ehsimPartNumber = '';
  const html = buildDoc(demo);
  ok(html.length > 1000, 'belge üretilemedi');
  ok(html.indexOf('EHSİM P/N :') >= 0, 'antette EHSİM P/N etiketi yok');
});

t('alan boşken hücre kalıyor, satır düzeni bozulmuyor', () => {
  demo.meta.ehsimPartNumber = '';
  const row = antetPnRow(buildDoc(demo));
  ok(row, 'Parça No satırı bulunamadı');
  /* Kontrol (rowspan=3) + Grup Lideri + ad + Parça No + EHSİM P/N = 5 hücre;
     logo hücresi üstteki satırdan rowspan ile geliyor. */
  eq((row.match(/<td /g) || []).length, 5, 'satırdaki hücre sayısı:');
  ok(row.indexOf('colspan="3"') >= 0 && row.indexOf('colspan="2"') >= 0, 'değer hücreleri 3+2 sütuna bölünmemiş');
});

t('alan doluyken değer antete geçiyor', () => {
  demo.meta.ehsimPartNumber = 'EHS-1042-01';
  const html = buildDoc(demo);
  ok(html.indexOf('<b>EHSİM P/N :</b> EHS-1042-01') >= 0, 'EHSİM numarası antette görünmüyor');
  ok(html.indexOf('<b>Parça No :</b> ' + demo.meta.partNumber) >= 0, 'müşteri parça numarası kayboldu');
});

t('antet her sayfada EHSİM numarasını taşıyor', () => {
  demo.meta.ehsimPartNumber = 'EHS-1042-01';
  const html = buildDoc(demo);
  const antetSayisi = html.split('<table class="pdf-antet">').length - 1;
  const ehsimSayisi = html.split('EHS-1042-01').length - 1;
  ok(antetSayisi > 1, 'birden fazla antet bekleniyordu: ' + antetSayisi);
  eq(ehsimSayisi, antetSayisi, 'antet sayısı ile EHSİM numarası tekrarı uyuşmuyor:');
});

t('EHSİM numarası HTML kaçışından geçiyor', () => {
  demo.meta.ehsimPartNumber = 'EHS<&>1';
  const html = buildDoc(demo);
  ok(html.indexOf('EHS&lt;&amp;&gt;1') >= 0, 'kaçış uygulanmamış');
  ok(html.indexOf('EHS<&>1') < 0, 'ham metin belgeye sızmış');
  demo.meta.ehsimPartNumber = '';
});

t('antet satır sayısı değişmedi (yükseklik korunuyor)', () => {
  const html = buildDoc(demo);
  const i = html.indexOf('<table class="pdf-antet">');
  const j = html.indexOf('</table>', i);
  const antet = html.slice(i, j);
  eq((antet.match(/<tr>/g) || []).length, 6, 'antet satır sayısı:');
  ok(antet.indexOf('rowspan="6"') >= 0, 'logo hücresinin rowspan\'i 6 olmalı');
});

console.log('\n=== Arayüz bağlantısı ===');

t('index.html içinde metaEhsimPartNumber kutusu var', () => {
  const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
  ok(html.indexOf('id="metaEhsimPartNumber"') >= 0, 'metin kutusu yok');
  ok(html.indexOf('EHSİM Parça No') >= 0, 'etiket yok');
});

t('app.js alan eşlemesinde bağlı', () => {
  const js = fs.readFileSync(path.join(R, 'app.js'), 'utf8');
  ok(/ehsimPartNumber:\s*\['metaEhsimPartNumber'\]/.test(js), 'META_FIELD_MAP kaydı yok');
});

console.log('\n' + (fail === 0 ? 'TÜMÜ GEÇTİ' : 'BAŞARISIZ') + ' — ' + pass + ' geçti, ' + fail + ' kaldı\n');
process.exit(fail === 0 ? 0 : 1);

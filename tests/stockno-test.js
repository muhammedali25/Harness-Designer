/* EHSİM Stok No (parça bazlı) testleri
 *
 * Her parça, üreticinin parça numarasının (partNumber) yanında firmanın kendi
 * iç stok numarasını da taşır: ehsimStockNo. Bu paket alanın
 *   - yeni projede var ve BOŞ olduğunu (uydurma varsayılan yok),
 *   - üretici parça numarasından bağımsız olduğunu,
 *   - eski proje dosyaları taşındığında '' olarak tamamlandığını, dolu
 *     değerlerin korunduğunu,
 *   - malzeme listesine (BOM) varlıktan taşındığını ve manuel satırda elle
 *     girilebildiğini,
 *   - CSV ve PDF çıktılarında sütun olarak yer aldığını
 * doğrular. (Görsel doğrulama Electron ile ayrıca yapılır.)
 *
 * NOT: Doküman düzeyindeki meta.ehsimPartNumber ayrı bir alandır ve
 * tests/meta-test.js içinde sınanır; burada karıştırılmaz.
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
  'core/demo.js', 'render/assembly.js', 'render/wiredrawing.js', 'pdf-template.js',
  'ui/bom.js'].forEach(load);

const { HSchema, HMigrate, HDerive, HDemo, HPdf, HBom } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

function newState() {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 4, partNumber: 'D38999/26FB35SN' });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 4 });
  const e1 = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring', partNumber: '320561' });
  const sp = HSchema.addNode(s, { refDes: 'SP1', type: 'splice', partNumber: 'D-436-36' });
  const d1 = HSchema.addComponent(s, { refDes: 'D1', type: 'diode', partNumber: '1N4007' });
  const cab = HSchema.addCable(s, { refDes: 'W1', conductorCount: 2, partNumber: 'M27500-22TG2T14' });
  const w = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[0].id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[0].id },
    partNumber: 'M22759/16-22-9', lengthMm: 500
  });
  return { s, j1, j2, e1, sp, d1, cab, w };
}

/* Malzeme listesi tablosunun HTML'ini belgeden ayıklar */
function bomTable(html) {
  const i = html.indexOf('<table class="pdf-table bom">');
  if (i < 0) return null;
  const end = html.indexOf('</table>', i);
  return html.slice(i, end + 8);
}

/* Bir <tr> içindeki hücre sayısı (colspan değerleri toplanarak) */
function cellSpan(tr, tag) {
  /* <thead> etiketini <th> sanmamak için: ya hemen kapanır ya boşlukla devam eder */
  const re = new RegExp('<' + tag + '(\\s[^>]*)?>', 'g');
  let m, total = 0;
  while ((m = re.exec(tr))) {
    const cs = /colspan="(\d+)"/.exec(m[1]);
    total += cs ? Number(cs[1]) : 1;
  }
  return total;
}

function rowsOf(tableHtml) {
  const body = tableHtml.slice(tableHtml.indexOf('<tbody>'), tableHtml.indexOf('</tbody>'));
  return body.split('<tr').slice(1).map((x) => '<tr' + x);
}

console.log('\n=== Veri modeli ===');

t('yeni projede tüm varlıklarda alan var ve BOŞ', () => {
  const { j1, e1, sp, d1, cab, w } = newState();
  [['konektör', j1], ['terminal', e1], ['demet noktası', sp], ['eleman', d1],
    ['kablo', cab], ['damar', w]].forEach(([ad, o]) => {
      ok('ehsimStockNo' in o, ad + ': alan yok');
      eq(o.ehsimStockNo, '', ad + ': varsayılan boş değil —');
    });
});

t('demet parçasında (segment) da alan var ve boş', () => {
  const { s } = newState();
  const sg = HSchema.addSegment(s, { refDes: 'S1' });
  ok('ehsimStockNo' in sg, 'alan yok');
  eq(sg.ehsimStockNo, '', 'varsayılan boş değil —');
});

t('konektör aksesuarlarının her biri kendi stok numarasını taşır', () => {
  const { j1 } = newState();
  const A = j1.accessories;
  ['boot', 'backshell', 'dustCover', 'lockRing', 'jamNut', 'grommet', 'sealingPlug', 'label']
    .forEach((k) => {
      ok(A[k] && 'ehsimStockNo' in A[k], k + ': alan yok');
      eq(A[k].ehsimStockNo, '', k + ': varsayılan boş değil —');
      ok('partNumber' in A[k], k + ': üretici parça numarası kayboldu');
    });
});

t('stok numarası üretici parça numarasından bağımsızdır', () => {
  const { j1 } = newState();
  j1.ehsimStockNo = 'EHS-100045';
  eq(j1.partNumber, 'D38999/26FB35SN', 'parça numarası değişti:');
  j1.partNumber = 'D38999/26FB35PN';
  eq(j1.ehsimStockNo, 'EHS-100045', 'stok numarası değişti:');
});

t('opts ile verilen stok numarası fabrikada işlenir', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { ehsimStockNo: 'EHS-1' });
  const t2 = HSchema.addTerminal(s, { ehsimStockNo: 'EHS-2' });
  const n = HSchema.addNode(s, { ehsimStockNo: 'EHS-3' });
  const cp = HSchema.addComponent(s, { ehsimStockNo: 'EHS-4' });
  const cb = HSchema.addCable(s, { ehsimStockNo: 'EHS-5' });
  eq(c.ehsimStockNo, 'EHS-1'); eq(t2.ehsimStockNo, 'EHS-2'); eq(n.ehsimStockNo, 'EHS-3');
  eq(cp.ehsimStockNo, 'EHS-4'); eq(cb.ehsimStockNo, 'EHS-5');
});

t('boş proje uydurma stok numarası içermez', () => {
  const s = HSchema.createEmpty();
  eq(JSON.stringify(s).indexOf('ehsimStockNo'), -1, 'boş projede varlık yok, alan da olmamalı:');
});

console.log('\n=== Eski projelerin taşınması ===');

t('alanı olmayan v2 dosyası taşınınca alan "" olur', () => {
  const raw = {
    schemaVersion: 2,
    connectors: [{ id: 'conn1', refDes: 'J1', partNumber: 'ABC', pins: [] }],
    terminals: [{ id: 'term1', refDes: 'E1', partNumber: 'T1' }],
    nodes: [{ id: 'node1', refDes: 'SP1', type: 'splice', partNumber: 'S1' }],
    components: [{ id: 'comp1', refDes: 'D1', type: 'diode', partNumber: 'C1', pins: [] }],
    cables: [{ id: 'cable1', refDes: 'W1', partNumber: 'K1', conductors: [] }],
    wires: [{ id: 'wire1', endA: null, endB: null, partNumber: 'M1' }],
    segments: [{ id: 'seg1', refDes: 'S1', sleevePartNumber: 'X1' }]
  };
  const s = HMigrate.migrate(raw);
  eq(s.connectors[0].ehsimStockNo, '', 'konektör:');
  eq(s.connectors[0].accessories.boot.ehsimStockNo, '', 'buşon:');
  eq(s.connectors[0].accessories.sealingPlug.ehsimStockNo, '', 'pin tıpası:');
  eq(s.terminals[0].ehsimStockNo, '', 'terminal:');
  eq(s.nodes[0].ehsimStockNo, '', 'demet noktası:');
  eq(s.components[0].ehsimStockNo, '', 'eleman:');
  eq(s.cables[0].ehsimStockNo, '', 'kablo:');
  eq(s.wires[0].ehsimStockNo, '', 'damar:');
  eq(s.segments[0].ehsimStockNo, '', 'demet parçası:');
});

t('taşıma üretici parça numaralarını bozmaz', () => {
  const raw = {
    schemaVersion: 2,
    connectors: [{ id: 'conn1', refDes: 'J1', partNumber: 'ABC', pins: [] }],
    wires: [{ id: 'wire1', endA: null, endB: null, partNumber: 'M1' }]
  };
  const s = HMigrate.migrate(raw);
  eq(s.connectors[0].partNumber, 'ABC', 'konektör PN:');
  eq(s.wires[0].partNumber, 'M1', 'damar PN:');
});

t('dolu stok numarası taşımada korunur', () => {
  const raw = {
    schemaVersion: 2,
    connectors: [{
      id: 'conn1', refDes: 'J1', partNumber: 'ABC', ehsimStockNo: 'EHS-777', pins: [],
      accessories: { boot: { type: 'straight', partNumber: 'B1', ehsimStockNo: 'EHS-B' } }
    }],
    terminals: [{ id: 'term1', refDes: 'E1', ehsimStockNo: 'EHS-888' }]
  };
  const s = HMigrate.migrate(raw);
  eq(s.connectors[0].ehsimStockNo, 'EHS-777', 'konektör:');
  eq(s.connectors[0].accessories.boot.ehsimStockNo, 'EHS-B', 'buşon:');
  eq(s.connectors[0].accessories.backshell.ehsimStockNo, '', 'eksik aksesuar tamamlanmadı:');
  eq(s.terminals[0].ehsimStockNo, 'EHS-888', 'terminal:');
});

t('v1 (looseEnds) dosyası taşınınca alan "" gelir', () => {
  const v1 = {
    connectors: [{ id: 'c1', refDes: 'J1', partNumber: 'ABC', gender: 'Erkek (Pin)', pins: [{ id: 'p1', num: 1 }] }],
    looseEnds: [{ id: 'l1', refDes: 'E1', terminationType: 'Ring Terminal' }],
    wires: [{ id: 'w1', endA: { kind: 'connector', refId: 'c1', pinId: 'p1' }, endB: { kind: 'looseEnd', refId: 'l1' } }]
  };
  const s = HMigrate.migrate(v1);
  eq(s.connectors[0].ehsimStockNo, '', 'konektör:');
  eq(s.terminals[0].ehsimStockNo, '', 'terminal:');
  eq(s.wires[0].ehsimStockNo, '', 'damar:');
});

console.log('\n=== Malzeme listesi (BOM) ===');

t('senkronizasyon stok numarasını varlıktan taşır', () => {
  const { s, j1, e1, sp, d1, w } = newState();
  j1.ehsimStockNo = 'EHS-KON-1';
  e1.ehsimStockNo = 'EHS-TER-1';
  sp.ehsimStockNo = 'EHS-SPL-1';
  d1.ehsimStockNo = 'EHS-ELE-1';
  w.ehsimStockNo = 'EHS-KBL-1';
  HDerive.syncBom(s);
  const find = (pn) => s.bom.find((r) => r.partNumber === pn);
  eq(find('D38999/26FB35SN').ehsimStockNo, 'EHS-KON-1', 'konektör:');
  eq(find('320561').ehsimStockNo, 'EHS-TER-1', 'terminal:');
  eq(find('D-436-36').ehsimStockNo, 'EHS-SPL-1', 'splice:');
  eq(find('1N4007').ehsimStockNo, 'EHS-ELE-1', 'eleman:');
  eq(find('M22759/16-22-9').ehsimStockNo, 'EHS-KBL-1', 'kablo:');
});

t('aksesuar satırları kendi stok numarasını alır', () => {
  const { s, j1 } = newState();
  j1.accessories.boot.type = 'straight';
  j1.accessories.boot.partNumber = 'M85049/82-12';
  j1.accessories.boot.ehsimStockNo = 'EHS-BUS-9';
  j1.accessories.sealingPlug.qty = 2;
  j1.accessories.sealingPlug.partNumber = 'MS27488-20';
  j1.accessories.sealingPlug.ehsimStockNo = 'EHS-TIP-9';
  HDerive.syncBom(s);
  const bus = s.bom.find((r) => r.item === 'Buşon');
  const tip = s.bom.find((r) => r.item === 'Pin Tıpası');
  ok(bus, 'buşon satırı yok'); ok(tip, 'tıpa satırı yok');
  eq(bus.ehsimStockNo, 'EHS-BUS-9', 'buşon:');
  eq(tip.ehsimStockNo, 'EHS-TIP-9', 'tıpa:');
});

t('stok numarası girilmemişse satırda boş kalır (uydurma yok)', () => {
  const { s } = newState();
  HDerive.syncBom(s);
  s.bom.forEach((r) => {
    ok('ehsimStockNo' in r, r.item + ': alan yok');
    eq(r.ehsimStockNo, '', r.item + ' satırı:');
  });
});

t('damar kendi numarasını taşımıyorsa kablo kaydından gelir', () => {
  const { s, cab, w } = newState();
  cab.ehsimStockNo = 'EHS-KABLO-KAYDI';
  w.cableId = cab.id;
  w.conductorId = cab.conductors[0].id;
  HDerive.syncBom(s);
  const row = s.bom.find((r) => r.item === 'Çok Damarlı Kablo');
  eq(row.ehsimStockNo, 'EHS-KABLO-KAYDI', 'kablo satırı:');
});

t('elle girilen değer senkronizasyonda ezilmez', () => {
  const { s, j1 } = newState();
  HDerive.syncBom(s);
  const row = s.bom.find((r) => r.partNumber === 'D38999/26FB35SN');
  row.ehsimStockNo = 'EHS-ELLE';
  j1.ehsimStockNo = 'EHS-VARLIK';
  HDerive.syncBom(s);
  eq(s.bom.find((r) => r.partNumber === 'D38999/26FB35SN').ehsimStockNo, 'EHS-ELLE', 'oto satır:');
});

t('kilitli manuel satırda alan düzenlenebilir ve senkronizasyondan etkilenmez', () => {
  const { s } = newState();
  HDerive.syncBom(s);
  /* ui/bom.js "＋ Manuel Satır" düğmesinin ürettiği satırın aynısı */
  const manual = {
    id: HSchema.nextId('bom'), auto: false, locked: true, item: 'Etiket', refDes: '',
    partNumber: '', ehsimStockNo: '', description: '', qty: 1, unit: 'adet', manufacturer: '', notes: ''
  };
  s.bom.push(manual);
  ok('ehsimStockNo' in manual, 'manuel satırda alan yok');
  manual.ehsimStockNo = 'EHS-MANUEL';
  HDerive.syncBom(s);
  const still = s.bom.find((r) => r.id === manual.id);
  ok(still, 'manuel satır silindi');
  eq(still.ehsimStockNo, 'EHS-MANUEL', 'manuel satır:');
});

console.log('\n=== CSV dışa aktarımı ===');

t('CSV başlığında EHSİM Stok No sütunu var', () => {
  const { s } = newState();
  HDerive.syncBom(s);
  const csv = HBom.toCsv(s);
  const head = csv.split('\r\n')[0];
  ok(head.indexOf('EHSİM Stok No') >= 0, 'başlık: ' + head);
});

t('CSV değeri doğru sütunda çıkar', () => {
  const { s, j1 } = newState();
  j1.ehsimStockNo = 'EHS-CSV-1';
  HDerive.syncBom(s);
  const lines = HBom.toCsv(s).split('\r\n');
  const head = lines[0].split(';').map((x) => x.replace(/^"|"$/g, ''));
  const col = head.indexOf('EHSİM Stok No');
  ok(col > 0, 'sütun bulunamadı');
  eq(head[col - 1], 'Parça No', 'sütun parça numarasının hemen sağında değil:');
  const row = lines.slice(1).map((l) => l.split(';').map((x) => x.replace(/^"|"$/g, '')))
    .find((c) => c[col] === 'EHS-CSV-1');
  ok(row, 'değer CSV satırında yok');
  eq(row.length, head.length, 'satır sütun sayısı başlıkla uyuşmuyor:');
});

console.log('\n=== PDF belgesi ===');

const demo = HDemo.build();
demo.connectors[0].ehsimStockNo = 'EHS-PDF-KON';
HDerive.syncAll(demo);
const demoHtml = HPdf.buildPdfHtml(demo, null);

t('malzeme listesinde EHSİM Stok No sütunu var', () => {
  const tbl = bomTable(demoHtml);
  ok(tbl, 'malzeme listesi tablosu bulunamadı');
  ok(/<th[^>]*>EHSİM Stok No<\/th>/.test(tbl), 'başlık sütunu yok');
});

t('girilen stok numarası malzeme listesine basılıyor', () => {
  const tbl = bomTable(demoHtml);
  ok(tbl.indexOf('EHS-PDF-KON') >= 0, 'değer tabloda yok');
});

/* v2.10.1: EHSİM stok numarası (ve parça numarası) belgede YALNIZCA malzeme
 * listesinde basılır. Konektör listesindeki kopya sütunlar kaldırıldı —
 * "malzeme listesi birkaç defa verilmiş" şikâyetinin kaynaklarından biriydi.
 * Değer, konektör satırı üzerinden BOM'da bulunabildiği için bilgi kaybı yok. */
t('konektör listesi tedarik sütunlarını tekrarlamıyor', () => {
  ok(demoHtml.indexOf('<th>EHSİM Stok No</th><th>Cinsiyet</th>') < 0, 'kopya sütun geri gelmiş');
  ok(demoHtml.indexOf('<th>Ref Des</th><th>Adı</th><th>Cinsiyet</th>') >= 0, 'konektör listesi bulunamadı');
  ok(bomTable(demoHtml).indexOf('EHS-PDF-KON') >= 0, 'stok numarası belgede hiç yok');
});

t('malzeme listesi tablosunda sütun sayısı başlık ve gövdede tutarlı', () => {
  const tbl = bomTable(demoHtml);
  const head = tbl.slice(tbl.indexOf('<thead>'), tbl.indexOf('</thead>'));
  const cols = cellSpan(head, 'th');
  eq(cols, 10, 'başlık sütun sayısı:');
  rowsOf(tbl).forEach((tr, i) => eq(cellSpan(tr, 'td'), cols, 'gövde satırı ' + (i + 1) + ':'));
});

t('boş projede de belge üretilir ve boş satır sütun sayısını korur', () => {
  const empty = HSchema.createEmpty();
  const html = HPdf.buildPdfHtml(empty, null);
  ok(html.length > 1000, 'belge üretilmedi');
  const tbl = bomTable(html);
  ok(tbl, 'malzeme listesi tablosu yok');
  ok(/<th[^>]*>EHSİM Stok No<\/th>/.test(tbl), 'boş belgede başlık yok');
  const head = tbl.slice(tbl.indexOf('<thead>'), tbl.indexOf('</thead>'));
  rowsOf(tbl).forEach((tr, i) => eq(cellSpan(tr, 'td'), cellSpan(head, 'th'), 'boş satır ' + (i + 1) + ':'));
});

t('konektörsüz projede konektör listesi colspan\'i sütun sayısıyla eşit', () => {
  const empty = HSchema.createEmpty();
  const html = HPdf.buildPdfHtml(empty, null);
  const i = html.indexOf('Konektör tanımlanmadı');
  ok(i > 0, 'boş konektör satırı yok');
  const tblStart = html.lastIndexOf('<table', i);
  const tbl = html.slice(tblStart, html.indexOf('</table>', i) + 8);
  const head = tbl.slice(tbl.indexOf('<thead>'), tbl.indexOf('</thead>'));
  /* 9 → 7: parça no ve EHSİM stok no sütunları malzeme listesine bırakıldı */
  eq(cellSpan(head, 'th'), 7, 'konektör listesi başlık sütunu:');
  rowsOf(tbl).forEach((tr, k) => eq(cellSpan(tr, 'td'), 7, 'boş satır ' + (k + 1) + ':'));
});

t('stok numarası boş bırakılan projede sütun yer tutucu uydurmuyor', () => {
  const { s } = newState();
  HDerive.syncAll(s);
  const html = HPdf.buildPdfHtml(s, null);
  const tbl = bomTable(html);
  rowsOf(tbl).forEach((tr) => {
    const tds = tr.split('<td');
    /* 5. hücre EHSİM sütunudur (#, Kalem, Ref Des, Parça No, EHSİM) */
    const cellText = (tds[5] || '').replace(/^[^>]*>/, '').split('</td>')[0];
    eq(cellText, '', 'EHSİM hücresi boş değil:');
  });
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' başarısız');
process.exit(fail ? 1 : 0);

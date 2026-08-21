/* Pin sayısı / kütüphane kaydı uyumu (core/connectorfit.js + HSchema.setPinCount)
 *
 * Bu paketin ASIL amacı iki sessiz hatayı yakalamaktır:
 *
 *   1. EKSİK VERİDEN OLUMSUZ KARAR ÇIKMASI. `commonPinCounts` bulunmayan bir
 *      kayıt "uyumsuz" sayılırsa menüde kırmızıya boyanır, listenin dibine
 *      atılır ve pin sayısı değişince kullanıcının kendi kaydının bağını
 *      koparır. Kayıt hiçbir şey SÖYLEMEMİŞTİR; "hayır" dememiştir.
 *
 *   2. SESSİZ VERİ KAYBI. Pin sayısı azaltılırken kablosu olan pin silinecekse
 *      bu onaysız olmamalı; bağ koptuğunda kullanıcının kendi işi (pin
 *      etiketleri, sinyal adları, çizilmiş kablolar) silinmemeli; buna karşılık
 *      BAYAT parça numarası konektörün üstünde kalmamalı — kalırsa malzeme
 *      listesine yazılır ve yanlış parça sipariş edilir.
 *
 * Ayrıca "kayıt kaybolmuyor" (rankLibrary girdi sayısını korur) ve "tek Ctrl+Z
 * her şeyi geri getiriyor" bekçilenir.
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
  parseInt, parseFloat, isNaN, isFinite, Infinity
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

['core/version.js', 'data/colors.js', 'data/contacts.js', 'data/crimpspec.js', 'core/schema.js',
  'core/wirerules.js', 'core/numbering.js', 'render/symbols.js', 'render/face.js',
  'data/library.js', 'data/inserts.js', 'core/history.js', 'core/connectorfit.js'].forEach(load);

const { HSchema, HLibrary, HConnectorFit, HHistory } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* ---- Yardımcılar ---- */

/* Gerçek kayıtlar. Testler kimlik yerine ÖZELLİK arar (ör. "fixedPinCount'u 9
 * olan kayıt"): data/library.js başka bir ajanda düzenleniyor ve sabit bir
 * kimliğe bağlanmak paketi kaydın adı değişince kırardı. */
const ALL = HLibrary.all();
const byId = (id) => ALL.find((e) => e.id === id) || null;
const firstWhere = (fn) => ALL.find(fn) || null;

const fixed9 = firstWhere((e) => Number(e.fixedPinCount) === 9);
const multi = firstWhere((e) => !e.fixedPinCount && (e.commonPinCounts || []).length >= 5);

/* İki uçlu küçük bir proje: J1 (6 pin) — J2 (6 pin), 5. ve 6. pinlerde kablo. */
function projectWithWires() {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 6 });
  const b = HSchema.addConnector(s, { refDes: 'J2', pinCount: 6 });
  const pa = HSchema.signalPins(a), pb = HSchema.signalPins(b);
  pa[4].signal = 'RS422_TX+';
  pa[5].signal = 'RS422_TX-';
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: pa[4].id },
    endB: { kind: 'connector', refId: b.id, pinId: pb[4].id }
  });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: pa[5].id },
    endB: { kind: 'connector', refId: b.id, pinId: pb[5].id }
  });
  return { s, a, b };
}

console.log('\n=== fitFor: gerçek kütüphane kayıtları ===');

t('sabit kaviteli kayıt kendi sayısında exact', () => {
  ok(fixed9, 'fixedPinCount=9 olan yerleşik kayıt bulunamadı');
  eq(HConnectorFit.fitFor(fixed9, 9).fit, 'exact', fixed9.id);
});

t('sabit kaviteli kayıt başka sayıda mismatch', () => {
  eq(HConnectorFit.fitFor(fixed9, 10).fit, 'mismatch', fixed9.id);
  ok(/sabit 9/.test(HConnectorFit.fitFor(fixed9, 10).reason), 'gerekçe sabit kavite sayısını söylemiyor');
});

t('tipik listede yer alan sayı common', () => {
  ok(multi, 'çok sayılı yerleşik kayıt bulunamadı');
  const n = multi.commonPinCounts[2];
  eq(HConnectorFit.fitFor(multi, n).fit, 'common', multi.id + ' / ' + n);
});

t('tipik listenin ÇOK dışındaki sayı mismatch', () => {
  const hi = multi.commonPinCounts[multi.commonPinCounts.length - 1];
  eq(HConnectorFit.fitFor(multi, hi + 100).fit, 'mismatch');
});

t('tipik listenin ARASINDAKİ sayı range (mismatch DEĞİL)', () => {
  /* Kayıtlardaki liste "yaygın olanlar"dır, tam liste değil. Aradaki bir
   * değeri uyumsuz saymak, ailenin gerçekten ürettiği düzeni reddetmektir. */
  const d = byId('d38999-3-plug') || multi;
  const list = d.commonPinCounts;
  let mid = null;
  for (let n = list[0] + 1; n < list[list.length - 1]; n++) {
    if (list.indexOf(n) < 0) { mid = n; break; }
  }
  ok(mid != null, 'aralıkta boşluk bulunamadı');
  eq(HConnectorFit.fitFor(d, mid).fit, 'range', 'pin=' + mid);
});

t('tek elemanlı tipik liste, o sayıda exact', () => {
  /* Denetçinin "Bu Konektörü Kütüphaneye Ekle" düğmesi tam olarak böyle bir
   * kayıt üretir; kullanıcının az önce kaydettiği kayıt menünün başında
   * görünmelidir. */
  eq(HConnectorFit.fitFor({ name: 'Özel', commonPinCounts: [12] }, 12).fit, 'exact');
});

console.log('\n=== fitFor: EKSİK VERİ "uyumsuz" DEĞİLDİR ===');

[
  ['alan hiç yok', { name: 'Kullanıcı kaydı' }],
  ['boş dizi', { name: 'Kullanıcı kaydı', commonPinCounts: [] }],
  ['dizi değil', { name: 'Kullanıcı kaydı', commonPinCounts: 'bilinmiyor' }],
  ['null', { name: 'Kullanıcı kaydı', commonPinCounts: null }],
  ['sayı olmayan elemanlar', { name: 'Kullanıcı kaydı', commonPinCounts: ['', null] }]
].forEach(([label, entry]) => {
  t('pin sayısı bilgisi olmayan kayıt (' + label + ') -> unknown', () => {
    const r = HConnectorFit.fitFor(entry, 9);
    eq(r.fit, 'unknown', label);
    ok(r.fit !== 'mismatch', 'eksik veriden olumsuz karar çıkarılmış');
    ok(/GELMEZ/.test(r.reason), 'gerekçe "uyumsuz değil" demiyor: ' + r.reason);
  });
});

t('bozuk fixedPinCount kaydı kilitlemez', () => {
  eq(HConnectorFit.fitFor({ name: 'X', fixedPinCount: 'dokuz' }, 9).fit, 'unknown');
});

t('okunamayan kayıt / geçersiz pin sayısı unknown döner, çökmez', () => {
  eq(HConnectorFit.fitFor(null, 9).fit, 'unknown');
  eq(HConnectorFit.fitFor(undefined, 9).fit, 'unknown');
  eq(HConnectorFit.fitFor(fixed9, 0).fit, 'unknown');
  eq(HConnectorFit.fitFor(fixed9, 'abc').fit, 'unknown');
});

t('fitFor kaydı DEĞİŞTİRMEZ (saf)', () => {
  const before = JSON.stringify(ALL);
  ALL.forEach((e) => { HConnectorFit.fitFor(e, 9); HConnectorFit.fitFor(e, 37); });
  eq(JSON.stringify(ALL), before, 'kütüphane kayıtları kirletilmiş');
});

t('fitFor proje durumunu DEĞİŞTİRMEZ (saf)', () => {
  const { s } = projectWithWires();
  const before = JSON.stringify(s);
  ALL.forEach((e) => HConnectorFit.fitFor(e, 6));
  HConnectorFit.rankLibrary(ALL, 6);
  HConnectorFit.pinCountLimits(s.connectors[0], null);
  HConnectorFit.pinCountChange(s.connectors[0], 3, null, { state: s });
  eq(JSON.stringify(s), before, 'saf mantık modülü durumu değiştirmiş');
});

console.log('\n=== rankLibrary ===');

t('matching + other TOPLAMI girdi sayısına eşittir (kayıt kaybolmuyor)', () => {
  [1, 4, 9, 10, 37, 999].forEach((n) => {
    const r = HConnectorFit.rankLibrary(ALL, n);
    eq(r.matching.length + r.other.length, ALL.length, 'pin=' + n);
  });
});

t('okunamayan girdiler bile listede kalır', () => {
  const input = ALL.concat([null, 42, { name: 'Veri yok' }]);
  const r = HConnectorFit.rankLibrary(input, 9);
  eq(r.matching.length + r.other.length, input.length);
});

t('matching yalnızca exact+common, other bunları içermez', () => {
  const r = HConnectorFit.rankLibrary(ALL, 9);
  r.matching.forEach((e) => ok(e.fit === 'exact' || e.fit === 'common', e.id + ' -> ' + e.fit));
  r.other.forEach((e) => ok(e.fit !== 'exact' && e.fit !== 'common', e.id + ' -> ' + e.fit));
  ok(r.matching.length > 0, '9 pin için uyan kayıt bulunamadı');
});

t('her kayda fit ve reason iliştirilir (arayüz renklendirebilsin)', () => {
  const r = HConnectorFit.rankLibrary(ALL, 9);
  r.matching.concat(r.other).forEach((e) => {
    ok(HConnectorFit.FIT_ORDER.indexOf(e.fit) >= 0, 'bilinmeyen fit: ' + e.fit);
    ok(e.reason && e.reason.length > 5, e.id + ' gerekçesiz');
    ok(e.fitLabel, e.id + ' etiketsiz');
  });
});

t('exact kayıtlar common kayıtlardan önce gelir', () => {
  const r = HConnectorFit.rankLibrary(ALL, 9);
  let seenCommon = false;
  r.matching.forEach((e) => {
    if (e.fit === 'common') seenCommon = true;
    else if (e.fit === 'exact') ok(!seenCommon, 'exact kayıt common kayıttan sonra: ' + e.id);
  });
});

t('other içinde sıra range -> unknown -> mismatch', () => {
  const r = HConnectorFit.rankLibrary(ALL.concat([{ id: 'x', name: 'Veri yok' }]), 11);
  let last = -1;
  r.other.forEach((e) => {
    const rank = HConnectorFit.FIT_ORDER.indexOf(e.fit);
    ok(rank >= last, 'sıra bozuk: ' + e.fit + ' (' + e.id + ')');
    last = rank;
  });
});

t('pin sayısı bilgisi olmayan kayıt mismatch kayıtlardan ÖNDE durur', () => {
  const r = HConnectorFit.rankLibrary(ALL.concat([{ id: 'veriyok', name: 'Veri yok' }]), 9);
  const iUnknown = r.other.findIndex((e) => e.id === 'veriyok');
  const iFirstMismatch = r.other.findIndex((e) => e.fit === 'mismatch');
  ok(iUnknown >= 0, 'kayıt kaybolmuş');
  ok(iFirstMismatch < 0 || iUnknown < iFirstMismatch, 'bilinmeyen kayıt uyumsuzların arkasına atılmış');
});

t('rankLibrary yerleşik kayıt nesnelerini KİRLETMEZ', () => {
  HConnectorFit.rankLibrary(ALL, 9);
  ALL.forEach((e) => ok(e.fit === undefined, e.id + ' kaydına fit yazılmış'));
});

console.log('\n=== pinCountLimits ===');

t('sabit kaviteli kayıt: fixed=true ve min=max', () => {
  const l = HConnectorFit.pinCountLimits({ pins: [] }, fixed9);
  eq(l.fixed, true);
  eq(l.min, 9);
  eq(l.max, 9);
  ok(l.reason.length > 10, 'gerekçe yok');
  /* Kilit bir duvar değil: bağ koparılarak değiştirilebilmeli. */
  eq(l.hardMin, 1);
  eq(l.hardMax, 256);
});

t('tipik sayılar snap dizisi olarak verilir', () => {
  const l = HConnectorFit.pinCountLimits({ pins: [] }, multi);
  eq(l.fixed, false);
  eq(JSON.stringify(l.snap), JSON.stringify(multi.commonPinCounts.slice().sort((a, b) => a - b)));
});

t('kayıt yoksa şemanın sınırları ve gerekçe', () => {
  const l = HConnectorFit.pinCountLimits({ pins: [] }, null);
  eq(l.min, 1); eq(l.max, 256); eq(l.fixed, false);
  eq(JSON.stringify(l.snap), '[]');
  ok(l.reason.length > 10, 'gerekçe yok');
});

console.log('\n=== pinCountChange: veri kaybı ===');

t('kablolu pin silinecekse wiredLost DOLU gelir', () => {
  const { s, a } = projectWithWires();
  const r = HConnectorFit.pinCountChange(a, 4, null, { state: s });
  eq(r.allowed, true);
  eq(r.lostPins.length, 2, 'silinecek pin sayısı');
  eq(r.wiredKnown, true);
  eq(r.wiredLost.length, 2, 'kablolu pin sayısı');
  ok(/KABLO BAĞLI/.test(r.warning), 'uyarı kablodan söz etmiyor: ' + r.warning);
});

t('kablosuz pin siliniyorsa wiredLost boş, uyarı yine var', () => {
  const { s, a, b } = projectWithWires();
  /* Kabloları BAŞA taşı; silinecek kuyruk pinleri kablosuz kalsın. */
  s.wires = [];
  const pa = HSchema.signalPins(a), pb = HSchema.signalPins(b);
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: pa[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: pb[0].id }
  });
  const r = HConnectorFit.pinCountChange(a, 4, null, { state: s });
  eq(r.lostPins.length, 2);
  eq(r.wiredKnown, true);
  eq(r.wiredLost.length, 0);
  ok(r.warning && /silinecek/.test(r.warning), 'silme uyarısı yok');
});

t('artırmada kayıp yok, uyarı yok', () => {
  const { s, a } = projectWithWires();
  const r = HConnectorFit.pinCountChange(a, 12, null, { state: s });
  eq(r.lostPins.length, 0);
  eq(r.warning, null);
});

t('proje durumu verilmezse "kablo yok" DENMEZ (wiredKnown=false)', () => {
  /* "Baktım, kablo yok" ile "bakamadım" aynı şey değildir. */
  const { a } = projectWithWires();
  const r = HConnectorFit.pinCountChange(a, 4, null, {});
  eq(r.wiredKnown, false);
  eq(r.wiredLost.length, 0);
  ok(/DENETLENEMEDİ/.test(r.warning), 'denetlenemediği söylenmiyor: ' + r.warning);
});

t('sınır dışı değer allowed=false ve gerekçe', () => {
  const { s, a } = projectWithWires();
  eq(HConnectorFit.pinCountChange(a, 0, null, { state: s }).allowed, false);
  eq(HConnectorFit.pinCountChange(a, 500, null, { state: s }).allowed, false);
  ok(HConnectorFit.pinCountChange(a, 500, null, { state: s }).warning);
});

console.log('\n=== pinCountChange: kütüphane bağı ===');

t('kayıt uyuyorsa detach=false', () => {
  const { s, a } = projectWithWires();
  HLibrary.applyToConnector(a, multi);
  const n = multi.commonPinCounts.find((x) => x >= 2);
  const r = HConnectorFit.pinCountChange(a, n, multi, { state: s, });
  eq(r.fit, 'common');
  eq(r.detach, false);
  eq(r.clearedFields.length, 0);
});

t('kayıt uymuyorsa detach=true', () => {
  const { s, a } = projectWithWires();
  a.libraryId = fixed9.id;
  const r = HConnectorFit.pinCountChange(a, 10, fixed9, { state: s });
  eq(r.fit, 'mismatch');
  eq(r.detach, true);
  ok(r.clearedFields.length > 0, 'temizlenecek alan listelenmemiş');
});

t('pin sayısı bilgisi olmayan kayıt bağı KOPARTMAZ', () => {
  /* Bu paketin duruşunun bağ tarafındaki karşılığı: susan kayıt cezalandırılmaz. */
  const { s, a } = projectWithWires();
  a.libraryId = 'user_x';
  const r = HConnectorFit.pinCountChange(a, 40, { id: 'user_x', name: 'Veri yok' }, { state: s });
  eq(r.fit, 'unknown');
  eq(r.detach, false);
});

t('range (aile destekliyor) bağı KOPARTMAZ', () => {
  const { s, a } = projectWithWires();
  const d = byId('d38999-3-plug') || multi;
  a.libraryId = d.id;
  const list = d.commonPinCounts;
  let mid = null;
  for (let n = list[0] + 1; n < list[list.length - 1]; n++) if (list.indexOf(n) < 0) { mid = n; break; }
  const r = HConnectorFit.pinCountChange(a, mid, d, { state: s });
  eq(r.fit, 'range');
  eq(r.detach, false);
});

t('kütüphane bağı yoksa hiçbir şey kopmaz', () => {
  const { s, a } = projectWithWires();
  const r = HConnectorFit.pinCountChange(a, 10, null, { state: s });
  eq(r.detach, false);
  eq(r.clearedFields.length, 0);
});

console.log('\n=== setPinCount: uygulama ===');

t('artırma numaralandırma şemasını bozmaz (alphaMil)', () => {
  const { s, a } = projectWithWires();
  a.numbering.scheme = 'alphaMil';
  sandbox.HNumbering.applyToConnector(a);
  const before = HSchema.signalPins(a).map((p) => p.num);
  eq(before.join(','), 'A,B,C,D,E,F');
  const r = HSchema.setPinCount(s, a, 9);
  eq(r.ok, true);
  const after = HSchema.signalPins(a).map((p) => p.num);
  eq(after.join(','), 'A,B,C,D,E,F,G,H,J', 'MIL harf dizisi (I atlanır) bozulmuş');
});

t('artırma mevcut pinlerin ELLE düzenlenmiş etiketlerini ezmez', () => {
  const { s, a } = projectWithWires();
  const p = HSchema.signalPins(a);
  p[0].num = 'PWR';
  p[1].signal = '28V_RTN';
  HSchema.setPinCount(s, a, 8);
  const after = HSchema.signalPins(a);
  eq(after[0].num, 'PWR', 'elle girilen etiket ezilmiş');
  eq(after[1].signal, '28V_RTN', 'sinyal adı ezilmiş');
  eq(after.length, 8);
});

t('azaltma SONDAN siler', () => {
  const { s, a } = projectWithWires();
  const before = HSchema.signalPins(a).map((p) => p.id);
  const r = HSchema.setPinCount(s, a, 3, { wires: 'delete' });
  eq(r.ok, true);
  const after = HSchema.signalPins(a).map((p) => p.id);
  eq(after.join(','), before.slice(0, 3).join(','), 'baştan ya da ortadan silinmiş');
  eq(HSchema.signalPins(a).map((p, i) => p.index).join(','), '0,1,2', 'index yeniden sıralanmamış');
});

t('kablolu pin varken ONAYSIZ hiçbir şey değişmez', () => {
  const { s, a } = projectWithWires();
  const snap = JSON.stringify(s);
  const r = HSchema.setPinCount(s, a, 4);
  eq(r.ok, false);
  eq(r.needsConfirm, true);
  eq(JSON.stringify(s), snap, 'onay istenmesine rağmen durum değişmiş');
  ok(/kablo bağlı/.test(r.warning), r.warning);
});

t('onay verilince kablolar da silinir', () => {
  const { s, a } = projectWithWires();
  eq(s.wires.length, 2);
  const r = HSchema.setPinCount(s, a, 4, { wires: 'delete' });
  eq(r.ok, true);
  eq(r.removedWires.length, 2);
  eq(s.wires.length, 0, 'kablolar silinmemiş');
});

t('wires:keep kabloları bırakır ve bunu RAPORLAR', () => {
  const { s, a } = projectWithWires();
  const r = HSchema.setPinCount(s, a, 4, { wires: 'keep' });
  eq(r.ok, true);
  eq(s.wires.length, 2, 'kablolar silinmiş');
  eq(r.danglingWires.length, 2, 'uçsuz kalan kablolar raporlanmamış');
});

t('gövde (SH) pini sayıya dahil değildir ve silinmez', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J9', pinCount: 5 });
  HSchema.attachShellPin(c);
  eq(!!HSchema.shellPin(c), true);
  HSchema.setPinCount(s, c, 2);
  eq(HSchema.signalPins(c).length, 2);
  eq(!!HSchema.shellPin(c), true, 'gövde pini silinmiş');
});

console.log('\n=== setPinCount: bağ koptuğunda ne silinir, ne kalır ===');

/* Kütüphaneden gelmiş, alanları doldurulmuş, kablolu bir konektör. */
function linkedProject() {
  const { s, a, b } = projectWithWires();
  HLibrary.applyToConnector(a, fixed9);
  HSchema.setPinCount(s, a, 9, { wires: 'delete', detach: false });
  a.partNumber = 'DA-9P-K87';           // kullanıcı somut numarayı yazmış
  a.ehsimStockNo = 'EHS-00123';
  a.shell.size = '9';
  a.name = 'Sensör Arayüzü';
  a.massG = 12.5;
  const pins = HSchema.signalPins(a);
  pins[0].num = 'PWR';
  pins[0].signal = '28V';
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: pins[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id }
  });
  return { s, a, b };
}

t('detach parça numarasını ve kütüphane bağını TEMİZLER', () => {
  /* BAYAT NUMARA BOŞ ALANDAN TEHLİKELİDİR: core/derive.js onu malzeme
   * listesine yazar, listeden sipariş verilir. */
  const { s, a } = linkedProject();
  const r = HSchema.setPinCount(s, a, 10);
  eq(r.ok, true);
  eq(r.detached, true, 'bağ kopmamış');
  eq(a.libraryId, '', 'libraryId temizlenmemiş');
  eq(a.partNumber, '', 'BAYAT parça numarası konektörde kalmış');
  eq(a.ehsimStockNo, '', 'bayat stok numarası kalmış');
  eq(a.shell.size, '', 'bayat kabuk boyutu kalmış');
});

t('detach kullanıcının İŞİNİ korur (etiket, sinyal, kablo, ad)', () => {
  const { s, a } = linkedProject();
  const wiresBefore = s.wires.length;
  const refDes = a.refDes;
  HSchema.setPinCount(s, a, 10);
  const pins = HSchema.signalPins(a);
  eq(pins[0].num, 'PWR', 'elle girilen pin etiketi silinmiş');
  eq(pins[0].signal, '28V', 'sinyal adı silinmiş');
  eq(s.wires.length, wiresBefore, 'kablo silinmiş');
  eq(a.refDes, refDes, 'Ref Des silinmiş');
  eq(a.name, 'Sensör Arayüzü', 'ad silinmiş');
  eq(a.massG, 12.5, 'kütle silinmiş');
  ok(a.faceLayout, 'yüz yerleşimi silinmiş (yüz diyagramı çizilemez olur)');
  ok(a.symbol, 'sembol silinmiş');
});

t('clearedFields GERÇEKTEN temizlenen alanları listeler', () => {
  /* Liste ile gerçek durum ayrışırsa arayüz olmayan bir kaybı bildirir
   * (ya da olan bir kaybı gizler). */
  const { s, a } = linkedProject();
  const before = JSON.parse(JSON.stringify(a));
  const r = HSchema.setPinCount(s, a, 10);
  ok(r.clearedFields.length >= 3, 'liste eksik: ' + JSON.stringify(r.clearedFields));

  /* Sayı alanları da (massG) denetime giriyor; 0 ile boşu karıştırmayan,
     null-güvenli bir okuyucu şart. */
  const read = (o, key) => key.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
  const asText = (v) => (v == null ? '' : String(v).trim());

  /* 1) Listelenen her alan gerçekten boşaldı ve ÖNCESİNDE doluydu. */
  r.clearedFields.forEach((f) => {
    ok(f.tr && f.tr.length, f.key + ' için Türkçe ad yok');
    ok(asText(read(before, f.key)) !== '', f.key + ' zaten boştu, listeye girmemeliydi');
    eq(asText(read(a, f.key)), '', f.key + ' listelendiği hâlde temizlenmemiş');
  });

  /* 2) Listelenmediği hâlde boşalan bir alan YOK (sessiz kayıp). */
  const listed = r.clearedFields.map((f) => f.key);
  ['partNumber', 'ehsimStockNo', 'libraryId', 'name', 'refDes', 'manufacturer',
    'family', 'symbol', 'faceLayout', 'gender', 'mountType', 'massG',
    'shell.size', 'shell.style'].forEach((k) => {
    if (listed.indexOf(k) >= 0) return;
    if (asText(read(before, k)) !== '' && asText(read(a, k)) === '') {
      throw new Error(k + ' listelenmeden temizlenmiş (sessiz kayıp)');
    }
  });
});

t('detach, kullanıcının ELLE girdiği gövde stilini silmez', () => {
  const { s, a } = linkedProject();
  a.shell.style = 'Kendi yazdığım stil';
  HSchema.setPinCount(s, a, 10);
  eq(a.shell.style, 'Kendi yazdığım stil', 'kullanıcının yazdığı alan silinmiş');
});

/* ---- Kütle: kayıttan geldiyse bayattır, kullanıcı girdiyse onundur ----
 *
 * Kütle alanı `partNumber` ile `shell.style` arasında duruyor: kayıttan
 * geldiyse 9 kaviteli parçanın ağırlığıdır ve 10 pinli hâlde core/mass.js
 * dökümünü sessizce yanlışlar; kullanıcı kendi tartıp girdiyse onun işidir.
 * Ayrım, shell.style ile AYNI ölçüde yapılır: değer hâlâ kaydınkine eşit mi?
 *
 * Kayıt burada ELDE kuruluyor çünkü data/library.js'te `massG` taşıyan
 * yerleşik kayıt HENÜZ yok (alan ve applyToConnector yolu var, değerler değil);
 * teste sabit bir kaydın veri durumuna bağlanmak paketi o değerler eklendiğinde
 * ya da eklenmediğinde kırardı. */
function massProject(entryMassG, userMassG) {
  const { s, a, b } = projectWithWires();
  const entry = {
    id: 'test_mass_' + (entryMassG == null ? 'yok' : entryMassG),
    name: 'Kütleli Test Kaydı', family: 'Test',
    fixedPinCount: 9, commonPinCounts: [9]
  };
  if (entryMassG != null) entry.massG = entryMassG;
  HLibrary.applyToConnector(a, entry);
  HSchema.setPinCount(s, a, 9, { wires: 'delete', detach: false });
  if (userMassG !== undefined) a.massG = userMassG;
  return { s, a, b, entry };
}

t('kütle KAYITTAN gelmişse detach onu temizler ve LİSTELER', () => {
  const { s, a, entry } = massProject(45);
  eq(a.massG, 45, 'kayıttaki kütle konektöre yazılmamış');
  const r = HSchema.setPinCount(s, a, 10, { entry: entry });
  eq(r.detached, true);
  eq(a.massG, null, 'bayat kütle konektörde kalmış (kütle dökümüne girer)');
  ok(r.clearedFields.some((f) => f.key === 'massG'),
    'kütle temizlendi ama clearedFields listesinde yok (sessiz kayıp)');
});

t('kütle boş metne değil null\'a çekilir (BİLİNMİYOR, sıfır DEĞİL)', () => {
  /* core/mass.js null'ı "bilinmiyor" sayar ve toplama katmaz; '' ya da 0
   * yazmak "bu parça ağırlıksız" demek olurdu ve toplam sessizce küçülürdü. */
  const { s, a, entry } = massProject(45);
  HSchema.setPinCount(s, a, 10, { entry: entry });
  eq(a.massG, null);
  ok(a.massG !== '' && a.massG !== 0, 'kütle 0 ya da boş metne çekilmiş');
});

t('kullanıcının ELLE girdiği kütle detach\'te KORUNUR', () => {
  /* shell.style testinin ikizi: kayıttakinden farklı değer, kullanıcının
   * kendi tartımıdır; pin sayısına dokunmak onu yok etmemelidir. */
  const { s, a, entry } = massProject(45, 61.2);
  const r = HSchema.setPinCount(s, a, 10, { entry: entry });
  eq(r.detached, true);
  eq(a.massG, 61.2, 'kullanıcının tarttığı kütle silinmiş');
  ok(!r.clearedFields.some((f) => f.key === 'massG'), 'korunan alan silinmiş gibi listelenmiş');
});

t('kayıtta kütle YOKKEN konektördeki değer korunur', () => {
  const { s, a, entry } = massProject(null, 12.5);
  const r = HSchema.setPinCount(s, a, 10, { entry: entry });
  eq(r.detached, true);
  eq(a.massG, 12.5, 'kayıt bilmiyorken konektörün kütlesi silinmiş');
  ok(!r.clearedFields.some((f) => f.key === 'massG'));
});

t('uyan pin sayısında bağ ve parça numarası DURUR', () => {
  const { s, a } = linkedProject();
  const r = HSchema.setPinCount(s, a, 9, { wires: 'delete' });
  eq(r.detached, false);
  eq(a.partNumber, 'DA-9P-K87');
  ok(a.libraryId, 'bağ sebepsiz kopmuş');
});

console.log('\n=== Geri alma: TEK adım ===');

t('tek Ctrl+Z hem pin sayısını hem parça numarasını geri getirir', () => {
  const { s, a } = linkedProject();
  let cur = s;
  HHistory.init({ getState: () => cur, applyState: (n) => { cur = n; } });

  const before = { pins: HSchema.signalPins(a).length, pn: a.partNumber, lib: a.libraryId };
  const r = HSchema.setPinCount(cur, HSchema.findConnector(cur, a.id), 10);
  eq(r.detached, true);
  /* Çağıran taraf düzenleme BİTTİKTEN sonra TEK anlık görüntü alır
     (app.js onChange deseni). */
  HHistory.commit('pin-sayisi');

  eq(HHistory.canUndo(), true);
  HHistory.undo();
  const back = HSchema.findConnector(cur, a.id);
  eq(HSchema.signalPins(back).length, before.pins, 'pin sayısı geri gelmemiş');
  eq(back.partNumber, before.pn, 'parça numarası geri gelmemiş');
  eq(back.libraryId, before.lib, 'kütüphane bağı geri gelmemiş');
  eq(HHistory.canUndo(), false, 'işlem tek adım değil, birden fazla adım üretmiş');
});

console.log('\n=== Döngü kapanıyor: değiştir -> kütüphanede yok -> ekle -> bağlı ===');

t('bağ koptuktan sonra konektör bağsızdır (ekleme düğmesi görünür)', () => {
  const { s, a } = linkedProject();
  HSchema.setPinCount(s, a, 10);
  ok(!a.libraryId, 'libraryId dolu kaldığı için "Kütüphaneye Ekle" düğmesi çıkmaz');
});

t('yeni kayıt YENİ pin sayısını taşır ve konektör ona bağlanır', () => {
  const { s, a } = linkedProject();
  HSchema.setPinCount(s, a, 10);
  a.partNumber = 'DA-10P-YENI';
  /* ui/inspector.js connectorToLibraryEntry ile AYNI alanlar. */
  const added = HLibrary.addCustom({
    name: a.name || 'Konektör',
    family: a.family || a.name,
    partPattern: a.partNumber,
    symbol: a.symbol, faceLayout: a.faceLayout, gender: a.gender,
    commonPinCounts: [HSchema.signalPins(a).length]
  });
  ok(added, 'kayıt eklenmedi');
  eq(added.commonPinCounts[0], 10, 'kayıt eski pin sayısını taşıyor');
  a.libraryId = added.id;
  ok(HLibrary.findById(a.libraryId), 'kayıt kütüphanede bulunamıyor');
  eq(HConnectorFit.fitFor(added, 10).fit, 'exact', 'yeni kayıt kendi pin sayısında exact değil');
  eq(HConnectorFit.pinCountChange(a, 10, added, { state: s }).detach, false, 'yeni kayıt hemen kopuyor');
  const r = HConnectorFit.rankLibrary(HLibrary.all(), 10);
  eq(r.matching[0].fit, 'exact', 'yeni kayıt menünün başında değil');
});

console.log('\n=== Arayüz bağlantısı ===');

t('ui/inspector.js pin sayısını setPinCount üzerinden değiştirir', () => {
  const js = fs.readFileSync(path.join(R, 'ui', 'inspector.js'), 'utf8');
  ok(js.indexOf('HSchema.setPinCount') >= 0, 'setPinCount çağrılmıyor');
  /* İkinci bir yol açılırsa veri kaybı kapısı atlanabilir. Yorumlar sayıma
   * girmesin diye önce ayıklanır. */
  const code = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  eq(code.split('HSchema.resizeConnectorPins').length - 1, 0,
    'denetçi hâlâ doğrudan resizeConnectorPins çağırıyor (kapı atlanıyor)');
});

t('denetçi kütüphaneye eklerken konektörü kayda BAĞLAR', () => {
  const js = fs.readFileSync(path.join(R, 'ui', 'inspector.js'), 'utf8');
  ok(/conn\.libraryId\s*=\s*added\.id/.test(js), 'eklenen kayda bağlanmıyor');
  ok(/commonPinCounts:\s*\[HSchema\.signalPins\(conn\)\.length\]/.test(js),
    'üretilen kayıt konektörün o anki pin sayısını taşımıyor');
});

console.log('\n=== Terminal tipi: ekran sonlandırıcı ===');

t('shield-term tipi TERMINAL_TYPES içinde var', () => {
  const def = HSchema.TERMINAL_TYPES.find((x) => x.id === 'shield-term');
  ok(def, 'ekran sonlandırıcı tipi eklenmemiş');
  ok(/MIL-S-83519/.test(def.tr), 'Türkçe ad standardı söylemiyor');
});

t('shield-term GERÇEKTEN bir sembole çözülür (sessiz varsayılana düşmez)', () => {
  /* symbolForTerminal eşleşme bulamazsa 'open-end' döndürür ve kanvasa
   * yanlış şekil çizilir; hiçbir yerde hata görünmez. */
  const sym = sandbox.HSymbols.symbolForTerminal('shield-term');
  ok(sym && sym !== 'open-end', 'sembol varsayılana düşmüş: ' + sym);
  eq(sym, 'shield-terminator');
  ok(sandbox.HSymbols.SYMBOLS[sym], 'sembol SYMBOLS içinde tanımlı değil');
});

t('ekran sonlandırıcı, ek manşonunun YANINDA listeleniyor', () => {
  /* Liste kullanıcıya bu sırayla gösteriliyor; manşon tipleri bir arada
   * durmazsa açılır menüdeki gruplama anlamını yitirir. */
  const ids = HSchema.TERMINAL_TYPES.map((x) => x.id);
  eq(ids[ids.indexOf('shield-term') - 1], 'butt', 'ek manşonunun yanında değil');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata');
process.exit(fail ? 1 : 0);

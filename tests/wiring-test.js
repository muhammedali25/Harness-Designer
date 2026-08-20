/* Elektriksel bağlantı şeması (wiring diagram) testleri
 *
 * Bildirilen hata: şema tek bir "ana konektör" seçiyor, yalnızca ona değen
 * kabloları çiziyor, kalanları "DİĞER BAĞLANTILAR" başlığı altında düz metin
 * satırı olarak listeliyordu — örnek projede 11 kablonun 6'sı şemaya hiç
 * girmiyordu.
 *
 * v2.6.x modeli: kablolar bağlandıkları varlık çiftine göre bloklara ayrılır
 * ve her kablo TAM OLARAK bir satır (from-to merdiveni) üretir. Bu paket hem
 * kapsamı (hiçbir kablo düşmüyor, hiçbiri iki kez çizilmiyor) hem de yerleşim
 * sağlığını (çakışma, taşma, NaN) doğrular.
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
  'data/wirespec.js', 'core/migrate.js', 'core/derive.js', 'core/demo.js',
  'render/wiredrawing.js'].forEach(load);

const { HSchema, HColors, HDemo, HMigrate, HWireDrawing } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* --------- çizim çözümleme yardımcıları --------- */

/* Çizilen kablo hatlarının kimlikleri (her satır bir <g data-wire="..."> ) */
function drawnWireIds(svg) {
  return (svg.match(/data-wire="([^"]+)"/g) || []).map((s) => s.slice(11, -1));
}
/* Balon konumları — satırların gerçek yerleşimi */
function balloons(svg) {
  const re = /<circle cx="([-\d.]+)" cy="([-\d.]+)" r="([\d.]+)" class="wd-balloon"/g;
  const out = [];
  let m;
  while ((m = re.exec(svg))) out.push({ x: parseFloat(m[1]), y: parseFloat(m[2]), r: parseFloat(m[3]) });
  return out;
}
function balloonNumbers(svg) {
  return (svg.match(/class="wd-balloon-text">(\d+)</g) || []).map((s) => parseInt(s.replace(/\D/g, ''), 10));
}
function viewBox(svg) {
  const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  if (!m) throw new Error('viewBox bulunamadı');
  return { w: parseFloat(m[1]), h: parseFloat(m[2]) };
}
/* Blok başlıkları — "J1 · ADC Ünitesi  →  J2 · Sensör Modülü" */
function blockHeads(svg) {
  return (svg.match(/class="wd-block-head">([^<]*)</g) || []).map((s) => s.replace(/^[^>]*>/, '').slice(0, -1));
}

/* Büyük proje üreteci (ölçek testi) */
function bigState(connCount, wireCount) {
  const s = HSchema.createEmpty();
  const conns = [];
  for (let i = 0; i < connCount; i++) conns.push(HSchema.addConnector(s, { refDes: 'J' + (i + 1), pinCount: 12 }));
  const palette = ['BK', 'RD', 'WH', 'GN', 'BU', 'YE', { base: 'WH', stripe: 'BU' }];
  for (let i = 0; i < wireCount; i++) {
    const a = conns[i % connCount];
    const b = conns[(i + 1 + (i % 3)) % connCount];
    const pa = HSchema.signalPins(a)[i % 12];
    const pb = HSchema.signalPins(b)[(i + 5) % 12];
    HSchema.addWire(s, {
      endA: { kind: 'connector', refId: a.id, pinId: pa.id },
      endB: { kind: 'connector', refId: b.id, pinId: pb.id },
      awg: '22', color: palette[i % palette.length], lengthMm: 100 + i,
      shielded: i % 7 === 0, twisted: i % 5 === 0
    });
  }
  return s;
}

/* ================= Kapsam (bildirilen hata) ================= */
console.log('\n=== Kapsam: her kablo şemada ===');
const demo = HDemo.build();
const svg = HWireDrawing.buildSvg(demo);

t('örnek projede 11 kablo var (test ön koşulu)', () => {
  ok(demo.wires.length >= 11, 'örnek proje kablo sayısı beklenenden az: ' + demo.wires.length);
});
t('çizilen hat sayısı kablo sayısına eşit', () => {
  eq(drawnWireIds(svg).length, demo.wires.length, 'çizilen hat sayısı');
});
t('her kablo tam olarak bir kez çizilir', () => {
  const ids = drawnWireIds(svg);
  eq(new Set(ids).size, ids.length, 'aynı kablo birden fazla kez çizilmiş');
  demo.wires.forEach((w) => ok(ids.indexOf(w.id) >= 0, w.id + ' şemada yok'));
});
t('"DİĞER BAĞLANTILAR" metin listesi kaçış yolu kalmadı', () => {
  ok(!/DİĞER BAĞLANTILAR/i.test(svg), 'metin listesi hâlâ var');
});
t('balon numaraları bağlantı listesi sırasıyla birebir', () => {
  const nums = balloonNumbers(svg).slice().sort((a, b) => a - b);
  eq(nums.length, demo.wires.length, 'balon sayısı');
  demo.wires.forEach((w, i) => eq(nums[i], i + 1, (i + 1) + '. balon'));
});
t('ana konektöre değmeyen kablolar da şemada (SP1→J3, GND1→E1, D1→J3, BP1→D1)', () => {
  const heads = blockHeads(svg).join(' | ');
  ['SP1', 'GND1', 'E1', 'D1', 'BP1', 'J3'].forEach((r) => {
    ok(new RegExp('(^|[^A-Z0-9])' + r + '([^A-Z0-9]|$)').test(heads), r + ' hiçbir blok başlığında yok');
  });
  /* J1'e değmeyen kabloların hepsi çizilmiş olmalı */
  const ids = drawnWireIds(svg);
  const j1 = demo.connectors.find((c) => c.refDes === 'J1');
  const off = demo.wires.filter((w) =>
    !(w.endA.kind === 'connector' && w.endA.refId === j1.id) &&
    !(w.endB.kind === 'connector' && w.endB.refId === j1.id));
  ok(off.length >= 5, 'ön koşul: J1 dışı kablo yok');
  off.forEach((w) => ok(ids.indexOf(w.id) >= 0, 'J1 dışı kablo şemada yok: ' + w.id));
});

/* ================= Hat bilgileri ================= */
console.log('\n=== Hat üstündeki bilgiler ===');
t('her kablonun net adı çıktıda geçiyor', () => {
  demo.wires.forEach((w) => {
    const net = HSchema.computeWireLabel(demo, w);
    ok(svg.indexOf(net) >= 0, 'net adı yok: ' + net);
  });
});
t('her kablonun AWG değeri çıktıda geçiyor', () => {
  demo.wires.forEach((w) => {
    const awg = HSchema.wireAwg(demo, w);
    ok(svg.indexOf('AWG' + awg) >= 0, 'AWG yok: AWG' + awg);
  });
});
t('her kablonun renk kodu çıktıda geçiyor', () => {
  demo.wires.forEach((w) => {
    const code = HColors.codeLabel(HSchema.wireColor(demo, w));
    ok(!code || svg.indexOf('>' + code) >= 0 || svg.indexOf(code + '<') >= 0, 'renk kodu yok: ' + code);
  });
});
t('her kablo gerçek renginde çizilir', () => {
  demo.wires.forEach((w) => {
    const c = HSchema.wireColor(demo, w);
    if (!c.base) return;
    ok(svg.indexOf('stroke="' + HColors.hexOf(c.base) + '"') >= 0, 'renk hattı yok: ' + c.base);
  });
});
t('uzunluklar hatlarda yazıyor', () => {
  demo.wires.forEach((w) => {
    if (!w.lengthMm) return;
    ok(svg.indexOf(w.lengthMm + ' mm') >= 0, 'uzunluk yok: ' + w.lengthMm);
  });
});
t('ekranlı kabloda ekran göstergesi var', () => {
  ok(/class="wd-shield"/.test(svg), 'ekran çizgisi yok');
});
t('bükümlü kabloda büküm göstergesi var', () => {
  ok(/class="wd-twist"/.test(svg), 'büküm dalgası yok');
});
t('şeritli kablo çift renkli çizilir (WH/BU)', () => {
  ok(/class="wd-line-stripe"/.test(svg), 'şerit çizgisi yok');
});
t('serbest uç ve demet noktaları sembolle gösterilir', () => {
  ok(/class="wd-term"/.test(svg), 'terminal sembolü yok');
  ok(/class="wd-node-dot"|wd-line" \/><line/.test(svg), 'nokta sembolü yok');
});

/* ================= Gövde (shell) pini ================= */
console.log('\n=== Gövde (SH) pini ===');
t('gövde pinine bağlı kablo şemada', () => {
  const shellWire = demo.wires.find((w) => [w.endA, w.endB].some((e) => {
    const p = HSchema.findPin(demo, e.kind, e.refId, e.pinId);
    return p && p.isShell;
  }));
  ok(shellWire, 'ön koşul: örnek projede gövde kablosu yok');
  ok(drawnWireIds(svg).indexOf(shellWire.id) >= 0, 'gövde kablosu şemada yok');
});
t('gövde pin hücresi SH etiketli ve işaretli', () => {
  ok(/class="wd-pin">SH</.test(svg), 'SH pin etiketi yok');
  ok(/wd-cell wd-cell-shell/.test(svg), 'gövde hücresi işaretlenmemiş');
});

/* ================= Yerleşim sağlığı ================= */
console.log('\n=== Yerleşim sağlığı ===');
t('çizimde NaN veya undefined yok', () => {
  ok(!/NaN|undefined/.test(svg), 'çizimde NaN veya undefined var');
});
t('içerik viewBox dışına taşmıyor', () => {
  const vb = viewBox(svg);
  balloons(svg).forEach((b) => {
    ok(b.x + b.r <= vb.w, 'balon sağa taşıyor: ' + b.x);
    ok(b.x - b.r >= 0, 'balon sola taşıyor: ' + b.x);
    ok(b.y + b.r <= vb.h, 'balon aşağı taşıyor: ' + b.y);
    ok(b.y - b.r >= 0, 'balon yukarı taşıyor: ' + b.y);
  });
});
t('aynı sütundaki satırlar üst üste binmiyor', () => {
  const byCol = {};
  balloons(svg).forEach((b) => { (byCol[b.x] = byCol[b.x] || []).push(b.y); });
  Object.keys(byCol).forEach((x) => {
    const ys = byCol[x].slice().sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) {
      ok(ys[i] - ys[i - 1] >= 20, 'satırlar çok yakın: ' + ys[i - 1] + ' / ' + ys[i]);
    }
  });
});
t('hiçbir koordinat viewBox\'ı aşmıyor', () => {
  const vb = viewBox(svg);
  let m;
  const ry = / (?:y|cy|y1|y2)="([-\d.]+)"/g;
  while ((m = ry.exec(svg))) ok(parseFloat(m[1]) <= vb.h, 'y taşıyor: ' + m[1] + ' > ' + vb.h);
  const rx = / (?:x|cx|x1|x2)="([-\d.]+)"/g;
  while ((m = rx.exec(svg))) ok(parseFloat(m[1]) <= vb.w, 'x taşıyor: ' + m[1] + ' > ' + vb.w);
});
t('sayfa oranı baskı için makul (1.5 – 4.0)', () => {
  const vb = viewBox(svg);
  const r = vb.w / vb.h;
  ok(r > 1.5 && r < 4.0, 'oran = ' + r.toFixed(2));
});
t('alt not toplam kablo sayısını bildiriyor', () => {
  ok(svg.indexOf(demo.wires.length + ' kablonun tamamı') >= 0, 'kapsam notu yok');
});

/* ================= Sınır durumları ================= */
console.log('\n=== Sınır durumları ===');
t('boş proje çökmez', () => {
  const s = HWireDrawing.buildSvg(HSchema.createEmpty());
  eq(s.indexOf('<svg'), 0);
  eq(drawnWireIds(s).length, 0);
  ok(!/NaN|undefined/.test(s));
});
t('state hiç verilmezse çökmez', () => {
  const s = HWireDrawing.buildSvg();
  eq(s.indexOf('<svg'), 0);
  ok(!/NaN|undefined/.test(s));
});
t('tek kablolu proje', () => {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  const b = HSchema.addConnector(s, { refDes: 'J2', pinCount: 1 });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id },
    color: 'RD', awg: '20', lengthMm: 300
  });
  const out = HWireDrawing.buildSvg(s);
  eq(drawnWireIds(out).length, 1);
  ok(!/NaN|undefined/.test(out));
  ok(out.indexOf('300 mm') >= 0, 'uzunluk yok');
});
t('kopuk demet (birbirine bağlı olmayan iki grup) tamamen çizilir', () => {
  const s = HDemo.build();
  const a = HSchema.addConnector(s, { refDes: 'JA', pinCount: 2 });
  const b = HSchema.addConnector(s, { refDes: 'JB', pinCount: 2 });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[0].id },
    color: 'GN', awg: '18', lengthMm: 500
  });
  const out = HWireDrawing.buildSvg(s);
  eq(drawnWireIds(out).length, s.wires.length, 'kopuk demetin kablosu düşmüş');
  ok(/JA/.test(out) && /JB/.test(out), 'ikinci demet başlığı yok');
  ok(!/NaN|undefined/.test(out));
});
t('taşınmış v1 projesi çizilebilir', () => {
  const v1 = {
    connectors: [
      { id: 'c1', refDes: 'J1', gender: 'Erkek (Pin)', symbol: 'dsub', x: 0, y: 0, pinCount: 2, pins: [{ id: 'p1', num: 1 }, { id: 'p2', num: 2 }] },
      { id: 'c2', refDes: 'J2', gender: 'Disi (Socket)', symbol: 'dsub', x: 500, y: 0, pinCount: 2, pins: [{ id: 'p3', num: 1 }, { id: 'p4', num: 2 }] }
    ],
    looseEnds: [{ id: 'l1', refDes: 'FE1', terminationType: 'Ring Terminal', x: 200, y: 300 }],
    wires: [
      { id: 'w1', endA: { kind: 'connector', refId: 'c1', pinId: 'p1' }, endB: { kind: 'connector', refId: 'c2', pinId: 'p3' }, lengthMm: 400 },
      { id: 'w2', endA: { kind: 'connector', refId: 'c1', pinId: 'p2' }, endB: { kind: 'looseEnd', refId: 'l1' }, lengthMm: 150 }
    ]
  };
  const m = HMigrate.migrate(v1);
  const out = HWireDrawing.buildSvg(m);
  eq(drawnWireIds(out).length, 2);
  ok(!/NaN|undefined/.test(out));
});
t('aynı konektör içi köprü kablo çizilir', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 3 });
  const p = HSchema.signalPins(c);
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.id, pinId: p[0].id },
    endB: { kind: 'connector', refId: c.id, pinId: p[1].id }, color: 'BK', awg: '22', lengthMm: 50
  });
  const out = HWireDrawing.buildSvg(s);
  eq(drawnWireIds(out).length, 1);
  ok(!/NaN|undefined/.test(out));
});
t('uzunluk metin olarak gelse de yazılır (eski dosya)', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const e = HSchema.addTerminal(s, { refDes: 'E1', type: 'ring' });
  const w = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.id, pinId: HSchema.signalPins(c)[0].id },
    endB: { kind: 'terminal', refId: e.id }, color: 'BK', awg: '22'
  });
  w.lengthMm = '275';
  const out = HWireDrawing.buildSvg(s);
  ok(out.indexOf('275 mm') >= 0, 'metin uzunluk yazılmamış');
  ok(!/NaN|undefined/.test(out));
});
t('silinmiş uca bağlı bozuk kablo çökmez', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.id, pinId: HSchema.signalPins(c)[0].id },
    endB: { kind: 'connector', refId: 'yok', pinId: 'yok' }, color: 'BK', awg: '22', lengthMm: 100
  });
  const out = HWireDrawing.buildSvg(s);
  eq(drawnWireIds(out).length, 1);
  ok(!/NaN|undefined/.test(out));
});
t('her tip terminal ve demet noktası çizilebilir', () => {
  const s = HSchema.createEmpty();
  const hub = HSchema.addConnector(s, { refDes: 'HUB', pinCount: HSchema.TERMINAL_TYPES.length + HSchema.NODE_TYPES.length });
  const pins = HSchema.signalPins(hub);
  let i = 0;
  HSchema.TERMINAL_TYPES.forEach((tt) => {
    const term = HSchema.addTerminal(s, { refDes: 'E' + i, type: tt.id });
    HSchema.addWire(s, {
      endA: { kind: 'connector', refId: hub.id, pinId: pins[i].id },
      endB: { kind: 'terminal', refId: term.id }, color: 'BK', awg: '22', lengthMm: 120
    });
    i++;
  });
  HSchema.NODE_TYPES.forEach((nt) => {
    const n = HSchema.addNode(s, { type: nt.id });
    HSchema.addWire(s, {
      endA: { kind: 'connector', refId: hub.id, pinId: pins[i].id },
      endB: { kind: 'node', refId: n.id }, color: 'RD', awg: '22', lengthMm: 130
    });
    i++;
  });
  const out = HWireDrawing.buildSvg(s);
  eq(drawnWireIds(out).length, s.wires.length, 'bazı uç tipleri çizilmemiş');
  ok(!/NaN|undefined/.test(out));
});

/* ================= Ölçek ================= */
console.log('\n=== Ölçek ===');
t('50 konektör / 200 kablo makul sürede biter ve hepsi çizilir', () => {
  const s = bigState(50, 200);
  const t0 = Date.now();
  const out = HWireDrawing.buildSvg(s);
  const ms = Date.now() - t0;
  eq(drawnWireIds(out).length, 200, 'çizilen hat sayısı');
  ok(!/NaN|undefined/.test(out), 'büyük projede NaN/undefined var');
  ok(ms < 3000, 'çizim çok yavaş: ' + ms + ' ms');
  console.log('      (' + ms + ' ms)');
});
t('büyük projede içerik viewBox içinde kalır', () => {
  const out = HWireDrawing.buildSvg(bigState(50, 200));
  const vb = viewBox(out);
  balloons(out).forEach((b) => {
    ok(b.x + b.r <= vb.w && b.y + b.r <= vb.h, 'içerik taşıyor: ' + b.x + ',' + b.y);
  });
  let m;
  const ry = / (?:y|cy|y1|y2)="([-\d.]+)"/g;
  while ((m = ry.exec(out))) ok(parseFloat(m[1]) <= vb.h, 'y taşıyor: ' + m[1]);
  const rx = / (?:x|cx|x1|x2)="([-\d.]+)"/g;
  while ((m = rx.exec(out))) ok(parseFloat(m[1]) <= vb.w, 'x taşıyor: ' + m[1]);
});
t('büyük projede sütunlar dengeli dolar', () => {
  const out = HWireDrawing.buildSvg(bigState(50, 200));
  const byCol = {};
  balloons(out).forEach((b) => { (byCol[b.x] = byCol[b.x] || []).push(b.y); });
  const xs = Object.keys(byCol);
  ok(xs.length > 1, 'çok kablolu proje tek sütuna sıkışmış');
  const lows = xs.map((x) => Math.max.apply(null, byCol[x]));
  const spread = Math.max.apply(null, lows) - Math.min.apply(null, lows);
  ok(spread < 200, 'sütun yükseklikleri çok dengesiz: ' + spread);
});
t('büyük projede satırlar üst üste binmiyor', () => {
  const out = HWireDrawing.buildSvg(bigState(50, 200));
  const byCol = {};
  balloons(out).forEach((b) => { (byCol[b.x] = byCol[b.x] || []).push(b.y); });
  Object.keys(byCol).forEach((x) => {
    const ys = byCol[x].slice().sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) ok(ys[i] - ys[i - 1] >= 20, 'satırlar çakışıyor');
  });
});
t('modül imzası değişmedi', () => {
  eq(typeof HWireDrawing.buildSvg, 'function');
  eq(typeof HWireDrawing.CSS, 'string');
  ok(HWireDrawing.CSS.indexOf('.wd-svg') >= 0, 'CSS eksik');
  ok(!/var\(--/.test(HWireDrawing.CSS), 'baskı CSS\'inde tema değişkeni olmamalı');
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);

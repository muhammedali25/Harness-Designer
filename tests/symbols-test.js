/* Konektör sembolleri ve yüz yerleşimleri testleri
 *
 * Kapsam:
 *   - Her kütüphane kaydı TANIMLI bir sembole düşüyor mu (kimse varsayılan
 *     kutuya düşmesin), sembol ailesiyle uyumlu mu
 *   - Her faceLayout HFace tarafından destekleniyor mu
 *   - Yeni semboller NaN'sız SVG üretiyor mu, dolu şekil içeriyor mu
 *   - Aile bazlı yüz yerleşimleri (RJ45 8 kavite, USB-A 4 kavite, USB-C A/B
 *     sıraları, header 1. pim kare, koaksiyel merkez kontak + ekran halkası)
 *   - SF1D terminal kaydında uydurma değer yok (doğrulanmayanlar null)
 *   - Büyük projede yüz çizimi makul sürede bitiyor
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

['core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js', 'core/numbering.js',
  'render/symbols.js', 'render/face.js', 'data/library.js', 'core/migrate.js', 'core/derive.js',
  'core/demo.js', 'render/assembly.js', 'render/wiredrawing.js'].forEach(load);

const { HSchema, HSymbols, HFace, HLibrary, HNumbering } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }
function near(a, b, tol, m) { if (Math.abs(a - b) > (tol || 0.01)) throw new Error((m || '') + ' ' + a + ' ≈ ' + b + ' değil'); }

/* Kütüphane kaydından konektör kurar */
function mkFromLibrary(id, pinCount) {
  const e = HLibrary.findById(id);
  if (!e) throw new Error('kütüphane kaydı yok: ' + id);
  const s = HSchema.createEmpty();
  const n = pinCount || e.fixedPinCount || (e.commonPinCounts && e.commonPinCounts[0]) || 4;
  const c = HSchema.addConnector(s, { pinCount: n });
  HLibrary.applyToConnector(c, e);
  return { s, c, e };
}

/* Yüz SVG'sindeki kavite etiketleri (çizim sırasına göre) */
function cavityLabels(svg) {
  return (svg.match(/class="fc-label"[^>]*>([^<]*)</g) || []).map((m) => m.replace(/.*>/, '').replace(/</, ''));
}

console.log('\n=== Sembol kütüphanesi bütünlüğü ===');
t('her sembol NaN / undefined içermeyen SVG üretir', () => {
  const bad = [];
  Object.keys(HSymbols.SYMBOLS).forEach((k) => {
    const m = HSymbols.symbolMeta(k);
    if (!m || !m.svg || m.svg.length < 20) bad.push(k + ' (boş)');
    else if (/NaN|undefined|Infinity/.test(m.svg)) bad.push(k + ' (NaN)');
    else if (!(m.len > 0) || !(m.h > 0)) bad.push(k + ' (ölçü)');
  });
  eq(bad.length, 0, 'hatalı sembol: ' + bad.join(', '));
});
t('her sembol en az bir DOLU şekil içerir (çizgiler her temada görünmez)', () => {
  /* .lib-sym / .term-symbol ortamlarında `line` ögelerinin çizgi rengi
   * tanımlı değildir; bir aileyi ayırt eden ana özellik daima rect / path /
   * circle olmalıdır. */
  const bad = [];
  /* 'open-end' (açık uç) bilinçli istisnadır: kablonun çıplak damarları
   * yalnızca çizgiyle gösterilir ve tek kullanıldığı ortamlarda
   * (.term-symbol / montaj çizimi) çizgi rengi tanımlıdır. */
  Object.keys(HSymbols.SYMBOLS).forEach((k) => {
    if (k === 'open-end') return;
    const svg = HSymbols.symbolMeta(k).svg;
    const shapes = (svg.match(/<(rect|path|circle)\b/g) || []).length;
    if (shapes < 1) bad.push(k);
  });
  eq(bad.length, 0, 'yalnızca çizgiden oluşan sembol: ' + bad.join(', '));
});
t('yeni konektör aileleri sembol kütüphanesinde tanımlı', () => {
  ['usb-a', 'usb-b', 'usb-mini', 'usb-micro', 'usb-c', 'rj45', 'rj11', 'header',
    'bnc', 'sma', 'm12', 'terminal-block', 'terminal-block-spring', 'terminal-block-plug',
    'barrier-strip', 'iec-power', 'xlr', 'jack-trs', 'powerpole', 'fuse-holder', 'heavy-duty'
  ].forEach((id) => {
    ok(HSymbols.SYMBOLS[id], 'eksik sembol: ' + id);
    eq(HSymbols.SYMBOLS[id].group, 'Konektör', id + ' grubu:');
    ok(HSymbols.SYMBOLS[id].label && /[A-Za-zÇĞİÖŞÜçğıöşü0-9]/.test(HSymbols.SYMBOLS[id].label), id + ' etiketi boş');
  });
});
t('semboller birbirinden farklı çizim üretir', () => {
  const seen = {};
  Object.keys(HSymbols.SYMBOLS).forEach((k) => {
    const svg = HSymbols.symbolMeta(k).svg;
    ok(!seen[svg], k + ' ile ' + seen[svg] + ' aynı çizimi veriyor');
    seen[svg] = k;
  });
});
t('dairesel sembol korundu (dokunulmaması istenen aile)', () => {
  const m = HSymbols.symbolMeta('circular-plug');
  eq(m.len, 64); eq(m.h, 41);
});
t('renderConnector aynalama ve ölçekleme uygular', () => {
  const a = HSymbols.renderConnector('rj45', 100, 50, 2, false);
  const b = HSymbols.renderConnector('rj45', 100, 50, 2, true);
  ok(/scale\(2,2\)/.test(a.svg), 'ölçek yok');
  ok(/scale\(-2,2\)/.test(b.svg), 'aynalama yok');
  ok(!/NaN/.test(a.svg + b.svg));
});

console.log('\n=== Kütüphane kayıtlarının sembol / yerleşim eşleşmesi ===');
t('hiçbir kayıt tanımsız sembole düşmüyor', () => {
  const bad = [];
  HLibrary.all().forEach((e) => {
    if (!HSymbols.SYMBOLS[e.symbol]) bad.push(e.id + ' -> ' + e.symbol);
  });
  eq(bad.length, 0, 'tanımsız sembol: ' + bad.join(', '));
});
t('kayıtların sembolü Konektör grubundan', () => {
  const bad = [];
  HLibrary.all().forEach((e) => {
    if (HSymbols.SYMBOLS[e.symbol].group !== 'Konektör') bad.push(e.id);
  });
  eq(bad.length, 0, 'konektör olmayan sembol: ' + bad.join(', '));
});
t('her faceLayout HFace tarafından destekleniyor', () => {
  const ids = HFace.LAYOUTS.map((l) => l.id);
  const bad = [];
  HLibrary.all().forEach((e) => { if (ids.indexOf(e.faceLayout) < 0) bad.push(e.id + ' -> ' + e.faceLayout); });
  eq(bad.length, 0, 'desteklenmeyen yerleşim: ' + bad.join(', '));
});
t('aileler kendi siluetine düşüyor (genel kutuya değil)', () => {
  const beklenen = {
    'usb-a': 'usb-a', 'usb-b': 'usb-b', 'usb-mini-b': 'usb-mini', 'usb-micro-b': 'usb-micro',
    'usb-c': 'usb-c', 'rj45': 'rj45', 'rj45-stp': 'rj45', 'rj11': 'rj11',
    'header-2x5': 'header', 'bnc': 'bnc', 'tnc': 'sma', 'sma': 'sma',
    'klemens-vidali': 'terminal-block', 'klemens-yayli': 'terminal-block-spring',
    'klemens-fisli': 'terminal-block-plug', 'klemens-baryer': 'barrier-strip',
    'm12-a': 'm12', 'm12-d': 'm12', 'm8': 'm12',
    'iec-c13': 'iec-power', 'xlr3': 'xlr', 'xlr-multi': 'xlr', 'jack-trs': 'jack-trs',
    'anderson-pp': 'powerpole', 'blade-fuse-holder': 'fuse-holder', 'harting-han': 'heavy-duty'
  };
  Object.keys(beklenen).forEach((id) => {
    const e = HLibrary.findById(id);
    ok(e, 'kayıt yok: ' + id);
    eq(e.symbol, beklenen[id], id + ' sembolü:');
  });
});
t('USB ve modüler jak kayıtları artık rect-housing kullanmıyor', () => {
  HLibrary.all().forEach((e) => {
    if (e.family === 'USB' || e.family === 'Modüler Jak' || e.family === 'Klemens' ||
      e.family === 'Koaksiyel' || e.family === 'XLR' || e.family === 'M12' || e.family === 'M8') {
      ok(e.symbol !== 'rect-housing', e.id + ' hâlâ genel kutuya düşüyor');
      ok(e.symbol !== 'circular-plug' || e.family === 'M12', e.id + ' yanlış sembol');
    }
  });
});
t('her kütüphane kaydı hatasız yüz çizimi üretir', () => {
  const bad = [];
  HLibrary.all().forEach((e) => {
    const { s, c } = mkFromLibrary(e.id);
    const svg = HFace.buildSvg(c, { state: s });
    if (svg.indexOf('<svg') !== 0 || /NaN|undefined|Infinity/.test(svg)) bad.push(e.id);
  });
  eq(bad.length, 0, 'hatalı çizim: ' + bad.join(', '));
});
t('her kütüphane kaydı hatasız gövde sembolü üretir', () => {
  const bad = [];
  HLibrary.all().forEach((e) => {
    const m = HSymbols.renderConnector(e.symbol, 0, 0, 1, false);
    if (/NaN|undefined/.test(m.svg) || !(m.len > 0)) bad.push(e.id);
  });
  eq(bad.length, 0, 'hatalı sembol: ' + bad.join(', '));
});

console.log('\n=== Modüler jak yüzü (RJ45 / RJ11) ===');
t('RJ45 tam 8 kavite üretir', () => {
  const { s, c } = mkFromLibrary('rj45');
  const L = HFace.computeLayout(c);
  eq(L.items.length, 8, 'kavite sayısı:');
  const svg = HFace.buildSvg(c, { state: s });
  eq(cavityLabels(svg).length, 8, 'çizilen kavite:');
});
t('RJ45 kaviteleri tek sırada, 1 → 8 soldan sağa', () => {
  const { c } = mkFromLibrary('rj45');
  const L = HFace.computeLayout(c);
  L.items.forEach((it) => near(it.y, 0, 0.01, 'tek sıra değil'));
  const sorted = L.items.slice().sort((a, b) => a.x - b.x);
  eq(sorted.map((it) => String(it.pin.num)).join(','), '1,2,3,4,5,6,7,8');
});
t('RJ45 kilit dili AŞAĞIDA', () => {
  const { s, c } = mkFromLibrary('rj45');
  const svg = HFace.buildSvg(c, { state: s });
  const m = svg.match(/<path d="M ([-\d.]+) ([-\d.]+)[^"]*" class="fc-latch"/);
  ok(m, 'kilit dili çizilmemiş');
  ok(Number(m[2]) > 0, 'kilit dili yukarıda çıkmış: y=' + m[2]);
});
t('RJ11 kavite sayısı kayda uyar', () => {
  const { c } = mkFromLibrary('rj11', 6);
  eq(HFace.computeLayout(c).items.length, 6);
});

console.log('\n=== USB yüzleri ===');
t('USB Tip A tam 4 kavite, tek sıra', () => {
  const { s, c } = mkFromLibrary('usb-a');
  const L = HFace.computeLayout(c);
  eq(L.items.length, 4, 'kavite sayısı:');
  L.items.forEach((it) => near(it.y, 0, 0.01, 'tek sıra değil'));
  eq(L.items.slice().sort((a, b) => a.x - b.x).map((it) => String(it.pin.num)).join(','), '1,2,3,4');
  eq(cavityLabels(HFace.buildSvg(c, { state: s })).length, 4);
});
t('USB Mini-B / Micro-B 5 kavite', () => {
  ['usb-mini-b', 'usb-micro-b'].forEach((id) => {
    const { c } = mkFromLibrary(id);
    eq(HFace.computeLayout(c).items.length, 5, id + ' kavite:');
  });
});
t('USB Tip B 2×2 yerleşim (1-2 altta, 3-4 üstte)', () => {
  const { c } = mkFromLibrary('usb-b');
  const L = HFace.computeLayout(c);
  eq(L.items.length, 4);
  const by = {};
  L.items.forEach((it) => { by[String(it.pin.num)] = it; });
  ok(by['1'].y > 0 && by['2'].y > 0, '1-2 alt sırada değil');
  ok(by['3'].y < 0 && by['4'].y < 0, '3-4 üst sırada değil');
  ok(by['1'].x < by['2'].x, 'alt sıra soldan sağa değil');
  ok(by['4'].x < by['3'].x, 'üst sıra sağdan sola değil');
});
t('USB Tip C 24 kavite: A sırası üstte, B sırası altta ve ters yönde', () => {
  const { s, c } = mkFromLibrary('usb-c');
  const L = HFace.computeLayout(c);
  eq(L.items.length, 24, 'kavite sayısı:');
  const by = {};
  L.items.forEach((it) => { by[String(it.pin.num)] = it; });
  ok(by.A1 && by.B1, 'A1 / B1 etiketleri yok (customLabels uygulanmamış)');
  ok(by.A1.y < 0, 'A sırası üstte değil');
  ok(by.B1.y > 0, 'B sırası altta değil');
  ok(by.A1.x < by.A12.x, 'A sırası soldan sağa değil');
  ok(by.B1.x > by.B12.x, 'B sırası sağdan sola değil');
  near(by.A1.x, by.B12.x, 0.01, 'A1 ile B12 aynı sütunda olmalı');
  const svg = HFace.buildSvg(c, { state: s });
  eq(cavityLabels(svg).length, 24);
  ok(!/NaN/.test(svg));
});

console.log('\n=== Header / IDC yüzü ===');
t('header 2 sıra ızgara üretir', () => {
  const { c } = mkFromLibrary('header-2x5', 10);
  const L = HFace.computeLayout(c);
  eq(L.items.length, 10);
  const ys = Array.from(new Set(L.items.map((it) => Number(it.y.toFixed(2)))));
  eq(ys.length, 2, 'sıra sayısı:');
});
t('header zikzak: tek numaralar üstte, çiftler altta', () => {
  const { c } = mkFromLibrary('header-2x5', 10);
  const L = HFace.computeLayout(c);
  const top = L.items.filter((it) => it.y < 0).map((it) => Number(it.pin.num)).sort((a, b) => a - b);
  const bottom = L.items.filter((it) => it.y > 0).map((it) => Number(it.pin.num)).sort((a, b) => a - b);
  eq(top.join(','), '1,3,5,7,9', 'üst sıra:');
  eq(bottom.join(','), '2,4,6,8,10', 'alt sıra:');
});
t('header 1 numaralı pim KARE pad ile çizilir', () => {
  const { s, c } = mkFromLibrary('header-2x5', 10);
  const svg = HFace.buildSvg(c, { state: s });
  const squares = (svg.match(/<rect[^>]*class="fc-contact[^"]*"/g) || []).length;
  eq(squares, 1, 'kare pad sayısı:');
  const circles = (svg.match(/<circle[^>]*class="fc-contact[^"]*"/g) || []).length;
  eq(circles, 9, 'yuvarlak kavite sayısı:');
});
t('header kutuplama çentiği çizilir', () => {
  const { s, c } = mkFromLibrary('header-2x5', 10);
  ok(/fc-keyway master/.test(HFace.buildSvg(c, { state: s })), 'çentik yok');
});

console.log('\n=== Koaksiyel yüzü ===');
t('koaksiyelde merkez kontak + gövde/ekran halkası (SH)', () => {
  ['bnc', 'tnc', 'sma'].forEach((id) => {
    const { s, c } = mkFromLibrary(id);
    const L = HFace.computeLayout(c);
    eq(L.items.length, 1, id + ' merkez kontak:');
    eq(L.kind, 'coax', id + ' yerleşim türü:');
    const svg = HFace.buildSvg(c, { state: s });
    ok(/fc-shield-ring/.test(svg), id + ' ekran halkası yok');
    ok(/>SH</.test(svg), id + ' SH etiketi yok');
    ok(!/fc-shell-leader/.test(svg), id + ' rozet ile halka birlikte çizilmiş');
    eq(cavityLabels(svg).join(''), 'C', id + ' merkez kontak etiketi:');
  });
});
t('ekran bağlıysa halka dolu görünür', () => {
  const { s, c } = mkFromLibrary('bnc');
  const sh = HSchema.shellPin(c);
  const t2 = HSchema.addTerminal(s, { type: 'ring' });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.id, pinId: sh.id },
    endB: { kind: 'terminal', refId: t2.id }, color: 'GN', awg: '22', lengthMm: 100
  });
  ok(/fc-shield-ring used/.test(HFace.buildSvg(c, { state: s })), 'bağlı ekran işaretlenmedi');
});

console.log('\n=== Halka yerleşimi (XLR / M12 / M8) ===');
t('XLR 3 kavite tek halkada, 1 numara saat 12 yönünde', () => {
  const { c } = mkFromLibrary('xlr3');
  const L = HFace.computeLayout(c);
  eq(L.items.length, 3);
  const rs = L.items.map((it) => Math.hypot(it.x, it.y));
  rs.forEach((r) => near(r, rs[0], 0.01, 'kaviteler aynı halkada değil'));
  const p1 = L.items.find((it) => String(it.pin.num) === '1');
  near(p1.x, 0, 0.01, '1 numara saat 12 yönünde değil');
  ok(p1.y < 0, '1 numara üstte değil');
});
t('M12 A-kodlu 5 kontakta 5. kontak MERKEZDE', () => {
  const { c } = mkFromLibrary('m12-a', 5);
  const L = HFace.computeLayout(c);
  eq(L.items.length, 5);
  const center = L.items.filter((it) => Math.hypot(it.x, it.y) < 1);
  eq(center.length, 1, 'merkez kontak sayısı:');
  eq(String(center[0].pin.num), '5', 'merkezdeki kontak:');
});
t('M12 A-kodlu 4 kontakta merkez kontak YOK', () => {
  const { c } = mkFromLibrary('m12-a', 4);
  const L = HFace.computeLayout(c);
  eq(L.items.filter((it) => Math.hypot(it.x, it.y) < 1).length, 0, 'merkeze kontak konmuş');
});
t('halka yerleşiminde kaviteler çakışmıyor', () => {
  [3, 4, 5, 8].forEach((n) => {
    const { c } = mkFromLibrary('m12-a', n);
    const L = HFace.computeLayout(c);
    for (let i = 0; i < L.items.length; i++) {
      for (let j = i + 1; j < L.items.length; j++) {
        const d = Math.hypot(L.items[i].x - L.items[j].x, L.items[i].y - L.items[j].y);
        ok(d > L.cr * 2, n + ' kontakta çakışma: d=' + d.toFixed(1));
      }
    }
  });
});
t('halka kabuğu MIL dairesel kabuğundan ayrılır (tek kilit çentiği)', () => {
  const { s, c } = mkFromLibrary('xlr3');
  const svg = HFace.buildSvg(c, { state: s });
  eq((svg.match(/class="fc-keyway/g) || []).length, 1, 'çentik sayısı:');
  const mil = mkFromLibrary('d38999-3-plug', 7);
  const milSvg = HFace.buildSvg(mil.c, { state: mil.s });
  eq((milSvg.match(/class="fc-keyway/g) || []).length, 5, 'MIL kama yuvası sayısı:');
});

console.log('\n=== Tek kavite (faston / geçmeli) ===');
t('single yerleşimi tek kavite çizer', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 1 });
  c.faceLayout = 'single';
  const L = HFace.computeLayout(c);
  eq(L.items.length, 1);
  eq(L.kind, 'grid', 'koaksiyel gövdeye düşmüş');
  ok(!/NaN/.test(HFace.buildSvg(c, { state: s })));
});
t('tek kavite dikdörtgen ailede koaksiyel gövdeye düşmez', () => {
  ['row', 'grid', 'usb', 'rj', 'header'].forEach((layout) => {
    const s = HSchema.createEmpty();
    const c = HSchema.addConnector(s, { pinCount: 1 });
    c.faceLayout = layout;
    const L = HFace.computeLayout(c);
    eq(L.items.length, 1, layout + ' kavite:');
    ok(L.kind !== 'coax', layout + ' koaksiyel gövdeye düşmüş');
  });
});
t('yuvarlak ailede tek kontak koaksiyel gövdeye düşer (eski davranış)', () => {
  ['circular', 'ring', 'coax'].forEach((layout) => {
    const s = HSchema.createEmpty();
    const c = HSchema.addConnector(s, { pinCount: 1 });
    c.faceLayout = layout;
    eq(HFace.computeLayout(c).kind, 'coax', layout + ':');
  });
});

console.log('\n=== Tüm yerleşimler dayanıklı ===');
t('her yerleşim her kavite sayısında tüm pinleri konumlandırır', () => {
  HFace.LAYOUTS.forEach((l) => {
    [1, 2, 4, 5, 8, 15, 24, 37].forEach((n) => {
      const s = HSchema.createEmpty();
      const c = HSchema.addConnector(s, { pinCount: n });
      c.faceLayout = l.id;
      const L = HFace.computeLayout(c);
      const beklenen = (l.id === 'coax' || (n === 1)) && L.kind === 'coax' ? 1 : n;
      eq(L.items.length, beklenen, l.id + '/' + n + ' kavite:');
      L.items.forEach((it, i) => ok(it.pin, l.id + '/' + n + ' pin ' + i + ' eksik'));
      const svg = HFace.buildSvg(c, { state: s });
      ok(!/NaN|undefined/.test(svg), l.id + '/' + n + ' çiziminde NaN');
      ok(L.w > 0 && L.h > 0, l.id + '/' + n + ' boyut sıfır');
    });
  });
});
t('lehim tarafı görünüşü tüm yeni yerleşimlerde aynalanır', () => {
  ['rj', 'usb', 'usbb', 'usbc', 'header', 'ring', 'ring-center'].forEach((layout) => {
    const s = HSchema.createEmpty();
    const c = HSchema.addConnector(s, { pinCount: 8 });
    c.faceLayout = layout;
    const a = HFace.buildSvg(c, { state: s, view: 'mating' });
    const b = HFace.buildSvg(c, { state: s, view: 'rear' });
    ok(/scale\(-1,1\)/.test(b), layout + ' kabuk aynalanmamış');
    eq(cavityLabels(a).join(','), cavityLabels(b).join(','), layout + ' aynada numaralar değişti');
  });
});

console.log('\n=== SF1D terminal kaydı (Hatko 04006) ===');
t('terminal tipi listesinde SF1D var ve sembolü tanımlı', () => {
  const tt = HSchema.TERMINAL_TYPES.find((x) => x.id === 'faston-f-sf1d');
  ok(tt, 'SF1D terminal tipi yok');
  ok(/SF1D/.test(tt.tr), 'ad SF1D içermiyor');
  eq(tt.symbol, 'faston-female');
  ok(HSymbols.SYMBOLS[tt.symbol], 'sembol tanımsız');
  const m = HSymbols.symbolMeta(tt.symbol);
  ok(m.svg.length > 20 && !/NaN/.test(m.svg), 'sembol çizilemiyor');
});
t('katalog kaydı doğrulanmış alanları taşır', () => {
  const e = HLibrary.findTerminal('hatko-sf1d-63');
  ok(e, 'katalog kaydı yok');
  eq(e.manufacturer, 'Hatko');
  eq(e.partNumber, '04006');
  eq(e.terminalType, 'faston-f-sf1d');
  ok(/hatko\.com/.test(e.source), 'kaynak bağlantısı yok');
  ok(/6,3/.test(e.bladeSize), 'bıçak ölçüsü yok');
});
t('doğrulanmamış alanlar UYDURULMAMIŞ (null)', () => {
  const e = HLibrary.findTerminal('hatko-sf1d-63');
  ['awgRange', 'crossSectionMm2', 'material', 'plating', 'insulation',
    'ratedCurrentA', 'ratedVoltageV', 'standard', 'crimpTool'].forEach((k) => {
      ok(k in e, k + ' alanı hiç yok');
      eq(e[k], null, k + ' uydurulmuş:');
    });
  ok(/doğrulanmalıdır/i.test(e.note), 'notta doğrulama uyarısı yok');
});
t('katalog kaydı terminale uygulanınca null alanlar yazılmaz', () => {
  const s = HSchema.createEmpty();
  const term = HSchema.addTerminal(s, { type: 'loose' });
  HLibrary.applyToTerminal(term, HLibrary.findTerminal('hatko-sf1d-63'));
  eq(term.type, 'faston-f-sf1d');
  eq(term.partNumber, '04006');
  eq(term.manufacturer, 'Hatko');
  eq(term.awgRange, '', 'AWG uydurulmuş');
  eq(term.insulation, '', 'yalıtım uydurulmuş');
  eq(term.crimpTool, '', 'takım uydurulmuş');
});
t('terminalsForType katalog kaydını bulur', () => {
  ok(HLibrary.terminalsForType('faston-f-sf1d').length >= 1, 'faston kaydı bulunamadı');
  /* Eskiden burada `terminalsForType('ring').length === 0` yazıyordu: kütüphanenin
   * o günkü BOŞLUĞU fikstür olarak kullanılmıştı. MS25036 / MS20659 halka uçlar
   * eklenince test kırıldı — oysa kırılan davranış değil, kataloğun büyüklüğüydü.
   * Sınama artık boşluğa değil İŞLEVE bakıyor: sorgu, yalnızca istenen tipteki
   * kayıtları döndürüyor mu? Bu, katalog büyüdükçe de doğru kalır. */
  HLibrary.terminalsForType('ring').forEach((e) => {
    eq(e.terminalType, 'ring', 'terminalsForType yanlış tipte kayıt döndürdü:');
  });
  eq(HLibrary.terminalsForType('boyle-bir-tip-yok').length, 0, 'bilinmeyen tip kayıt döndürdü:');
});
t('tüm terminal tipleri çizilebilir sembole bağlı', () => {
  HSchema.TERMINAL_TYPES.forEach((tt) => {
    const id = HSymbols.symbolForTerminal(tt.id);
    ok(HSymbols.SYMBOLS[id], tt.id + ' -> tanımsız sembol: ' + id);
    const m = HSymbols.symbolMeta(id);
    ok(m.svg.length > 20 && !/NaN/.test(m.svg), tt.id + ' sembolü boş');
  });
});

console.log('\n=== Başarım ===');
t('büyük projede tüm yüzler makul sürede çizilir', () => {
  const s = HSchema.createEmpty();
  const entries = HLibrary.all();
  for (let i = 0; i < 60; i++) {
    const e = entries[i % entries.length];
    const c = HSchema.addConnector(s, {
      pinCount: e.fixedPinCount || (e.commonPinCounts && e.commonPinCounts[0]) || 8
    });
    HLibrary.applyToConnector(c, e);
  }
  const t0 = Date.now();
  const all = HFace.buildAll(s, 'mating');
  const dt = Date.now() - t0;
  eq(all.length, 60);
  ok(all.every((x) => x.svg.indexOf('<svg') === 0 && !/NaN/.test(x.svg)), 'hatalı çizim var');
  ok(dt < 2500, '60 konektör yüzü çok yavaş: ' + dt + ' ms');
  console.log('      (60 konektör yüzü: ' + dt + ' ms)');
});
t('sembol üretimi tekrarlı çağrıda hızlı', () => {
  const keys = Object.keys(HSymbols.SYMBOLS);
  const t0 = Date.now();
  for (let i = 0; i < 2000; i++) HSymbols.symbolMeta(keys[i % keys.length]);
  const dt = Date.now() - t0;
  ok(dt < 1500, '2000 sembol çizimi çok yavaş: ' + dt + ' ms');
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' geçti, ' + fail + ' başarısız');
process.exit(fail === 0 ? 0 : 1);

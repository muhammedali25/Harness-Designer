/* Faz 3 - Konektör yüz diyagramı testleri */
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

const { HSchema, HFace, HLibrary, HDemo, HNumbering } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }
function near(a, b, tol, m) { if (Math.abs(a - b) > (tol || 0.01)) throw new Error((m || '') + ' ' + a + ' ≈ ' + b + ' değil'); }

function mkConn(n, layout, opts) {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, Object.assign({ pinCount: n }, opts || {}));
  c.faceLayout = layout || 'circular';
  return { s, c };
}

console.log('\n=== Altıgen kafes (dairesel insert) ===');
t('1 kavite merkezde', () => {
  const p = HFace.hexPositions(1);
  eq(p.length, 1); near(p[0].x, 0); near(p[0].y, 0);
});
t('7 kavite = merkez + 6 halka (merkezli altıgen sayı)', () => {
  const p = HFace.hexPositions(7);
  eq(p.length, 7);
  const center = p.filter((q) => Math.hypot(q.x, q.y) < 1).length;
  eq(center, 1, 'merkez kontak yok');
  const ring = p.filter((q) => Math.abs(Math.hypot(q.x, q.y) - HFace.PITCH) < 1).length;
  eq(ring, 6, 'ilk halka 6 değil');
});
t('19 kavite = 1 + 6 + 12', () => {
  const p = HFace.hexPositions(19);
  eq(p.length, 19);
  const rings = {};
  p.forEach((q) => {
    const r = Math.round(Math.hypot(q.x, q.y) / (HFace.PITCH * 0.87));
    rings[r] = (rings[r] || 0) + 1;
  });
  eq(rings[0], 1); eq(rings[1], 6); eq(rings[2], 12);
});
t('37 kavite = 1 + 6 + 12 + 18', () => {
  const p = HFace.hexPositions(37);
  const rings = {};
  p.forEach((q) => {
    const r = Math.round(Math.hypot(q.x, q.y) / (HFace.PITCH * 0.87));
    rings[r] = (rings[r] || 0) + 1;
  });
  eq(rings[0], 1); eq(rings[1], 6); eq(rings[2], 12); eq(rings[3], 18);
});
t('konumlar benzersiz ve çakışmıyor', () => {
  [3, 8, 13, 26, 55].forEach((n) => {
    const p = HFace.hexPositions(n);
    eq(p.length, n, n + ' kavite');
    for (let i = 0; i < p.length; i++) {
      for (let j = i + 1; j < p.length; j++) {
        const d = Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y);
        ok(d > HFace.PITCH * 0.9, n + ' kavitede çakışma (' + i + ',' + j + ') d=' + d.toFixed(1));
      }
    }
  });
});

console.log('\n=== Numaralandırma sırası (dairesel) ===');
t('saat yönü: içten dışa, 12 yönünden başlar', () => {
  const pts = HFace.hexPositions(7);
  const order = HFace.ringOrder(pts, 1);
  eq(order.length, 7);
  /* ilk kavite merkez olmalı */
  const first = pts[order[0]];
  near(Math.hypot(first.x, first.y), 0, 0.01, 'ilk kavite merkez değil');
  /* ikinci kavite üst noktaya en yakın olmalı */
  const second = pts[order[1]];
  ok(second.y < 0, 'ikinci kavite üst yarıda değil');
  /* saat yönü: x artarak ilerlemeli (ilk yarıda) */
  const third = pts[order[2]];
  ok(third.x > second.x - 0.01, 'saat yönünde ilerlemiyor');
});
t('saat yönünün tersi ayna sıralaması üretir', () => {
  const pts = HFace.hexPositions(7);
  const cw = HFace.ringOrder(pts, 1);
  const ccw = HFace.ringOrder(pts, -1);
  eq(cw[0], ccw[0], 'merkez ikisinde de ilk olmalı');
  const secondCw = pts[cw[1]], secondCcw = pts[ccw[1]];
  ok(secondCw.x !== secondCcw.x || secondCw.y !== secondCcw.y, 'iki yön aynı sırayı verdi');
});
t('tüm kaviteler tam bir kez numaralanır', () => {
  [6, 13, 19, 37].forEach((n) => {
    const pts = HFace.hexPositions(n);
    const order = HFace.ringOrder(pts, 1);
    eq(new Set(order).size, n, n + ' kavitede tekrar/eksik var');
  });
});

console.log('\n=== Sıra tabanlı yerleşimler ===');
t('D-Sub 9 pin = 5 üst + 4 alt', () => {
  const r = HFace.rowPositions(9, 2, 30, 28);
  eq(r.counts[0], 5); eq(r.counts[1], 4);
  eq(r.pts.length, 9);
});
t('D-Sub 25 pin = 13 + 12', () => {
  const r = HFace.rowPositions(25, 2, 30, 28);
  eq(r.counts[0], 13); eq(r.counts[1], 12);
});
t('D-Sub 37 pin = 19 + 18', () => {
  const r = HFace.rowPositions(37, 2, 30, 28);
  eq(r.counts[0], 19); eq(r.counts[1], 18);
});
t('HD-15 = 5 + 5 + 5 (3 sıra)', () => {
  const r = HFace.rowPositions(15, 3, 30, 28);
  eq(r.counts[0], 5); eq(r.counts[1], 5); eq(r.counts[2], 5);
});
t('sıralar ortalanır ve kaydırmalıdır', () => {
  const r = HFace.rowPositions(9, 2, 30, 28);
  const top = r.pts.slice(0, 5), bot = r.pts.slice(5);
  near(top.reduce((a, p) => a + p.x, 0) / 5, 0, 0.01, 'üst sıra ortalı değil');
  near(bot.reduce((a, p) => a + p.x, 0) / 4, 0, 0.01, 'alt sıra ortalı değil');
  ok(Math.abs(top[0].x - bot[0].x) > 1, 'sıralar kaydırılmamış');
});
t('ızgara yerleşimi satır/sütun üretir', () => {
  const g = HFace.gridPositions(8, 4, 30);
  eq(g.cols, 4); eq(g.rows, 2); eq(g.pts.length, 8);
});

console.log('\n=== Yerleşim hesabı (computeLayout) ===');
t('her yerleşim tüm pinleri konumlandırır', () => {
  ['circular', 'dsub', 'dsub3', 'microd', 'grid'].forEach((layout) => {
    [1, 2, 5, 9, 15, 25, 37].forEach((n) => {
      const { c } = mkConn(n, layout);
      const L = HFace.computeLayout(c);
      eq(L.items.length, n, layout + '/' + n + ' kavite');
      L.items.forEach((it, i) => ok(it.pin, layout + '/' + n + ' pin ' + i + ' eksik'));
      eq(new Set(L.items.map((it) => it.pin.id)).size, n, layout + '/' + n + ' pin tekrarı');
      ok(L.w > 0 && L.h > 0, layout + ' boyut sıfır');
    });
  });
});
t('koaksiyel tek kontak', () => {
  const { c } = mkConn(1, 'coax');
  const L = HFace.computeLayout(c);
  eq(L.items.length, 1);
  near(L.items[0].x, 0); near(L.items[0].y, 0);
});
t('gövde pini yüz yerleşimine dahil edilmez', () => {
  const { c } = mkConn(6, 'circular');
  ok(HSchema.shellPin(c), 'shell yok');
  const L = HFace.computeLayout(c);
  eq(L.items.length, 6, 'shell kavite olarak sayılmış');
  ok(!L.items.some((it) => it.pin.isShell), 'shell yerleşime girmiş');
});

console.log('\n=== SVG üretimi ===');
t('kontakt tarafı çizimi', () => {
  const { s, c } = mkConn(9, 'dsub');
  const svg = HFace.buildSvg(c, { state: s, view: 'mating' });
  ok(svg.indexOf('<svg') === 0, 'svg değil');
  ok(/KONTAKT TARAFINDAN GÖRÜNÜŞ/.test(svg), 'görünüş notu yok');
  ok(/scale\(1,1\)/.test(svg), 'aynalama uygulanmamalı');
});
t('lehim tarafı aynalanır ve not değişir', () => {
  const { s, c } = mkConn(9, 'dsub');
  const svg = HFace.buildSvg(c, { state: s, view: 'rear' });
  ok(/LEHİM TARAFINDAN GÖRÜNÜŞ/.test(svg), 'lehim notu yok');
  ok(/AYNA/.test(svg), 'ayna uyarısı yok');
  ok(/scale\(-1,1\)/.test(svg), 'kabuk aynalanmamış');
});
t('aynalama pin numaralarını değiştirmez', () => {
  const { s, c } = mkConn(9, 'dsub');
  const grab = (svg) => (svg.match(/class="fc-label"[^>]*>([^<]+)</g) || []).map((m) => m.replace(/.*>/, ''));
  const a = grab(HFace.buildSvg(c, { state: s, view: 'mating' }));
  const b = grab(HFace.buildSvg(c, { state: s, view: 'rear' }));
  eq(JSON.stringify(a), JSON.stringify(b), 'aynada etiketler değişti');
  eq(a.length, 9);
});
t('aynalama x koordinatlarını tersine çevirir', () => {
  const { s, c } = mkConn(9, 'dsub');
  const xs = (svg) => (svg.match(/<circle cx="(-?[\d.]+)"[^>]*class="fc-contact/g) || [])
    .map((m) => Number(m.match(/cx="(-?[\d.]+)"/)[1]));
  const a = xs(HFace.buildSvg(c, { state: s, view: 'mating' }));
  const b = xs(HFace.buildSvg(c, { state: s, view: 'rear' }));
  eq(a.length, b.length);
  a.forEach((v, i) => near(v, -b[i], 0.05, 'kavite ' + i + ' aynalanmamış'));
});
t('bağlı kaviteler dolu işaretlenir', () => {
  const demo = HDemo.build();
  const j1 = demo.connectors.find((x) => x.refDes === 'J1');
  const svg = HFace.buildSvg(j1, { state: demo, view: 'mating' });
  const used = (svg.match(/fc-used/g) || []).length;
  ok(used >= 4, 'dolu kavite işaretlenmemiş (' + used + ')');
});
t('boş kaviteler serbest işaretlenir', () => {
  const { s, c } = mkConn(6, 'circular');
  const svg = HFace.buildSvg(c, { state: s });
  eq((svg.match(/fc-free/g) || []).length, 6);
  eq((svg.match(/fc-used/g) || []).length, 0);
});
t('pim / soket görsel ayrımı (numarayı kapatmadan)', () => {
  const { s: s1, c: cp } = mkConn(4, 'circular', { gender: 'pin' });
  const { s: s2, c: cs } = mkConn(4, 'circular', { gender: 'socket' });
  const pinSvg = HFace.buildSvg(cp, { state: s1 });
  const sockSvg = HFace.buildSvg(cs, { state: s2 });
  ok(/fc-pin/.test(pinSvg), 'pim sınıfı yok');
  ok(/fc-socket/.test(sockSvg), 'soket sınıfı yok');
  ok(/fc-bore/.test(sockSvg), 'soket yuva ağzı yok');
  ok(!/fc-bore/.test(pinSvg), 'pimde yuva ağzı çizilmemeli');
  /* Asıl hata: kavite ortasındaki işaret numarayı kapatıyordu. */
  ok(!/fc-pin-dot/.test(pinSvg), 'numarayı kapatan merkez nokta geri gelmiş');
});
t('gövde rozeti dairesel konektörde var', () => {
  const { s, c } = mkConn(6, 'circular');
  ok(/fc-shell-tag/.test(HFace.buildSvg(c, { state: s })), 'SH rozeti yok');
});
t('gövde yoksa rozet çizilmez', () => {
  const { s, c } = mkConn(6, 'circular');
  c.shell.present = false;
  HSchema.detachShellPin(c);
  ok(!/fc-shell-tag/.test(HFace.buildSvg(c, { state: s })), 'SH rozeti gereksiz çizilmiş');
});
t('keying işareti dairesel kabukta çizilir', () => {
  const { s, c } = mkConn(6, 'circular');
  c.shell.keying = 'C';
  ok(/fc-key/.test(HFace.buildSvg(c, { state: s })), 'keying işareti yok');
});
t('kavite bilgisi tooltip olarak yazılır', () => {
  const { s, c } = mkConn(3, 'circular');
  HSchema.signalPins(c)[0].signal = 'TEST_SIG';
  HSchema.signalPins(c)[0].contactSize = '20';
  const svg = HFace.buildSvg(c, { state: s });
  ok(/TEST_SIG/.test(svg), 'sinyal tooltip yok');
  ok(/kontak 20/.test(svg), 'kontak tooltip yok');
});
t('alt bilgi satırı kavite / gövde / keying gösterir', () => {
  const { s, c } = mkConn(6, 'circular');
  c.shell.size = '13'; c.shell.keying = 'A';
  const svg = HFace.buildSvg(c, { state: s });
  ok(/6 kavite/.test(svg));
  ok(/gövde 13/.test(svg));
  ok(/kama A/.test(svg));
});
t('MIL harf etiketleri yüzde görünüyor', () => {
  const { s, c } = mkConn(6, 'circular');
  c.numbering.scheme = 'alphaMil';
  HNumbering.applyToConnector(c);
  const svg = HFace.buildSvg(c, { state: s });
  ['A', 'B', 'C', 'D', 'E', 'F'].forEach((L) => {
    ok(new RegExp('class="fc-label"[^>]*>' + L + '<').test(svg), L + ' etiketi yok');
  });
});
t('tüm kütüphane kayıtları çizilebiliyor', () => {
  HLibrary.all().forEach((e) => {
    const s = HSchema.createEmpty();
    const c = HSchema.addConnector(s, { pinCount: e.fixedPinCount || (e.commonPinCounts && e.commonPinCounts[0]) || 6 });
    HLibrary.applyToConnector(c, e);
    const svg = HFace.buildSvg(c, { state: s });
    ok(svg.indexOf('<svg') === 0, e.id + ' çizilemedi');
    ok(!/NaN|undefined/.test(svg), e.id + ' çiziminde NaN/undefined var');
  });
});
t('büyük konektör (128 kavite) çizilebiliyor', () => {
  const { s, c } = mkConn(128, 'circular');
  const svg = HFace.buildSvg(c, { state: s });
  ok(!/NaN/.test(svg), 'NaN üretildi');
  eq((svg.match(/class="fc-contact/g) || []).length, 128);
});
t('buildAll tüm konektörleri üretir', () => {
  const demo = HDemo.build();
  const all = HFace.buildAll(demo, 'mating');
  eq(all.length, demo.connectors.length);
  all.forEach((a) => ok(a.svg.indexOf('<svg') === 0));
});

console.log('\n=== Regresyon: diğer çizimler bozulmadı ===');
const demo = HDemo.build();
t('montaj çizimi hâlâ üretiliyor', () => ok(sandbox.HAssembly.build(demo).svg.indexOf('<svg') === 0));
t('wiring diagram hâlâ üretiliyor', () => ok(sandbox.HWireDrawing.buildSvg(demo).indexOf('<svg') === 0));
t('demo yüz diyagramları dolu kavite gösteriyor', () => {
  demo.connectors.forEach((c) => {
    const svg = HFace.buildSvg(c, { state: demo, view: c.faceView });
    ok(svg.indexOf('<svg') === 0, c.refDes + ' çizilemedi');
  });
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);

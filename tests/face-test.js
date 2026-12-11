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
t('1 pin merkezde', () => {
  const p = HFace.hexPositions(1);
  eq(p.length, 1); near(p[0].x, 0); near(p[0].y, 0);
});
t('7 pin = merkez + 6 halka (merkezli altıgen sayı)', () => {
  const p = HFace.hexPositions(7);
  eq(p.length, 7);
  const center = p.filter((q) => Math.hypot(q.x, q.y) < 1).length;
  eq(center, 1, 'merkez kontak yok');
  const ring = p.filter((q) => Math.abs(Math.hypot(q.x, q.y) - HFace.PITCH) < 1).length;
  eq(ring, 6, 'ilk halka 6 değil');
});
t('19 pin = 1 + 6 + 12', () => {
  const p = HFace.hexPositions(19);
  eq(p.length, 19);
  const rings = {};
  p.forEach((q) => {
    const r = Math.round(Math.hypot(q.x, q.y) / (HFace.PITCH * 0.87));
    rings[r] = (rings[r] || 0) + 1;
  });
  eq(rings[0], 1); eq(rings[1], 6); eq(rings[2], 12);
});
t('37 pin = 1 + 6 + 12 + 18', () => {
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
    eq(p.length, n, n + ' pin');
    for (let i = 0; i < p.length; i++) {
      for (let j = i + 1; j < p.length; j++) {
        const d = Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y);
        ok(d > HFace.PITCH * 0.9, n + ' pinde çakışma (' + i + ',' + j + ') d=' + d.toFixed(1));
      }
    }
  });
});

console.log('\n=== Numaralandırma sırası (dairesel) ===');
t('saat yönü: içten dışa, 12 yönünden başlar', () => {
  const pts = HFace.hexPositions(7);
  const order = HFace.ringOrder(pts, 1);
  eq(order.length, 7);
  /* ilk pin merkez olmalı */
  const first = pts[order[0]];
  near(Math.hypot(first.x, first.y), 0, 0.01, 'ilk pin merkez değil');
  /* ikinci pin üst noktaya en yakın olmalı */
  const second = pts[order[1]];
  ok(second.y < 0, 'ikinci pin üst yarıda değil');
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
t('tüm pinler tam bir kez numaralanır', () => {
  [6, 13, 19, 37].forEach((n) => {
    const pts = HFace.hexPositions(n);
    const order = HFace.ringOrder(pts, 1);
    eq(new Set(order).size, n, n + ' pinde tekrar/eksik var');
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
      eq(L.items.length, n, layout + '/' + n + ' pin');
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
  eq(L.items.length, 6, 'shell pin olarak sayılmış');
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
  a.forEach((v, i) => near(v, -b[i], 0.05, 'pin ' + i + ' aynalanmamış'));
});
t('bağlı pinler dolu işaretlenir', () => {
  const demo = HDemo.build();
  const j1 = demo.connectors.find((x) => x.refDes === 'J1');
  const svg = HFace.buildSvg(j1, { state: demo, view: 'mating' });
  const used = (svg.match(/fc-used/g) || []).length;
  ok(used >= 4, 'dolu pin işaretlenmemiş (' + used + ')');
});
t('boş pinler serbest işaretlenir', () => {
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
  /* Asıl hata: pin ortasındaki işaret numarayı kapatıyordu. */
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
t('pin bilgisi tooltip olarak yazılır', () => {
  const { s, c } = mkConn(3, 'circular');
  HSchema.signalPins(c)[0].signal = 'TEST_SIG';
  HSchema.signalPins(c)[0].contactSize = '20';
  const svg = HFace.buildSvg(c, { state: s });
  ok(/TEST_SIG/.test(svg), 'sinyal tooltip yok');
  ok(/kontak 20/.test(svg), 'kontak tooltip yok');
});
t('alt bilgi satırı pin / gövde / keying gösterir', () => {
  const { s, c } = mkConn(6, 'circular');
  c.shell.size = '13'; c.shell.keying = 'A';
  const svg = HFace.buildSvg(c, { state: s });
  ok(/6 pin/.test(svg));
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
t('büyük konektör (128 pin) çizilebiliyor', () => {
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

console.log('\n=== Elle düzenlenen dairesel pin yerleşimi ===');
t('1 + 6 + 7 iki tam halka üretir ve saat 12 konumunu korur', () => {
  const { c } = mkConn(14, 'circular');
  for (const order of ['ring-cw', 'ring-ccw']) {
    c.numbering.order = order;
    const points = HFace.ringPinPositions(c, [1, 6, 7]);
    eq(points.length, 14);
    eq(HFace.pinPositionsProblem(c, points), null);
    near(Math.hypot(points[0].x, points[0].y), 0);
    [[1, 6, 32], [7, 7, 64]].forEach(([start, count, radius]) => {
      const ring = points.slice(start, start + count);
      near(ring[0].x, 0);
      near(ring[0].y, -radius);
      ring.forEach((point, index) => {
        const next = ring[(index + 1) % count];
        near(Math.hypot(point.x, point.y), radius);
        near(Math.hypot(next.x - point.x, next.y - point.y), 2 * radius * Math.sin(Math.PI / count));
      });
      eq(Math.sign(ring[1].x), order === 'ring-ccw' ? -1 : 1);
    });
  }
  eq(HFace.ringPinPositions(c, [0, 6, 8]).length, 14);
  eq(HFace.ringPinPositions(c, [1, 6, 8]), null);
  eq(HFace.ringPinPositions(c, [2, 6, 6]), null);
});
t('Halka açısı, yarıçap ve boş konumlar aynı pin kimliğiyle çizimde görünür', () => {
  const { c } = mkConn(14, 'circular');
  const points = HFace.ringPinPositions(c, [1, 6, 7], [
    { startDeg: 15, radius: 34 },
    { startDeg: 5, radius: 74, slotCount: 8, skipped: [4] }
  ]);
  eq(points.length, 14);
  near(points[1].x, 34 * Math.sin(Math.PI / 12));
  near(points[1].y, -34 * Math.cos(Math.PI / 12));
  near(Math.hypot(points[7].x, points[7].y), 74);
  const clockwise = p => Math.atan2(p.x, -p.y) * 180 / Math.PI;
  near(clockwise(points[10]), -175);
  eq(points[10].pinId, HSchema.signalPins(c)[10].id);
  eq(HFace.ringPinPositions(c, [1, 6, 7], [
    {}, { slotCount: 8, skipped: [9] }
  ]), null);
});
t('Sabit çerçeve korunur ve eski geçersiz dizilim inceleme için kalır', () => {
  const { c } = mkConn(14, 'circular');
  const points = HFace.ringPinPositions(c, [1, 6, 7]);
  eq(HFace.applyPinPositions(c, points, { referenceRadius: 100 }), true);
  const outer = HFace.computeLayout(c).outerR;
  points[8].y += 5;
  eq(HFace.applyPinPositions(c, points), true);
  eq(HFace.computeLayout(c).outerR, outer);
  points[8].x = 110;
  eq(HFace.pinPositionsProblem(c, points), 'boundary');
  eq(HFace.applyPinPositions(c, points), false);
  c.partNumber = 'replacement-for-test';
  const pending = HFace.pinPositionsStatus(c);
  eq(pending.status, 'context');
  eq(pending.recoverable, true);
  eq(pending.points.length, 14);
  eq(HFace.faceReferenceRadius(c), null);
});
t('özel konum kimlik, sinyal ve tel uçlarıyla birlikte eski dosya turunda korunur', () => {
  const { s, c } = mkConn(14, 'circular');
  const pin = HSchema.signalPins(c)[1];
  pin.id = 227;
  pin.signal = 'SYNTHETIC';
  const terminal = HSchema.addTerminal(s, { type: 'loose' });
  const wire = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c.id, pinId: pin.id },
    endB: { kind: 'terminal', refId: terminal.id }, lengthMm: 345
  });
  const automatic = HFace.editablePinPositions(c);
  const points = HFace.ringPinPositions(c, [1, 6, 7]);
  points[1].x = 4;
  eq(HFace.applyPinPositions(c, points), true);
  eq(HFace.applyPinPositions(c, points), false);
  const restored = sandbox.HMigrate.migrate(JSON.parse(JSON.stringify(s)));
  const next = restored.connectors[0];
  eq(restored.wires[0].id, wire.id);
  eq(restored.wires[0].endA.pinId, 227);
  eq(HSchema.signalPins(next)[1].signal, 'SYNTHETIC');
  eq(HFace.editablePinPositions(next).find((point) => point.pinId === 227).x, 4);
  ok(HFace.buildSvg(next, { view: 'mating' }).includes('data-pin="227"><circle cx="4.0"'));
  ok(HFace.buildSvg(next, { view: 'rear' }).includes('data-pin="227"><circle cx="-4.0"'));
  eq(HFace.applyPinPositions(next, null), true);
  eq(JSON.stringify(HFace.editablePinPositions(next)), JSON.stringify(automatic));
});
t('çakışan, eksik ve sayısal olmayan konumlar kaydedilmez', () => {
  const { c } = mkConn(7, 'circular');
  const points = HFace.ringPinPositions(c, [1, 6]);
  const before = JSON.stringify(c);
  const overlapped = points.map((point, index) => index === 1 ? { ...point, x: 0, y: 0 } : point);
  const invalid = points.map((point, index) => index === 1 ? { ...point, x: Infinity } : point);
  eq(HFace.pinPositionsProblem(c, overlapped), 'overlap');
  eq(HFace.pinPositionsProblem(c, invalid), 'invalid');
  [overlapped, invalid, points.slice(1)].forEach((draft) => eq(HFace.applyPinPositions(c, draft), false));
  eq(JSON.stringify(c), before);
});
t('parça ve pin sayısı değişince aynı özel harita başka konnektöre uygulanmaz', () => {
  const { c } = mkConn(14, 'circular', { partNumber: 'SYNTH-A' });
  eq(HFace.applyPinPositions(c, HFace.ringPinPositions(c, [1, 6, 7])), true);
  c.partNumber = 'SYNTH-B';
  eq(HFace.hasPinPositions(c), false);
  c.partNumber = 'SYNTH-A';
  eq(HFace.hasPinPositions(c), true);
  HSchema.resizeConnectorPins(c, 15);
  eq(HFace.hasPinPositions(c), false);
  eq(HFace.editablePinPositions(c).length, 15);
});

console.log('\n=== Regresyon: diğer çizimler bozulmadı ===');
const demo = HDemo.build();
t('montaj çizimi hâlâ üretiliyor', () => ok(sandbox.HAssembly.build(demo).svg.indexOf('<svg') === 0));
t('wiring diagram hâlâ üretiliyor', () => ok(sandbox.HWireDrawing.buildSvg(demo).indexOf('<svg') === 0));
t('demo yüz diyagramları dolu pin gösteriyor', () => {
  demo.connectors.forEach((c) => {
    const svg = HFace.buildSvg(c, { state: demo, view: c.faceView });
    ok(svg.indexOf('<svg') === 0, c.refDes + ' çizilemedi');
  });
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);

/* Pin adının nete yayılması (core/pinpropagate.js) testleri
 *
 * Bu modülün tehlikesi yaptığı iş değil, YANLIŞ yaptığı iş: tek bir sağ tık
 * onlarca uca ad yazar ve yanlış yazılan ad kablo listesine, BOM'a ve Cirris
 * test programına sessizce akar. Bu yüzden paket ağırlıklı olarak "ne zaman
 * YAZMADIĞINI" bekçiler:
 *
 *   1. Kaynak adı boşsa hiçbir şey yayılmaz.
 *   2. Hedefte aynı ad varsa yeniden yazılmaz ve SAYILMAZ.
 *   3. Farklı ve dolu bir ad ÇAKIŞMADIR; onaysız ezilmez.
 *   4. Ek noktası (splice) üzerinden yayma çalışır — tek adımlık yayma
 *      gerçek demetlerde yetmezdi.
 *   5. preview() proje durumunu DEĞİŞTİRMEZ.
 *
 * Ayrıca dallanma noktasının yaymayı durdurduğu ve gövde (SH) pininin ne
 * kaynak ne hedef olduğu da doğrulanır; ikisi de bilerek verilmiş kararlardır
 * ve sessizce gevşerlerse yanlış pinlere ad yazılmaya başlar.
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
  'core/wirerules.js', 'core/cutlength.js', 'core/numbering.js', 'render/symbols.js',
  'render/face.js', 'data/library.js', 'data/wirespec.js', 'data/inserts.js', 'data/cables.js',
  'core/migrate.js', 'data/teststd.js', 'core/derive.js', 'core/drc.js', 'core/pinpropagate.js',
  'core/demo.js'].forEach(load);

const { HSchema, HDrc, HPinPropagate, HDemo } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* ---- Örnek proje üzerinden çalışılır; her testte TAZE kurulur ki testler
 * birbirini kirletmesin (apply gerçekten yazar). ---- */
function demo() { return HDemo.build(); }

const connBy = (s, rd) => s.connectors.find((c) => c.refDes === rd);
const termBy = (s, rd) => s.terminals.find((x) => x.refDes === rd);
const nodeBy = (s, rd) => s.nodes.find((n) => n.refDes === rd);
const compBy = (s, rd) => s.components.find((c) => c.refDes === rd);

/* n. sinyal pini (gövde pini hariç) */
function sigPin(conn, i) { return HSchema.signalPins(conn)[i]; }

function connEnd(s, rd, i) {
  const c = connBy(s, rd);
  return { kind: 'connector', refId: c.id, pinId: sigPin(c, i).id };
}
function labels(list) { return list.map((x) => x.label).sort(); }

console.log('\n=== Temel sözleşme ===');
t('preview() beklenen alanları döndürür', () => {
  const s = demo();
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 0));
  ok(typeof p.ok === 'boolean', 'ok yok');
  ok(p.source && typeof p.source.label === 'string', 'source yok');
  ok(Array.isArray(p.targets), 'targets dizi değil');
  ok(Array.isArray(p.conflicts), 'conflicts dizi değil');
  ok(Array.isArray(p.sameName), 'sameName dizi değil');
});
t('bozuk girdi çökmez, ok=false döner', () => {
  eq(HPinPropagate.preview(null, null).ok, false);
  eq(HPinPropagate.preview({}, {}).ok, false);
  eq(HPinPropagate.apply(null, null), 0);
});
t('bağlı olmayan pin: net yok, yayma yok', () => {
  const s = demo();
  const j3 = connBy(s, 'J3');
  /* J3'e yeni bir pin ekle: hiçbir kabloya bağlı değil. */
  HSchema.resizeConnectorPins(j3, 3);
  const p3 = sigPin(j3, 2);
  p3.signal = 'BOSTA';
  const p = HPinPropagate.preview(s, { kind: 'connector', refId: j3.id, pinId: p3.id });
  eq(p.ok, false, 'bağlantısız uçtan yayma açıldı');
  ok(/nete bağlı değil/.test(p.reason), 'gerekçe anlaşılmıyor: ' + p.reason);
});

console.log('\n=== 5. preview() durumu değiştirmez ===');
t('preview çağrısı projeyi olduğu gibi bırakır', () => {
  const s = demo();
  const before = JSON.stringify(s);
  HPinPropagate.preview(s, connEnd(s, 'J1', 0));
  HPinPropagate.preview(s, connEnd(s, 'J1', 3));
  HPinPropagate.preview(s, connEnd(s, 'J3', 0));
  eq(JSON.stringify(s), before, 'durum değişti');
});
t('ok=false olan apply hiçbir şey yazmaz', () => {
  const s = demo();
  const c = connBy(s, 'J2');
  sigPin(c, 0).signal = '';                     /* kaynak adı boş */
  const before = JSON.stringify(s);
  eq(HPinPropagate.apply(s, connEnd(s, 'J2', 0)), 0);
  eq(JSON.stringify(s), before, 'durum değişti');
});

console.log('\n=== 1. Boş ad yayılmaz ===');
t('adı boş pinden yayma reddedilir', () => {
  const s = demo();
  const j1 = connBy(s, 'J1');
  sigPin(j1, 0).signal = '';
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 0));
  eq(p.ok, false, 'boş addan yayma açıldı');
  ok(/sinyal adı girin/.test(p.reason), 'gerekçe "önce ad girin" demiyor: ' + p.reason);
  eq(p.targets.length, 0);
});
t('yalnızca boşluktan ibaret ad da boş sayılır', () => {
  const s = demo();
  sigPin(connBy(s, 'J1'), 0).signal = '   ';
  eq(HPinPropagate.preview(s, connEnd(s, 'J1', 0)).ok, false);
});
t('boş ad, hedeflerdeki dolu adları SİLMEZ', () => {
  const s = demo();
  sigPin(connBy(s, 'J1'), 0).signal = '';
  HPinPropagate.apply(s, connEnd(s, 'J1', 0), { overwrite: true });
  eq(sigPin(connBy(s, 'J2'), 0).signal, 'ADC2_SIGNAL', 'karşı uç silinmiş');
});

console.log('\n=== Basit iki uçlu net: boş hedef doldurulur ===');
t('J1-1 -> J2-1 boş hedefe yazılır', () => {
  const s = demo();
  sigPin(connBy(s, 'J2'), 0).signal = '';       /* karşı uç boş */
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 0));
  ok(p.ok, p.reason);
  eq(p.signal, 'ADC1_SIGNAL');
  eq(p.targets.length, 1, 'hedef sayısı');
  eq(p.conflicts.length, 0, 'çakışma çıkmamalı');
  eq(HPinPropagate.apply(s, connEnd(s, 'J1', 0)), 1);
  eq(sigPin(connBy(s, 'J2'), 0).signal, 'ADC1_SIGNAL');
});
t('kaynak pinin kendi adı değişmez', () => {
  const s = demo();
  sigPin(connBy(s, 'J2'), 0).signal = '';
  HPinPropagate.apply(s, connEnd(s, 'J1', 0));
  eq(sigPin(connBy(s, 'J1'), 0).signal, 'ADC1_SIGNAL');
});
t('kaynak uç hedef listesinde yer almaz', () => {
  const s = demo();
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 0));
  const all = p.targets.concat(p.conflicts, p.sameName);
  ok(!all.some((x) => x.refId === p.source.refId && x.pinId === p.source.pinId),
    'kaynak kendi hedefi olmuş');
});

console.log('\n=== 2. Aynı ad tekrar yazılmaz, sayılmaz ===');
t('adı zaten aynı olan uç sameName listesine düşer', () => {
  const s = demo();
  sigPin(connBy(s, 'J2'), 0).signal = 'ADC1_SIGNAL';   /* zaten aynı */
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 0));
  ok(p.ok, p.reason);
  eq(p.targets.length, 0, 'aynı ad hedef sayıldı');
  eq(p.conflicts.length, 0, 'aynı ad çakışma sayıldı');
  eq(p.sameName.length, 1, 'sameName boş');
});
t('aynı ad varken apply 0 döner (yalancı başarı yok)', () => {
  const s = demo();
  sigPin(connBy(s, 'J2'), 0).signal = 'ADC1_SIGNAL';
  eq(HPinPropagate.apply(s, connEnd(s, 'J1', 0)), 0);
  eq(HPinPropagate.apply(s, connEnd(s, 'J1', 0), { overwrite: true }), 0);
});
t('büyük/küçük harf farkı AYNI ad sayılmaz, çakışmadır', () => {
  const s = demo();
  sigPin(connBy(s, 'J2'), 0).signal = 'adc1_signal';
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 0));
  eq(p.sameName.length, 0, 'harf farkı yok sayılmış');
  eq(p.conflicts.length, 1, 'harf farkı çakışma sayılmamış');
});

console.log('\n=== 3. Farklı dolu ad ÇAKIŞMADIR, sessizce ezilmez ===');
t('dolu ve farklı hedef conflicts listesine düşer', () => {
  const s = demo();
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 0));   /* J2-1 = ADC2_SIGNAL */
  ok(p.ok, p.reason);
  eq(p.targets.length, 0, 'dolu uç hedef sayılmış');
  eq(p.conflicts.length, 1, 'çakışma sayılmamış');
  eq(p.conflicts[0].current, 'ADC2_SIGNAL');
});
t('onaysız apply çakışmayı EZMEZ', () => {
  const s = demo();
  eq(HPinPropagate.apply(s, connEnd(s, 'J1', 0)), 0, 'çakışma sessizce yazıldı');
  eq(sigPin(connBy(s, 'J2'), 0).signal, 'ADC2_SIGNAL', 'karşı uç ezilmiş');
});
t('overwrite:true ile çakışma yazılır', () => {
  const s = demo();
  eq(HPinPropagate.apply(s, connEnd(s, 'J1', 0), { overwrite: true }), 1);
  eq(sigPin(connBy(s, 'J2'), 0).signal, 'ADC1_SIGNAL');
});
t('karışık net: boşlar yazılır, çakışmalar onaysız kalır', () => {
  const s = demo();
  const j1 = connBy(s, 'J1'), j3 = connBy(s, 'J3'), e1 = termBy(s, 'E1');
  /* J1-4 (ADC1_GND) — SP1 — J3-2 — GND1 — E1 aynı nettedir. */
  sigPin(j3, 1).signal = '';                    /* boş: doldurulacak */
  e1.signal = 'CHASSIS_GND';                    /* dolu ve farklı: çakışma */
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 3));
  ok(p.ok, p.reason);
  eq(p.signal, 'ADC1_GND');
  eq(labels(p.targets).join(','), 'J3-2', 'boş hedef bulunamadı');
  eq(labels(p.conflicts).join(','), 'E1', 'çakışma bulunamadı');
  eq(HPinPropagate.apply(s, connEnd(s, 'J1', 3)), 1, 'yalnızca boş uç yazılmalıydı');
  eq(sigPin(connBy(s, 'J3'), 1).signal, 'ADC1_GND');
  eq(termBy(s, 'E1').signal, 'CHASSIS_GND', 'terminal onaysız ezilmiş');
});

console.log('\n=== 4. Ek noktası (splice) üzerinden yayma ===');
t('yayma ek noktasını AŞAR (tek adımla sınırlı değil)', () => {
  const s = demo();
  const j3 = connBy(s, 'J3');
  sigPin(j3, 1).signal = '';
  /* J1-4 ile J3-2 arasında doğrudan kablo YOKTUR; yol SP1 üzerinden gider. */
  const direct = s.wires.some((w) => {
    const k = [w.endA, w.endB].map((e) => e.kind + ':' + e.refId).sort().join('|');
    return k === ['connector:' + connBy(s, 'J1').id, 'connector:' + j3.id].sort().join('|');
  });
  ok(!direct, 'test kurgusu bozuk: doğrudan kablo varmış');
  eq(HPinPropagate.apply(s, connEnd(s, 'J1', 3)), 1, 'ek noktası aşılamadı');
  eq(sigPin(connBy(s, 'J3'), 1).signal, 'ADC1_GND');
});
t('yayma terminal üzerinden de geçer (GND1 -> E1)', () => {
  const s = demo();
  termBy(s, 'E1').signal = '';
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 3));
  ok(labels(p.targets).indexOf('E1') >= 0, 'terminal hedef sayılmamış: ' + labels(p.targets));
  HPinPropagate.apply(s, connEnd(s, 'J1', 3));
  eq(termBy(s, 'E1').signal, 'ADC1_GND', 'terminalin signal alanına yazılmadı');
});
t('eleman bacağı (component pin) da hedeftir', () => {
  const s = demo();
  const d1 = compBy(s, 'D1');
  const katot = 'D1-' + d1.pins[1].num;          /* diyot bacakları A / K numaralıdır */
  d1.pins[1].signal = '';                        /* katot boş: J3-1 tarafından doldurulmalı */
  const j3end = { kind: 'connector', refId: connBy(s, 'J3').id, pinId: sigPin(connBy(s, 'J3'), 0).id };
  const p = HPinPropagate.preview(s, j3end);
  ok(p.ok, p.reason);
  ok(labels(p.targets).indexOf(katot) >= 0, 'eleman bacağı hedef sayılmamış: ' + labels(p.targets));
  /* D1'in iki yakası BİLEREK ayrı nettir: anot bu listede görünmemeli. */
  const anot = 'D1-' + d1.pins[0].num;
  ok(!labels(p.targets.concat(p.conflicts, p.sameName)).some((l) => l === anot),
    'diyodun iki yakası aynı nete girmiş');
  eq(HPinPropagate.apply(s, j3end), 1);
  eq(compBy(s, 'D1').pins[1].signal, 'PWR_28V');
});

console.log('\n=== Dallanma noktası yaymayı durdurur (bilerek) ===');
t('dallanma noktasının ötesindeki uçlara yazılmaz', () => {
  const s = demo();
  const j2 = connBy(s, 'J2');
  sigPin(j2, 2).signal = '';                     /* BP1'in ÖTESİNDE, boş */
  /* J1-3 — BP1 — J2-3 : ortadaki BP1 dallanma noktasıdır. */
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 2));
  ok(p.ok, p.reason);
  eq(p.targets.length, 0, 'dallanma noktası aşılmış');
  ok(p.stoppedAtBreakout.indexOf('BP1') >= 0, 'durulan nokta bildirilmemiş');
  eq(HPinPropagate.apply(s, connEnd(s, 'J1', 2), { overwrite: true }), 0);
  eq(sigPin(connBy(s, 'J2'), 2).signal, '', 'dallanma ötesine yazılmış');
});
t('ek noktasında durma bildirimi ÇIKMAZ (splice geçilir)', () => {
  const s = demo();
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 3));
  eq(p.stoppedAtBreakout.length, 0, 'ek noktası dallanma sanılmış');
});

console.log('\n=== Gövde (SH) pini ne kaynak ne hedeftir ===');
t('gövde pininden yayma reddedilir', () => {
  const s = demo();
  const sh = HSchema.shellPin(connBy(s, 'J1'));
  const p = HPinPropagate.preview(s, { kind: 'connector', refId: connBy(s, 'J1').id, pinId: sh.id });
  eq(p.ok, false, 'gövde pininden yayma açıldı');
  ok(/Gövde/.test(p.reason), 'gerekçe gövde pinini anlatmıyor: ' + p.reason);
});
t('gövde pini hedef sayılmaz, skipped listesine düşer', () => {
  const s = demo();
  const sh = HSchema.shellPin(connBy(s, 'J1'));
  sh.signal = '';                                 /* boş bile olsa yazılmamalı */
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 3));   /* SH ile aynı nette */
  ok(p.ok, p.reason);
  ok(!labels(p.targets).some((l) => /SH/.test(l)), 'gövde pini hedef sayılmış');
  ok(p.skipped.length > 0, 'atlanan uç bildirilmemiş');
  HPinPropagate.apply(s, connEnd(s, 'J1', 3), { overwrite: true });
  eq(HSchema.shellPin(connBy(s, 'J1')).signal, '', 'gövde pinine ad yazılmış');
});

console.log('\n=== Demet noktalarına ad yazılmaz ===');
t('splice / şase noktaları hedef listesine girmez', () => {
  const s = demo();
  const p = HPinPropagate.preview(s, connEnd(s, 'J1', 3));
  const all = p.targets.concat(p.conflicts, p.sameName, p.skipped);
  ok(!all.some((x) => x.kind === 'node'), 'demet noktası hedef sayılmış');
  ok(!('signal' in nodeBy(s, 'SP1')), 'ek noktasında signal alanı belirmiş');
});

console.log('\n=== Net tanımı core/drc.js ile aynı ===');
t('preview aynı neti bulur (HDrc.nets ile tutarlı)', () => {
  const s = demo();
  const j1 = connBy(s, 'J1');
  const pinId = sigPin(j1, 3).id;
  const net = HDrc.nets(s).find((n) => n.ends.some((e) =>
    e.kind === 'connector' && e.refId === j1.id && e.pin && e.pin.id === pinId));
  ok(net, 'DRC bu ucu bir nette görmüyor');
  const p = HPinPropagate.preview(s, { kind: 'connector', refId: j1.id, pinId: pinId });
  const drcEnds = net.ends.filter((e) => e.kind !== 'node').length - 1;   /* kaynak hariç */
  const mine = p.targets.length + p.conflicts.length + p.sameName.length + p.skipped.length;
  eq(mine, drcEnds, 'uç sayısı DRC ağıyla tutmuyor');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' kaldı\n');
process.exit(fail ? 1 : 0);

/* PDF dışa aktarma kapısı (core/exportgate.js) testleri
 *
 * Kapının işi belge üretimini DURDURMAKTIR; bu yüzden asıl doğrulanması gereken
 * şey "hangi durumda geçirmediği"dir. Paket üç şeyi bekçiler:
 *
 *   1. Kritik DRC hatası varken kapı AÇILMAZ.
 *   2. Zorunlu antet alanı boşken ya da yer tutucu değerdeyken kapı AÇILMAZ.
 *   3. Yalnızca uyarı varken kapı AÇILIR (onay bloğu eksikliği belgeyi durdurmaz).
 *
 * Bir alanın engelden uyarıya (veya tersine) sessizce kayması üretim sürecini
 * değiştirir; bu yüzden iki listenin içeriği de tek tek doğrulanır.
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
  'core/migrate.js', 'data/teststd.js', 'core/derive.js', 'core/drc-config.js', 'core/drc-connectivity.js',
  'core/drc-engineering.js', 'core/drc.js', 'core/exportgate.js',
  'core/cirris.js', 'core/demo.js'].forEach(load);

const { HSchema, HDerive, HDrc, HExportGate, HDemo, HCutLength, HMigrate, HCirris } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* Kapıdan GEÇEN bir proje: demo tasarımı + antedi tamamen doldurulmuş.
 * Her testte taze üretilir ki testler birbirini kirletmesin. */
function goodState() {
  const s = HDemo.build();
  s.meta.description = 'Sensör arayüz kablo demeti';
  s.meta.partNumber = 'HW-1042-01';
  s.meta.drawingNumber = 'HW-1042-01WW';
  s.meta.revision = '-';
  s.meta.date = '2026-08-21';
  s.meta.sheetSize = 'A3';
  s.meta.scale = 'YOK';
  s.meta.classification = 'HİZMETE ÖZEL';
  s.meta.drawnBy = 'M. A. Hasiloglu';
  return s;
}

const codes = (list) => list.map((f) => f.code);
const has = (list, code) => codes(list).indexOf(code) >= 0;

console.log('\n=== Temel sözleşme ===');
t('check() beklenen alanları döndürür', () => {
  const r = HExportGate.check(goodState());
  ok(typeof r.ok === 'boolean', 'ok yok');
  ok(Array.isArray(r.blockers), 'blockers dizi değil');
  ok(Array.isArray(r.warnings), 'warnings dizi değil');
  ok(Array.isArray(r.drcErrors), 'drcErrors dizi değil');
});
t('ok, blockers listesinin boşluğuyla aynı şeyi söyler', () => {
  const r = HExportGate.check(goodState());
  eq(r.ok, r.blockers.length === 0);
});
t('check() proje durumunu değiştirmez', () => {
  const s = goodState();
  const before = JSON.stringify(s);
  HExportGate.check(s);
  eq(JSON.stringify(s), before, 'durum değişti');
});
t('bozuk durum kapıyı kapatır, çökmez', () => {
  eq(HExportGate.check(null).ok, false);
  eq(HExportGate.check({}).ok, false);
  ok(has(HExportGate.check({}).blockers, 'project-invalid'));
});

console.log('\n=== Antedi tam, hatasız proje geçer ===');
t('demo + dolu antet kapıdan geçer', () => {
  const r = HExportGate.check(goodState());
  ok(r.ok, 'engeller: ' + codes(r.blockers).join(', '));
});
t('geçen projede bile onay bloğu uyarısı çıkar', () => {
  const r = HExportGate.check(goodState());
  ok(has(r.warnings, 'meta-advised:projectManager'), 'onay uyarısı yok');
  ok(r.ok, 'uyarı engele dönüşmüş');
});

console.log('\n=== 1. Kritik DRC hatası kapıyı kapatır ===');
t('boşta kalan kablo ucu PDF üretimini durdurur', () => {
  const s = goodState();
  /* Bir kablonun B ucunu var olmayan konektöre bağla: wire-dangling-end. */
  s.wires[0].endB = { kind: 'connector', refId: 'yok-boyle-bir-konektor', pinId: 'yok' };
  const r = HExportGate.check(s);
  eq(r.ok, false, 'kapı açık kaldı');
  ok(r.drcErrors.length > 0, 'kritik bulgu sayılmamış');
  ok(codes(r.blockers).some((c) => c.indexOf('drc-error:') === 0), 'DRC engeli yok');
});
t('kritik hata kural başına tek satır olur, bulgu başına değil', () => {
  const s = goodState();
  /* Aynı hatayı çok sayıda kabloda üret. */
  s.wires.forEach((w) => { w.endB = { kind: 'connector', refId: 'yok-boyle-bir-konektor', pinId: 'yok' }; });
  const r = HExportGate.check(s);
  const drcBlockers = r.blockers.filter((b) => b.code.indexOf('drc-error:') === 0);
  ok(r.drcErrors.length > drcBlockers.length, 'gruplama yapılmamış');
  const uniq = new Set(drcBlockers.map((b) => b.code));
  eq(uniq.size, drcBlockers.length, 'aynı kural iki kez engel olmuş');
});
t('DRC uyarısı engel değil, uyarıdır', () => {
  const s = goodState();
  const r = HExportGate.check(s);
  if (r.drc && r.drc.warning > 0) {
    ok(has(r.warnings, 'drc-warning'), 'uyarı listelenmemiş');
    ok(!has(r.blockers, 'drc-warning'), 'uyarı engele yazılmış');
  }
});
t('denetim modülü yoksa kapı KAPALI kalır (fail closed)', () => {
  const saved = sandbox.HDrc;
  sandbox.HDrc = null;
  try {
    const r = HExportGate.check(goodState());
    eq(r.ok, false, 'denetimsiz geçti');
    ok(has(r.blockers, 'drc-unavailable'));
  } finally { sandbox.HDrc = saved; }
});
t('denetim çökerse kapı KAPALI kalır', () => {
  const saved = sandbox.HDrc;
  sandbox.HDrc = { check: () => { throw new Error('bilerek'); }, ruleById: () => null };
  try {
    const r = HExportGate.check(goodState());
    eq(r.ok, false, 'çökmüş denetimle geçti');
    ok(has(r.blockers, 'drc-crashed'));
  } finally { sandbox.HDrc = saved; }
});

console.log('\n=== 2. Eksik antet kapıyı kapatır ===');
HExportGate.META_REQUIRED.forEach((f) => {
  t('zorunlu alan boş: ' + f.tr + ' → engel', () => {
    const s = goodState();
    s.meta[f.key] = '';
    const r = HExportGate.check(s);
    eq(r.ok, false, f.key + ' boşken geçti');
    ok(has(r.blockers, 'meta-empty:' + f.key), f.key + ' engeli üretilmedi');
  });
});
t('yalnızca boşluk karakteri dolu sayılmaz', () => {
  const s = goodState();
  s.meta.drawnBy = '   ';
  const r = HExportGate.check(s);
  ok(has(r.blockers, 'meta-empty:drawnBy'), 'boşluk dolu sayıldı');
});
t('zorunlu alan listesi beklenen alanları içerir', () => {
  const keys = HExportGate.META_REQUIRED.map((f) => f.key);
  ['description', 'partNumber', 'drawingNumber', 'revision', 'date',
    'classification', 'drawnBy'].forEach((k) => {
    ok(keys.indexOf(k) >= 0, k + ' zorunlu listede yok');
  });
  eq(keys.length, 7, 'zorunlu alan sayısı değişmiş');
});
t('eskiden kaydedilen ölçek bilgisi boşsa PDF açılır ve veri korunur', () => {
  const s = goodState();
  s.meta.scale = '';
  const result = HExportGate.check(s);
  ok(result.ok && !has(result.blockers, 'meta-empty:scale'));
  eq(s.meta.scale, '');
});
t('eski boş sayfa boyutu sabit A4 PDF çıktısını engellemez', () => {
  const s = goodState();
  s.meta.sheetSize = '';
  ok(!has(HExportGate.check(s).blockers, 'meta-empty:sheetSize'));
  eq(s.meta.sheetSize, '', 'eski metadata değişti');
});
t('onay bloğu adları zorunlu DEĞİLDİR', () => {
  const keys = HExportGate.META_REQUIRED.map((f) => f.key);
  ['groupLeader', 'configuration', 'quality', 'projectManager', 'designerName']
    .forEach((k) => ok(keys.indexOf(k) < 0, k + ' engele alınmış — gözden geçirme belgesi üretilemez'));
});
t('her zorunlu alanın gerekçesi ve antet kutusu vardır', () => {
  HExportGate.META_REQUIRED.concat(HExportGate.META_ADVISED).forEach((f) => {
    ok(f.tr && f.elId && f.why, f.key + ' eksik tanım');
  });
});

console.log('\n=== Fiziksel boy: üretim için eksik veya belirsiz ölçü ===');
t('100 mm parça boyu silinince BOM, kesim ve üretim PDF tutarlı kalır', () => {
  const s = goodState();
  const wire = s.wires[0];
  wire.partNumber = 'QA-WIRE-MEASURED';
  wire.sleeveType = 'braid';
  HSchema.syncSegments(s);
  const path = HSchema.wireSegmentPath(s, wire);
  ok(path.length === 1 && path[0].segment, 'tek parça bulunamadı');
  const segment = path[0].segment;
  segment.lengthMm = 100;
  HSchema.setWireLengthMode(s, wire, 'segment');
  HDerive.syncBom(s);
  const row = s.bom.find((value) => value.partNumber === wire.partNumber);
  eq(row.qty, 100);
  ok(HExportGate.check(s).ok);
  segment.lengthMm = 0;
  HSchema.syncWireLengths(s);

  // Persisted derived quantities are refreshed on open. Locked and manual rows
  // are user inputs, so this step preserves their quantities and notes.
  row.notes = 'QA user note';
  const originalId = row.id;
  const locked = { ...row, id: 'QA-locked', locked: true };
  const manual = { ...row, id: 'QA-manual', auto: false };
  s.bom.push(locked, manual);
  HDerive.refreshMeasuredBomRows(s);
  eq(row.qty, '');
  eq(row.lengthIssue, 'missing-length');
  eq(row.id, originalId);
  eq(row.notes, 'QA user note');
  eq(locked.qty, 100);
  eq(manual.qty, 100);
  HDerive.syncBom(s);
  eq(row.qty, '');
  eq(wire.lengthMm, 100);
  eq(HCutLength.forWire(s, wire).routeMm, null);
  eq(HCutLength.forWire(s, wire).cutMm, null);
  ok(HDrc.check(s).findings.some((f) => f.ruleId === 'length-missing' && f.entity.refId === wire.id));
  ok(has(HExportGate.check(s).blockers, 'physical-length:length-missing'));
  segment.lengthMm = 125;
  HDerive.syncBom(s);
  eq(row.qty, 125);
  eq(row.lengthIssue, '');
  ok(HExportGate.check(s).ok);

  segment.lengthMm = 0;
  const terminal = HSchema.addTerminal(s, { type: 'loose' });
  ok(HSchema.reconnectWire(s, wire.id, 'endB', { kind: 'terminal', refId: terminal.id }).ok);
  eq(wire.lengthMode, 'manual');
  eq(wire.lengthMm, null);
  eq(HCutLength.forWire(s, wire).routeMm, null);
});

t('yeni tel ve eksik v2 boyu bilinmiyor, kaydedilmiş 300 mm korunuyor', () => {
  const s = goodState();
  const [a, b] = s.connectors;
  const wire = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: a.id, pinId: a.pins[0].id },
    endB: { kind: 'connector', refId: b.id, pinId: b.pins[0].id },
    partNumber: 'QA-WIRE-NEW'
  });
  const companion = HSchema.addWire(s, {
    endA: wire.endA, endB: wire.endB, partNumber: wire.partNumber, lengthMm: 300
  });
  eq(wire.lengthMm, null);
  eq(HCutLength.forWire(s, wire).cutMm, null);
  HDerive.syncBom(s);
  eq(s.bom.find((row) => row.partNumber === wire.partNumber).qty, '');
  eq(HSchema.effectiveWireLength(s, companion), 300);
  const legacy = JSON.parse(JSON.stringify(s));
  delete legacy.wires.find((value) => value.id === wire.id).lengthMm;
  const reopened = HMigrate.migrate(legacy);
  eq(HSchema.findWire(reopened, wire.id).lengthMm, null);
  eq(HSchema.effectiveWireLength(reopened, HSchema.findWire(reopened, companion.id)), 300);
});

t('bozuk 250 mm rota başka telin 100 mm doğrudan parçasına düşmez', () => {
  const s = goodState();
  const [a, b] = s.connectors;
  const point = HSchema.addNode(s, {});
  const endA = { kind: 'connector', refId: a.id, pinId: a.pins[0].id };
  const endB = { kind: 'connector', refId: b.id, pinId: b.pins[0].id };
  const routed = HSchema.addWire(s, { endA, endB, route: [point.id], partNumber: 'QA-WIRE-ROUTED' });
  const direct = HSchema.addWire(s, { endA, endB, lengthMm: 100 });
  HSchema.syncSegments(s);
  HSchema.wireSegmentPath(s, routed).forEach((step) => { step.segment.lengthMm = 125; });
  HSchema.setWireLengthMode(s, routed, 'segment');
  eq(HSchema.effectiveWireLength(s, routed), 250);
  eq(HSchema.effectiveWireLength(s, direct), 100);
  routed.route[0] = 'qa-invalid-point';
  HDerive.syncBom(s);
  eq(HSchema.wireSegmentPath(s, routed).length, 0);
  eq(HSchema.wireLength(s, routed).status, 'invalid-route');
  eq(HCutLength.forWire(s, routed).routeMm, null);
  eq(s.bom.find((row) => row.partNumber === routed.partNumber).qty, '');
  ok(has(HExportGate.check(s).blockers, 'physical-length:length-missing'));
});

console.log('\n=== 3. Yer tutucu değerler ===');
t('varsayılan boş projede Parça No yer tutucusu engeldir', () => {
  const s = HSchema.createEmpty();
  const r = HExportGate.check(s);
  eq(r.ok, false);
  ok(has(r.blockers, 'meta-placeholder:partNumber'), 'partNumber yer tutucusu geçmiş');
  ok(has(r.blockers, 'meta-placeholder:drawingNumber'), 'drawingNumber yer tutucusu geçmiş');
});
t('gerçek numara girilince yer tutucu engeli kalkar', () => {
  const s = goodState();
  const r = HExportGate.check(s);
  ok(!codes(r.blockers).some((c) => c.indexOf('meta-placeholder:') === 0), 'yer tutucu engeli sürüyor');
});
t('proje adı varsayılanı engel değil, uyarıdır', () => {
  const s = goodState();
  s.meta.projectName = 'Yeni Harness Projesi';
  const r = HExportGate.check(s);
  ok(has(r.warnings, 'meta-placeholder-advised:projectName'), 'uyarı yok');
  ok(r.ok, 'proje adı engele dönüşmüş');
});

console.log('\n=== Boş proje ===');
t('boş proje engeldir', () => {
  const s = HSchema.createEmpty();
  const r = HExportGate.check(s);
  ok(has(r.blockers, 'project-empty'), 'boş proje engeli yok');
});
t('tek konektör eklenince boş proje engeli kalkar', () => {
  const s = HSchema.createEmpty();
  HSchema.addConnector(s, { refDes: 'J1', name: 'Test', gender: 'pin', x: 0, y: 0, pinCount: 2 });
  const r = HExportGate.check(s);
  ok(!has(r.blockers, 'project-empty'), 'boş proje engeli sürüyor');
});

console.log('\n=== Revizyon izlenebilirliği ===');
t('geçmişte olmayan revizyon uyarı üretir', () => {
  const s = goodState();
  s.meta.revision = 'C';
  const r = HExportGate.check(s);
  ok(has(r.warnings, 'rev-not-in-history'), 'uyarı yok');
  ok(!has(r.blockers, 'rev-not-in-history'), 'engele yazılmış');
});
t('geçmişte olan revizyon uyarı üretmez', () => {
  const s = goodState();
  s.revisionHistory.push({ id: 'rev-c', no: 'C', date: '2026-08-21', bs: '-', tr: '-', description: 'Test' });
  s.meta.revision = 'C';
  const r = HExportGate.check(s);
  ok(!has(r.warnings, 'rev-not-in-history'), 'yanlış uyarı');
});

console.log('\n=== Bulgu biçimi ===');
t('her bulguda kod, tür ve mesaj vardır', () => {
  const r = HExportGate.check(HSchema.createEmpty());
  r.blockers.concat(r.warnings).forEach((f) => {
    ok(f.code, 'kod yok');
    ok(['meta', 'drc', 'project'].indexOf(f.kind) >= 0, 'geçersiz tür: ' + f.kind);
    ok(f.message && f.message.length > 3, 'mesaj yok: ' + f.code);
  });
});
t('antet bulguları düzeltilecek kutuyu gösterir', () => {
  const s = goodState();
  s.meta.drawnBy = '';
  const f = HExportGate.check(s).blockers.filter((x) => x.code === 'meta-empty:drawnBy')[0];
  ok(f.focus && f.focus.type === 'antet', 'odak hedefi yok');
  eq(f.focus.elId, 'metaDrawnBy');
});
t('antet odak kimlikleri arayüzde gerçekten vardır', () => {
  /* elId değerleri index.html'deki giriş kutularıyla eşleşmezse "Antette
   * düzelt" düğmesi hiçbir yere gitmez — bu sessiz bir kırılmadır. */
  const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
  HExportGate.META_REQUIRED
    .concat(HExportGate.META_ADVISED)
    .concat(HExportGate.PLACEHOLDERS)
    .concat(HExportGate.PLACEHOLDER_ADVISED)
    .forEach((f) => {
      ok(html.indexOf('id="' + f.elId + '"') >= 0, f.elId + ' index.html içinde yok');
    });
});

console.log('\n=== Yükleme sırası ===');
t('exportgate.js index.html\'de drc.js\'ten sonra yüklenir', () => {
  const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
  const iDrc = html.indexOf('core/drc.js');
  const iGate = html.indexOf('core/exportgate.js');
  ok(iDrc >= 0, 'drc.js yüklenmiyor');
  ok(iGate >= 0, 'exportgate.js yüklenmiyor');
  ok(iGate > iDrc, 'exportgate.js drc.js\'ten önce geliyor');
});
t('app.js PDF üretimini kapıdan geçiriyor', () => {
  const js = fs.readFileSync(path.join(R, 'app.js'), 'utf8');
  ok(js.indexOf('HExportGate.check') >= 0, 'kapı çağrılmıyor');
  ok(js.indexOf('buildAndSendPdf') >= 0, 'üretim ayrı işleve alınmamış');
  /* buildPdfHtml YALNIZCA kapıdan sonraki işlevden çağrılmalı. Yorum satırları
   * sayıma girmesin diye önce ayıklanır — açıklama metninde geçen ad çağrı değildir. */
  const code = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const calls = code.split('HPdf.buildPdfHtml').length - 1;
  eq(calls, 1, 'buildPdfHtml birden fazla yerden çağrılıyor — kapı atlanabilir');
});

/* ================= Cirris test çıktısı kapısı (checkCirris) =================
 *
 * Aynı dosyadaki İKİNCİ kapı, aynı pakette sınanır: ikisi bir arada durmazsa
 * biri değişirken diğerinin ne beklediği gözden kaçar.
 *
 * Bu bölümün asıl konusu, iki kapının AYRILDIĞI yerlerdir. Aynı davrandıkları
 * yerler (bulgu biçimi, fail closed, gruplama) zaten yukarıda sınanıyor;
 * burada sorulan şudur: Cirris kapısı PDF kapısından FAZLA neyi istiyor,
 * ve PDF'in istediği hangi şeyleri İSTEMİYOR?
 */

console.log('\n=== Cirris kapısı: temel sözleşme ===');

/* Cirris kapısından ENGELSİZ geçen proje. PDF kapısının aksine antedin
 * tamamı dolu DEĞİLDİR — yalnızca izlenebilirlik alanları. Bu bilinçlidir:
 * aşağıdaki testlerin bir kısmı tam da bunun yettiğini bekçiliyor. */
function cirrisState() {
  const s = HDemo.build();
  s.meta.drawingNumber = 'HW-1042-01WW';
  s.meta.revision = '-';
  return s;
}

/* Tek erişim noktalı ağ: J1'in bir pini gömülü bir ek noktasına gidiyor.
 * Cihaz akımı bir noktadan verip başkasından okur; tek uçlu ağ ölçülemez. */
function singleAccessState() {
  const s = cirrisState();
  const j = HSchema.addConnector(s, { refDes: 'J9', name: 'Tek Uç', gender: 'pin', x: 0, y: 0, pinCount: 1 });
  const sp = HSchema.addNode(s, { type: 'splice', refDes: 'SP9' });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j.id, pinId: HSchema.signalPins(j)[0].id },
    endB: { kind: 'node', refId: sp.id },
    lengthMm: 200, awg: '22'
  });
  return s;
}

t('checkCirris() check() ile AYNI sözleşmeyi döndürür', () => {
  const r = HExportGate.checkCirris(cirrisState());
  ok(typeof r.ok === 'boolean', 'ok yok');
  ok(Array.isArray(r.blockers), 'blockers dizi değil');
  ok(Array.isArray(r.warnings), 'warnings dizi değil');
  ok(Array.isArray(r.drcErrors), 'drcErrors dizi değil');
  eq(r.ok, r.blockers.length === 0, 'ok, blockers boşluğuyla aynı şeyi söylemeli');
});

t('checkCirris() proje durumunu değiştirmez', () => {
  const s = cirrisState();
  const before = JSON.stringify(s);
  HExportGate.checkCirris(s);
  eq(JSON.stringify(s), before, 'durum değişti');
});

t('bozuk durum kapıyı kapatır, çökmez', () => {
  eq(HExportGate.checkCirris(null).ok, false);
  eq(HExportGate.checkCirris({}).ok, false);
  ok(has(HExportGate.checkCirris({}).blockers, 'project-invalid'));
});

t('sağlam proje + izlenebilirlik alanları → kapı AÇIK', () => {
  const r = HExportGate.checkCirris(cirrisState());
  ok(r.ok, 'engeller: ' + codes(r.blockers).join(', '));
});

t('boş proje engeldir', () => {
  const r = HExportGate.checkCirris(HSchema.createEmpty());
  ok(has(r.blockers, 'project-empty'), 'boş proje engeli yok');
});

console.log('\n=== Cirris kapısı: iki kapının AYRILDIĞI yer ===');

t('Tek erişimli ağ, Cirris test profilinde engel olarak değerlendirilir', () => {
  /* Bu testin bekçilediği şey bir davranış farkı DEĞİL, bir GEREKÇE farkıdır:
   * DRC'de kural uyarıdır ve orada doğrudur (tek uçlu ağ pekâlâ tasarlanmış
   * olabilir). Ama süreklilik ÖLÇÜMÜ iki uç ister — o ağ Cirris'te ya hiç
   * sınanmaz ya da ölçülemeyen bir satır üretir. Biri gelip iki kapıyı
   * "tutarlılık olsun" diye eşitlerse bu test kırılır. */
  const s = singleAccessState();

  /* Önce kuralın gerçekten tetiklendiğini ve DRC'de UYARI olduğunu doğrula —
   * yoksa test, kural hiç çalışmadığı için de "geçebilir". */
  const findings = HDrc.check(s, { profile: 'test' }).findings
    .filter((f) => f.ruleId === 'net-single-access-point');
  ok(findings.length > 0, 'kural hiç tetiklenmemiş — test kendini kandırıyor');
  eq(findings[0].severity, 'warning', 'DRC seviyesi değişmiş');

  const cir = HExportGate.checkCirris(s);
  eq(cir.ok, false, 'ölçülemez ağ Cirris kapısından geçti');
  ok(has(cir.blockers, 'cirris-untestable:net-single-access-point'),
    'yükseltme yapılmamış: ' + codes(cir.blockers).join(', '));

  const pdf = HExportGate.check(s);
  ok(!has(pdf.blockers, 'cirris-untestable:net-single-access-point'),
    'yükseltme PDF kapısına sızmış');
  ok(!codes(pdf.blockers).some((c) => c.indexOf('net-single-access-point') >= 0),
    'PDF kapısı bu kuralı engele çevirmiş');
});

t('yükseltilen bulgu hem engel hem uyarı olarak sayılmaz', () => {
  /* Aynı bulgu iki listede birden görünürse kip kendi kendisiyle çelişir. */
  const r = HExportGate.checkCirris(singleAccessState());
  const w = r.warnings.filter((f) => f.code === 'drc-warning')[0];
  const all = HDrc.check(singleAccessState(), { profile: 'test' }).summary.warning;
  if (w) {
    const n = parseInt(w.message.replace(/\D+/g, ''), 10);
    ok(n < all, 'yükseltilenler uyarı sayısından düşülmemiş (' + n + ' / ' + all + ')');
  }
});

t('DRC uyarıları Cirris kapısını DURDURMAZ', () => {
  const r = HExportGate.checkCirris(cirrisState());
  ok(r.ok, 'uyarılı ama geçerli proje durdurulmuş');
  ok(r.warnings.length > 0, 'demo projede uyarı bekleniyordu');
});

t('PDF\'in zorunlu antet alanları Cirris\'i ENGELLEMEZ', () => {
  /* Cirris çıktısı bir çizim değil makine dosyasıdır: anteti yoktur, basılmaz,
   * imzalanmaz. Bu alanları burada zorunlu yapmak, çıktıyla ilgisi olmayan
   * işleri dayatmak olurdu — ve gereksiz kapı, atlanacak kapıdır. */
  const irrelevant = ['description', 'scale', 'sheetSize', 'classification',
    'drawnBy', 'date', 'partNumber'];
  irrelevant.forEach((key) => {
    const s = cirrisState();
    s.meta[key] = '';
    const cir = HExportGate.checkCirris(s);
    ok(cir.ok, key + ' boşken Cirris kapısı kapandı: ' + codes(cir.blockers).join(', '));
    /* Aynı alan PDF kapısını GERÇEKTEN durduruyor mu? Durdurmuyorsa bu test
     * bir fark kanıtlamıyor demektir. */
    eq(HExportGate.check(s).ok, false, key + ' PDF kapısını da durdurmuyor');
  });
});

t('Cirris\'in zorunlu alanları PDF listesinin kopyası DEĞİL', () => {
  const cir = HExportGate.CIRRIS_META_REQUIRED.map((f) => f.key);
  eq(cir.length, 2, 'Cirris zorunlu alan sayısı değişmiş');
  ok(cir.indexOf('drawingNumber') >= 0);
  ok(cir.indexOf('revision') >= 0);
  ok(HExportGate.META_REQUIRED.length > cir.length, 'PDF kapısı daralmış');
  /* Gerekçeler de ayrı yazılmalı: PDF'inki antetteki hücreye, Cirris'inki
   * dosyanın kendisine atıf yapar. */
  HExportGate.CIRRIS_META_REQUIRED.forEach((f) => {
    ok(f.tr && f.elId && f.why, f.key + ' eksik tanım');
    const pdf = HExportGate.META_REQUIRED.filter((x) => x.key === f.key)[0];
    ok(pdf && pdf.why !== f.why, f.key + ' gerekçesi PDF\'ten kopyalanmış');
  });
});

console.log('\n=== Cirris kapısı: izlenebilirlik ===');

HExportGate.CIRRIS_META_REQUIRED.forEach((f) => {
  t('zorunlu alan boş: ' + f.tr + ' → engel', () => {
    const s = cirrisState();
    s.meta[f.key] = '';
    const r = HExportGate.checkCirris(s);
    eq(r.ok, false, f.key + ' boşken geçti');
    ok(has(r.blockers, 'meta-empty:' + f.key), f.key + ' engeli üretilmedi');
  });
});

t('yalnızca boşluk karakteri dolu sayılmaz', () => {
  const s = cirrisState();
  s.meta.revision = '   ';
  ok(has(HExportGate.checkCirris(s).blockers, 'meta-empty:revision'), 'boşluk dolu sayıldı');
});

t('yer tutucu Doküman No engeldir (dosya adına da geçer)', () => {
  const s = cirrisState();
  s.meta.drawingNumber = '999-99-9999-99WW';
  const r = HExportGate.checkCirris(s);
  eq(r.ok, false, 'yer tutucu numarayla geçti');
  ok(has(r.blockers, 'meta-placeholder:drawingNumber'));
});

t('Cirris\'in istemediği alanın yer tutucusu Cirris\'i durdurmaz', () => {
  /* partNumber yer tutucusu PDF'i durdurur (antede basar), Cirris'i durdurmaz
   * (test programında yeri yoktur). Yer tutucu listesi ORTAK ama uygulandığı
   * alan kümesi kapıya göre farklıdır. */
  const s = cirrisState();
  s.meta.partNumber = '999-99-9999-99';
  ok(HExportGate.checkCirris(s).ok, 'partNumber yer tutucusu Cirris\'i durdurdu');
  ok(has(HExportGate.check(s).blockers, 'meta-placeholder:partNumber'),
    'aynı değer PDF kapısını durdurmuyor — test bir fark kanıtlamıyor');
});

console.log('\n=== Cirris kapısı: test edilebilirlik önce gelir ===');

t('test edilebilirlik engelleri kind=testability taşır', () => {
  const r = HExportGate.checkCirris(singleAccessState());
  const test = r.blockers.filter((f) => f.kind === 'testability');
  ok(test.length > 0, 'testability türü hiç üretilmemiş');
});

t('test edilebilirlik engelleri listenin BAŞINDA', () => {
  /* Kip onları ayrı ve önce gösterir; sıra kaybolursa "ağ ölçülemez" satırı
   * bir kablo hatasının arasında kaybolur. */
  const s = singleAccessState();
  /* Test edilebilirlik DIŞINDA bir kritik hata da üret. */
  s.wires[0].endB = { kind: 'connector', refId: 'yok-boyle-bir-konektor', pinId: 'yok' };
  const r = HExportGate.checkCirris(s);
  const kinds = r.blockers.map((f) => f.kind);
  const lastTest = kinds.lastIndexOf('testability');
  const firstDrc = kinds.indexOf('drc');
  ok(lastTest >= 0 && firstDrc >= 0, 'iki tür de üretilmeli: ' + kinds.join(','));
  ok(lastTest < firstDrc, 'test edilebilirlik bulguları önde değil: ' + kinds.join(','));
});

t('net-no-access-point zaten error — engel olarak geçer', () => {
  const s = cirrisState();
  const sp1 = HSchema.addNode(s, { type: 'splice', refDes: 'SP7' });
  const sp2 = HSchema.addNode(s, { type: 'splice', refDes: 'SP8' });
  HSchema.addWire(s, {
    endA: { kind: 'node', refId: sp1.id }, endB: { kind: 'node', refId: sp2.id },
    lengthMm: 100, awg: '22'
  });
  const r = HExportGate.checkCirris(s);
  eq(r.ok, false);
  ok(has(r.blockers, 'drc-error:net-no-access-point'));
  eq(r.blockers.filter((f) => f.code === 'drc-error:net-no-access-point')[0].kind, 'testability');
});

t('net-behind-component bilgi bulgusudur — durdurmaz, söylenir', () => {
  const r = HExportGate.checkCirris(cirrisState());
  ok(r.ok, 'bilgi bulgusu kapıyı kapatmış');
  ok(has(r.warnings, 'testability-info:net-behind-component'),
    'bilgi bulgusu hiç söylenmemiş: ' + codes(r.warnings).join(', '));
});

t('gruplanan uyarı/bilgi satırları "kritik" demez', () => {
  /* Uyarı seviyesindeki bir bulguya "kritik bulgu" demek, kullanıcıya
   * seviyesi hakkında yanlış bilgi verir ve engel/uyarı ayrımını bulanıklaştırır. */
  const r = HExportGate.checkCirris(cirrisState());
  r.warnings.filter((f) => f.code.indexOf('testability-info:') === 0).forEach((f) => {
    ok(f.message.indexOf('kritik') < 0, 'bilgi bulgusuna kritik denmiş: ' + f.message);
  });
});

console.log('\n=== Cirris kapısı: hata durumunda KAPALI ===');

t('denetim modülü yoksa kapı KAPALI kalır', () => {
  const saved = sandbox.HDrc;
  sandbox.HDrc = null;
  try {
    const r = HExportGate.checkCirris(cirrisState());
    eq(r.ok, false, 'denetimsiz geçti');
    ok(has(r.blockers, 'drc-unavailable'));
  } finally { sandbox.HDrc = saved; }
});

t('denetim çökerse kapı KAPALI kalır', () => {
  const saved = sandbox.HDrc;
  sandbox.HDrc = { check: () => { throw new Error('bilerek'); }, ruleById: () => null };
  try {
    const r = HExportGate.checkCirris(cirrisState());
    eq(r.ok, false, 'çökmüş denetimle geçti');
    ok(has(r.blockers, 'drc-crashed'));
  } finally { sandbox.HDrc = saved; }
});

t('denetim okunabilir bir bulgu listesi döndürmezse kapı kapalı kalır', () => {
  const saved = sandbox.HDrc;
  try {
    for (const result of [null, {}, { findings: 'yanlış' }]) {
      sandbox.HDrc = { check: () => result };
      const r = HExportGate.checkCirris(cirrisState());
      eq(r.ok, false);
      ok(has(r.blockers, 'drc-invalid-result'));
    }
  } finally { sandbox.HDrc = saved; }
});

t('kritik DRC hatası kapıyı kapatır ve kural başına tek satır olur', () => {
  const s = cirrisState();
  s.wires.forEach((w) => { w.endB = { kind: 'connector', refId: 'yok-boyle-bir-konektor', pinId: 'yok' }; });
  const r = HExportGate.checkCirris(s);
  eq(r.ok, false, 'kapı açık kaldı');
  const drcBlockers = r.blockers.filter((b) => b.code.indexOf('drc-error:') === 0);
  ok(drcBlockers.length > 0, 'DRC engeli yok');
  ok(r.drcErrors.length > drcBlockers.length, 'gruplama yapılmamış');
  eq(new Set(drcBlockers.map((b) => b.code)).size, drcBlockers.length,
    'aynı kural iki kez engel olmuş');
});

console.log('\n=== Cirris kapısı: bulgu biçimi ve uyarılar ===');

t('her bulguda kod, tür ve mesaj vardır', () => {
  const r = HExportGate.checkCirris(singleAccessState());
  r.blockers.concat(r.warnings).forEach((f) => {
    ok(f.code, 'kod yok');
    ok(['meta', 'drc', 'project', 'testability'].indexOf(f.kind) >= 0, 'geçersiz tür: ' + f.kind);
    ok(f.message && f.message.length > 3, 'mesaj yok: ' + f.code);
  });
});

t('sıcaklık düzeltmesi uyarısı yalnız BİLİNİYORSA çıkar', () => {
  /* Bilinmeyen bir şey hakkında uyarı üretmek gürültüdür; gürültü, gerçek
   * uyarıların okunmamasına yol açar. */
  ok(!has(HExportGate.checkCirris(cirrisState()).warnings, 'cirris-temp-uncorrected'),
    'opts verilmeden uyarı üretilmiş');
  ok(!has(HExportGate.checkCirris(cirrisState(), { tempApplied: true }).warnings,
    'cirris-temp-uncorrected'), 'düzeltme uygulanmışken uyarı üretilmiş');
  ok(has(HExportGate.checkCirris(cirrisState(), { tempApplied: false }).warnings,
    'cirris-temp-uncorrected'), 'düzeltme yokken uyarı üretilmemiş');
});

t('kapı, hesap modülünü (HCirris) çağırmadan çalışır', () => {
  /* Kapı mantığı hesaba bağlanırsa, hesap çökünce kapı da çöker ve dosya
   * denetimsiz kalır. Sıcaklık bilgisi bu yüzden opts ile DIŞARIDAN gelir. */
  const saved = sandbox.HCirris;
  sandbox.HCirris = null;
  try { ok(HExportGate.checkCirris(cirrisState()).ok, 'HCirris olmadan çöktü'); }
  finally { sandbox.HCirris = saved; }
});

t('Cirris analizi olmadan önceki çağıranlar temel denetimi kullanır', () => {
  const r = HExportGate.checkCirris(cirrisState());
  ok(r.ok && r.draft === null);
  ok(!has(r.warnings, 'cirris-hardware-unvalidated'));
});

t('Cirris taslağı eksik limit ve bileşenleri, kapasite aşımını ve nokta çakışmasını bildirir', () => {
  const s = cirrisState();
  const c = s.connectors[0];
  const pins = HSchema.signalPins(c);
  HCirris.setAdapterId(c, 'A-01');
  HCirris.setPoint(c, pins[0].id, 2);
  HCirris.setPoint(c, pins[1].id, 2);
  const analysis = HCirris.analyze(s, { adapterPoints: 1 });
  const before = JSON.stringify([s, analysis]);
  const r = HExportGate.checkCirris(s, { analysis });
  ok(r.ok, 'eksik tezgâh verisi taslağı durdurdu');
  eq(r.draft.format, 'worksheet');
  eq(r.draft.deviceValidated, false);
  eq(r.draft.netCount, analysis.nets.length);
  eq(r.draft.limitCount, 0);
  ok(r.draft.blockingComponentCount > 0, 'test örneğinde eksik bileşen yok');
  const expected = ['cirris-hardware-unvalidated', 'cirris-limits-incomplete', 'cirris-adapter-points-suggested',
    'cirris-adapter:nokta-cakismasi', 'cirris-adapter:kapasite-asimi', 'cirris-temp-uncorrected'];
  expected.forEach(code => ok(has(r.warnings, code), code + ' uyarısı yok'));
  ok(r.warnings.some(f => f.code.startsWith('cirris-component:')), 'bileşen uyarısı yok');
  eq(JSON.stringify([s, analysis]), before, 'kapı veriyi değiştirdi');
});

t('Cirris taslağı kapasite bilinmediğinde haritayı doğrulanmış saymaz', () => {
  const s = cirrisState();
  const analysis = HCirris.analyze(s, { tempC: 20, contactMilliOhm: 5 });
  const r = HExportGate.checkCirris(s, { analysis });
  eq(r.draft.adapterCapacityKnown, false);
  ok(has(r.warnings, 'cirris-adapter-capacity-missing'));
  ok(!has(r.warnings, 'cirris-temp-uncorrected'));
});

t('Okunamayan Cirris analizi dışa aktarımı durdurur', () => {
  const s = cirrisState();
  for (const analysis of [null, {}, { ...HCirris.analyze(s), nets: [] }]) {
    const r = HExportGate.checkCirris(s, { analysis });
    ok(!r.ok);
    ok(has(r.blockers, 'cirris-analysis-unavailable'));
    eq(r.draft, null);
  }
});

t('Cirris hesap sonucu doküman kimliği ve topoloji engellerini kaldırmaz', () => {
  const s = singleAccessState();
  s.meta.drawingNumber = '';
  const r = HExportGate.checkCirris(s, { analysis: HCirris.analyze(s) });
  ok(!r.ok);
  ok(has(r.blockers, 'meta-empty:drawingNumber'));
  ok(has(r.blockers, 'cirris-untestable:net-single-access-point'));
});

t('Çıktı kapıları gerekli denetimi filtreleyerek atlamaz ve kapsamı ayrı tutar', () => {
  const s = cirrisState();
  const opts = { drcOpts: { only: [], skip: ['engineering-voltage-drop', 'engineering-test-groups'], profile: 'design' } };
  s.electricalSettings = { drc: { testGroups: [{ label: 'IR', kind: 'isolation-resistance' }] } };
  ok(has(HExportGate.checkCirris(s, opts).blockers, 'drc-coverage:engineering-test-groups'));
  ok(!has(HExportGate.check(s, opts).blockers, 'drc-coverage:engineering-test-groups'));
  s.electricalSettings.drc = { voltageDrops: [{ label: 'DECLARED CIRCUIT' }] };
  ok(has(HExportGate.check(s, opts).blockers, 'drc-coverage:engineering-voltage-drop'));
  ok(!has(HExportGate.checkCirris(s, opts).blockers, 'drc-coverage:engineering-voltage-drop'));
  delete s.electricalSettings;
  ok(!codes(HExportGate.check(s).blockers).some(code => code.startsWith('drc-coverage:engineering-')));
});

console.log('\n=== Cirris kapısı: arayüze bağlı mı ===');

t('ui/cirris.js CSV indirmeyi kapıdan geçiriyor', () => {
  const js = fs.readFileSync(path.join(R, 'ui', 'cirris.js'), 'utf8');
  ok(js.indexOf('HExportGate.checkCirris') >= 0, 'kapı çağrılmıyor');
  /* İndirme TEK yolda toplanmalı; ikinci bir yol açılırsa kapı atlanabilir.
   * Yorumlar sayıma girmesin diye önce ayıklanır. */
  const code = js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  eq(code.split('a.download').length - 1, 1, 'birden fazla indirme yolu var');
});

t('core/exportgate.js index.html\'de ui/cirris.js\'ten ÖNCE yüklenir', () => {
  const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
  const iGate = html.indexOf('core/exportgate.js');
  const iUi = html.indexOf('ui/cirris.js');
  ok(iGate >= 0 && iUi >= 0, 'dosyalar yüklenmiyor');
  ok(iGate < iUi, 'kapı, Cirris sayfasından sonra yükleniyor');
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata');
process.exit(fail ? 1 : 0);

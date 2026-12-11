/* Faz 1 model doğrulama testi (DOM'suz) */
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
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const load = (rel) => {
  const src = fs.readFileSync(path.join(R, rel), 'utf8');
  vm.runInContext(src, sandbox, { filename: rel });
};

['core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js', 'core/numbering.js',
  'render/symbols.js', 'data/library.js', 'data/teststd.js', 'core/migrate.js', 'core/derive.js', 'core/demo.js'].forEach(load);

const { HSchema, HColors, HMigrate, HDerive, HDemo, HLibrary, HSymbols, HVersion } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, msg) {
  if (a !== b) throw new Error((msg || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a));
}
function ok(v, msg) { if (!v) throw new Error(msg || 'false'); }

console.log('\n=== Sürüm ===');
t('APP_VERSION package.json ile senkron', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'app', 'package.json'),'utf8'));
  eq(HVersion.APP_VERSION, pkg.version, 'version.js ile package.json uyusmuyor');
});
t('SCHEMA_VERSION 2', () => eq(HSchema.SCHEMA_VERSION, 2));

console.log('\n=== Renk veritabanı ===');
t('kod ayrıştırma WH/BU', () => {
  const c = HColors.parse('WH/BU');
  eq(c.base, 'WH'); eq(c.stripe, 'BU');
});
t('eski Türkçe metin -> kod', () => eq(HColors.parse('Kirmizi').base, 'RD'));
t('eski Türkçe (diyakritik) -> kod', () => eq(HColors.parse('Kırmızı').base, 'RD'));
t('Siyah/Beyaz -> BK/WH', () => {
  const c = HColors.parse('Siyah/Beyaz');
  eq(c.base, 'BK'); eq(c.stripe, 'WH');
});
t('etiketler', () => {
  eq(HColors.codeLabel({ base: 'WH', stripe: 'BU' }), 'WH/BU');
  eq(HColors.trLabel({ base: 'WH', stripe: 'BU' }), 'Beyaz / Mavi şeritli');
});
t('GNYE gömülü şerit rengi', () => ok(HColors.stripeHexOf({ base: 'GNYE' })));

console.log('\n=== Şema ===');
t('boş proje yapısı', () => {
  const s = HSchema.createEmpty();
  ['connectors', 'terminals', 'nodes', 'components', 'cables', 'wires', 'segments'].forEach((k) => {
    ok(Array.isArray(s[k]), k + ' dizi değil');
  });
  eq(s.schemaVersion, 2);
});
t('montaj konumu blok şema koordinatlarından ayrı ve isteğe bağlıdır', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 3, x: 200, y: 110 });
  const key = 'connector:' + c.id;
  const before = JSON.stringify(s);
  eq(Object.keys(HSchema.assemblyPositions(s)).length, 0);
  eq(JSON.stringify(s), before);
  ok(HSchema.setAssemblyPosition(s, key, { x: -50.04, y: 97.53 }));
  eq(HSchema.assemblyPositions(s)[key].x, -50);
  eq(HSchema.assemblyPositions(s)[key].y, 97.5);
  eq(c.x, 200);
  eq(c.y, 110);
  eq(HSchema.setAssemblyPosition(s, key, { x: -50, y: 97.51 }), false);
});
t('montaj konumu .mah dosyasında saklanır ve otomatik yerleşim alanı temizler', () => {
  const files = require('../app/src/renderer/core/project-file');
  const s = HSchema.createEmpty();
  const part = HSchema.addNode(s, { type: 'splice' });
  const key = 'node:' + part.id;
  ok(HSchema.setAssemblyPosition(s, key, { x: 250, y: 400 }));
  const loaded = HMigrate.migrate(files.parse(files.stringify(s)));
  eq(HSchema.assemblyPositions(loaded)[key].y, 400);
  loaded.assemblyLayout.extra = 'keep';
  ok(HSchema.resetAssemblyPositions(loaded));
  eq(Object.keys(HSchema.assemblyPositions(loaded)).length, 0);
  eq(loaded.assemblyLayout.extra, 'keep');
  eq(HSchema.resetAssemblyPositions(loaded), false);
});
t('bilinmeyen varlık, sayısal olmayan veya aşırı büyük montaj koordinatı yok sayılır', () => {
  const s = HSchema.createEmpty();
  const part = HSchema.addComponent(s, { type: 'diode' });
  const key = 'component:' + part.id;
  s.assemblyLayout = { positions: { [key]: { x: 2e16, y: 12 }, 'node:missing': { x: 8, y: 8 } } };
  eq(Object.keys(HSchema.assemblyPositions(s)).length, 0);
  eq(HSchema.setAssemblyPosition(s, key, { x: '32', y: 84 }), false);
  eq(HSchema.setAssemblyPosition(s, 'node:missing', { x: 30, y: 84 }), false);
  ok(HSchema.setAssemblyPosition(s, key, { x: 33, y: 84 }));
  HSchema.removeEntity(s, 'component', part.id);
  eq(s.assemblyLayout, undefined);
});
t('montaj başlangıcı, yüz yönü ve koridor ayarı elle konumdan bağımsız kaydedilir', () => {
  const s = HSchema.createEmpty();
  const start = HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  const terminal = HSchema.addTerminal(s, { refDes: 'E1', type: 'loose' });
  const key = 'connector:' + start.id;
  const edge = HSchema.segmentPairKey({ kind: 'connector', refId: start.id }, { kind: 'terminal', refId: terminal.id });
  ok(HSchema.setAssemblyStart(s, key));
  ok(HSchema.setAssemblyStrategy(s, 'balanced'));
  ok(HSchema.setAssemblyDirection(s, key, 'up'));
  ok(HSchema.setAssemblyRoute(s, edge, 'lower'));
  ok(HSchema.setAssemblyPosition(s, key, { x: 115.9, y: 513 }));
  ok(HSchema.resetAssemblyPositions(s));
  eq(HSchema.assemblyOptions(s).startKey, key);
  eq(HSchema.assemblyOptions(s).strategy, 'balanced');
  eq(HSchema.assemblyOptions(s).directions[key], 'up');
  eq(HSchema.assemblyOptions(s).routes[edge], 'lower');
  eq(HSchema.setAssemblyDirection(s, key, 'invalid'), false);
  eq(HSchema.setAssemblyRoute(s, 'connector:bad|terminal:bad', 'lower'), false);
  const loaded = HMigrate.migrate(JSON.parse(JSON.stringify(s)));
  eq(JSON.stringify(HSchema.assemblyOptions(s)), JSON.stringify(HSchema.assemblyOptions(loaded)));
});
t('konektör shell pini otomatik eklenir', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 4 });
  eq(HSchema.signalPins(c).length, 4, 'sinyal pini');
  eq(c.pins.length, 5, 'toplam pin (shell dahil)');
  ok(HSchema.shellPin(c), 'shell pini yok');
  eq(c.shell.pinId, HSchema.shellPin(c).id);
});
t('shell kaldırma / geri ekleme', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 3 });
  HSchema.detachShellPin(c);
  eq(c.pins.length, 3);
  eq(c.shell.pinId, null);
  HSchema.attachShellPin(c);
  eq(c.pins.length, 4);
});
t('pin sayısı değiştirme shell pinini korur', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 4 });
  HSchema.resizeConnectorPins(c, 10);
  eq(HSchema.signalPins(c).length, 10);
  ok(HSchema.shellPin(c), 'büyütmede shell kayboldu');
  eq(c.pins[c.pins.length - 1].isShell, true, 'shell sonda değil');
  HSchema.resizeConnectorPins(c, 2);
  eq(HSchema.signalPins(c).length, 2);
  ok(HSchema.shellPin(c), 'küçültmede shell kayboldu');
});
t('varlık silme bağlı kabloları da siler', () => {
  const s = HSchema.createEmpty();
  const c1 = HSchema.addConnector(s, { pinCount: 2 });
  const c2 = HSchema.addConnector(s, { pinCount: 2 });
  HSchema.addWire(s, {
    endA: { kind: 'connector', refId: c1.id, pinId: c1.pins[0].id },
    endB: { kind: 'connector', refId: c2.id, pinId: c2.pins[0].id }
  });
  eq(s.wires.length, 1);
  HSchema.removeEntity(s, 'connector', c1.id);
  eq(s.wires.length, 0, 'kablo silinmedi');
  eq(s.connectors.length, 1);
});
t('çok damarlı kablo damar üretir', () => {
  const s = HSchema.createEmpty();
  const cab = HSchema.addCable(s, { type: 'stp' });
  eq(cab.conductors.length, 3, '2 damar + ekran');
  ok(cab.conductors[2].isShield);
  ok(cab.shielded);
});
t('wireColor damardan gelir', () => {
  const s = HSchema.createEmpty();
  const cab = HSchema.addCable(s, { type: 'twisted-pair' });
  const w = HSchema.addWire(s, { endA: null, endB: null, cableId: cab.id, conductorId: cab.conductors[1].id, color: 'RD' });
  eq(HSchema.wireColor(s, w).base, cab.conductors[1].color.base, 'damar rengi kullanılmadı');
});
t('eleman uçları tip tanımından gelir', () => {
  const s = HSchema.createEmpty();
  const d = HSchema.addComponent(s, { type: 'diode' });
  eq(d.pins.length, 2);
  eq(d.pins[0].num, 'A'); eq(d.pins[1].num, 'K');
  eq(d.refDes[0], 'D');
  const r = HSchema.addComponent(s, { type: 'resistor' });
  eq(r.refDes, 'R1');
});
/* ----- Kablonun elle girilen birim kütlesi (g/m) -----
 * Alanın TEK sözü şudur: doldurulmadıysa hiçbir iddia taşımaz. Varsayılanı 0
 * yapmak "bu kablo ağırlıksız" demek olurdu ve core/mass.js'in bilinmeyen
 * sayacı sessizce boşalırdı; bu testler o varsayılanı bekçiler. */
t('yeni kabloda birim kütle varsayılanı null (sıfır DEĞİL)', () => {
  const s = HSchema.createEmpty();
  const w = HSchema.addWire(s, { endA: null, endB: null });
  ok('massGPerM' in w, 'alan hiç oluşturulmamış');
  eq(w.massGPerM, null, 'varsayılan bilinmiyor olmalı');
  ok(w.massGPerM !== 0, '0 varsayılan yapılmış: "ağırlıksız kablo" iddiası');
});
t('birim kütle verilirse olduğu gibi saklanır', () => {
  const s = HSchema.createEmpty();
  eq(HSchema.addWire(s, { endA: null, endB: null, massGPerM: 11.4 }).massGPerM, 11.4);
  /* 0 geçerli bir DEĞERDİR (iddia), null ise iddiasızlıktır — ikisi ayrı. */
  eq(HSchema.addWire(s, { endA: null, endB: null, massGPerM: 0 }).massGPerM, 0);
});
t('eski proje dosyasında alan yoktur ve taşıma onu ÜRETMEZ', () => {
  /* Karar: core/migrate.js kütle alanlarını doldurmaz (gerekçesi orada).
     Bu test o kararı sabitler; birileri "eksik alanı tamamlayalım" diye
     fill() listesine eklerse burada görünür. Asıl güvence ise çökmemektir:
     alanı olmayan dosya sorunsuz açılmalıdır. */
  const eski = {
    schemaVersion: 2,
    wires: [{ id: 'w1', endA: null, endB: null, awg: '22', lengthMm: 500, partNumber: 'RG-316' }]
  };
  const s = HMigrate.migrate(JSON.parse(JSON.stringify(eski)));
  eq(s.wires.length, 1, 'kablo taşınmadı');
  eq(s.wires[0].massGPerM, undefined, 'taşıma kütle alanı uydurmuş');
  eq(s.wires[0].lengthMm, 500, 'mevcut alanlar bozulmuş');
});
t('taşıma daha önce girilmiş birim kütleyi KORUR', () => {
  const s = HMigrate.migrate({
    schemaVersion: 2,
    wires: [{ id: 'w1', endA: null, endB: null, awg: '22', lengthMm: 500, massGPerM: 9.6 }]
  });
  eq(s.wires[0].massGPerM, 9.6, 'kullanıcının ölçümü taşımada kaybolmuş');
});

t('endpointInfo tüm tipleri çözer', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J9', pinCount: 1 });
  const term = HSchema.addTerminal(s, { refDes: 'E9', type: 'ring' });
  const n = HSchema.addNode(s, { refDes: 'SP9', type: 'splice' });
  eq(HSchema.endpointInfo(s, { kind: 'connector', refId: c.id, pinId: c.pins[0].id }).label, 'J9-1');
  ok(HSchema.endpointInfo(s, { kind: 'terminal', refId: term.id }).label.indexOf('E9') === 0);
  ok(HSchema.endpointInfo(s, { kind: 'node', refId: n.id }).label.indexOf('SP9') === 0);
});

console.log('\n=== v1 -> v2 taşıma ===');
const v1Project = {
  meta: { projectName: 'Eski Proje', classification: 'HIZMETE OZEL', partNumber: 'X-1' },
  connectors: [{
    id: 'conn_old_1', refDes: 'J1', name: 'ADC', partNumber: 'PN1', gender: 'Erkek (Pin)',
    manufacturer: 'Amphenol', viewDirection: 'Lehim Tarafi (Rear / Solder View)',
    symbol: 'dsub', pinSide: 'right', bootType: '90 Derece Buson', bootPartNumber: 'B-1',
    breakoutMm: 30, stripLengthMm: 6, backshellPartNumber: 'BS-1', x: 100, y: 140, pinCount: 2,
    pins: [{ id: 'pin_a', num: 1, signal: 'SIG' }, { id: 'pin_b', num: 2, signal: 'GND' }]
  }],
  looseEnds: [{ id: 'loose_1', refDes: 'FE1', terminationType: 'Ring Terminal', signal: 'CHASSIS', x: 400, y: 400 }],
  wires: [
    {
      id: 'wire_1', endA: { kind: 'connector', refId: 'conn_old_1', pinId: 'pin_a' },
      endB: { kind: 'looseEnd', refId: 'loose_1' },
      cableType: 'Ekranli Tek Damar (Shielded Single)', awg: '22', color: 'Kirmizi',
      shielded: true, lengthMm: 200, partNumber: 'M27500', sleeveType: 'Orgu Kilif (Braided Sleeving)', notes: 'not'
    },
    {
      id: 'wire_2', endA: { kind: 'connector', refId: 'conn_old_1', pinId: 'pin_b' },
      endB: { kind: 'connector', refId: 'conn_old_1', pinId: 'pin_a' },
      cableType: 'Bukumlu Cift (Twisted Pair)', awg: '20', color: 'Siyah/Beyaz', lengthMm: 300
    }
  ],
  manufacturingNotes: ['Eski not'],
  bom: [], testPlan: []
};

const mig = HMigrate.migrate(JSON.parse(JSON.stringify(v1Project)));
t('şema sürümü yükseldi', () => eq(mig.schemaVersion, 2));
t('konektör taşındı, kimlik korundu', () => {
  eq(mig.connectors.length, 1);
  eq(mig.connectors[0].id, 'conn_old_1');
  eq(mig.connectors[0].gender, 'pin');
  eq(mig.connectors[0].faceView, 'rear');
  eq(mig.connectors[0].faceLayout, 'dsub');
});
t('buşon / backshell kimliğe çevrildi', () => {
  eq(mig.connectors[0].accessories.boot.type, 'angle90');
  eq(mig.connectors[0].accessories.boot.partNumber, 'B-1');
  eq(mig.connectors[0].accessories.backshell.partNumber, 'BS-1');
});
t('pinler + shell', () => {
  eq(HSchema.signalPins(mig.connectors[0]).length, 2);
  ok(HSchema.shellPin(mig.connectors[0]), 'shell eklenmedi');
  eq(mig.connectors[0].pins[0].signal, 'SIG');
});
t('looseEnd -> terminal', () => {
  eq(mig.terminals.length, 1);
  eq(mig.terminals[0].type, 'ring');
  eq(mig.terminals[0].refDes, 'FE1');
});
t('kablo uçları yeniden eşlendi', () => {
  const w = mig.wires[0];
  eq(w.endB.kind, 'terminal');
  eq(w.endB.refId, mig.terminals[0].id);
  eq(w.endA.pinId, 'pin_a');
});
t('kablo tipi ve renk çevrildi', () => {
  eq(mig.wires[0].cableType, 'shielded-single');
  eq(mig.wires[0].color.base, 'RD');
  eq(mig.wires[0].sleeveType, 'braid');
  eq(mig.wires[1].cableType, 'twisted-pair');
  eq(mig.wires[1].twisted, true);
  eq(mig.wires[1].color.base, 'BK');
  eq(mig.wires[1].color.stripe, 'WH');
});
t('gizlilik derecesi düzeltildi', () => eq(mig.meta.classification, 'HİZMETE ÖZEL'));
t('imalat notları korundu', () => eq(mig.manufacturingNotes[0], 'Eski not'));
t('taşınan projede endpointInfo çalışıyor', () => {
  const a = HSchema.endpointInfo(mig, mig.wires[0].endA);
  eq(a.label, 'J1-1');
});
t('boş / bozuk girdi çökmez', () => {
  ok(HMigrate.migrate(null).schemaVersion === 2);
  ok(HMigrate.migrate({}).schemaVersion === 2);
  ok(HMigrate.migrate({ connectors: [] }).schemaVersion === 2);
});
t('v2 projesi tekrar taşınınca bozulmaz', () => {
  const again = HMigrate.migrate(JSON.parse(JSON.stringify(mig)));
  eq(again.connectors.length, 1);
  eq(HSchema.signalPins(again.connectors[0]).length, 2);
  eq(again.wires.length, 2);
  eq(again.terminals.length, 1);
});

console.log('\n=== Örnek proje ===');
const demo = HDemo.build();
t('demo oluşuyor', () => {
  ok(demo.connectors.length >= 3, 'konektör');
  ok(demo.wires.length >= 10, 'kablo');
  ok(demo.nodes.length >= 3, 'nokta');
  ok(demo.terminals.length >= 2, 'terminal');
  ok(demo.components.length >= 1, 'eleman');
});
t('demo kablolarının uçları geçerli', () => {
  demo.wires.forEach((w, i) => {
    const a = HSchema.findEntity(demo, w.endA.kind, w.endA.refId);
    const b = HSchema.findEntity(demo, w.endB.kind, w.endB.refId);
    ok(a, 'kablo ' + i + ' uç A bulunamadı');
    ok(b, 'kablo ' + i + ' uç B bulunamadı');
    if (w.endA.pinId) ok(a.pins.some((p) => p.id === w.endA.pinId), 'kablo ' + i + ' pin A yok');
    if (w.endB.pinId) ok(b.pins.some((p) => p.id === w.endB.pinId), 'kablo ' + i + ' pin B yok');
  });
});
t('shell bağlantısı var', () => {
  const shellWire = demo.wires.find((w) => {
    const info = HSchema.endpointInfo(demo, w.endA);
    return info.isShell;
  });
  ok(shellWire, 'shell üzerinden kablo yok');
});
t('BOM üretildi', () => {
  ok(demo.bom.length > 0, 'BOM boş');
  const items = demo.bom.map((r) => r.item);
  ['Konektör', 'Kablo', 'Terminal'].forEach((i) => ok(items.indexOf(i) >= 0, i + ' kalemi yok'));
});
t('BOM kontak ve aksesuar içeriyor', () => {
  const items = demo.bom.map((r) => r.item);
  ok(items.indexOf('Kontak (Crimp)') >= 0, 'kontak yok');
  ok(items.indexOf('Buşon') >= 0, 'buşon yok');
  ok(items.indexOf('Backshell') >= 0, 'backshell yok');
  ok(items.indexOf('Toz Kapağı') >= 0, 'toz kapağı yok');
  ok(items.indexOf('Ek Noktası (Splice)') >= 0, 'splice yok');
});
t('test planı üretildi', () => {
  ok(demo.testPlan.length > 0);
  const names = demo.testPlan.map((r) => r.testName);
  ok(names.some((n) => /VSWR/.test(n)), 'koaks VSWR testi yok');
  ok(names.some((n) => /Ekran Süreklilik/.test(n)), 'ekran testi yok');
  ok(names.some((n) => /Çekme/.test(n)), 'splice çekme testi yok');
  ok(names.some((n) => /Kutup/.test(n)), 'diyot kutup testi yok');
  ok(names.some((n) => /DİELEKTRİK DAYANIM/.test(n)), 'dielektrik dayanım testi yok');
  ok(names.some((n) => /İZOLASYON DİRENCİ/.test(n)), 'izolasyon direnci testi yok');
  ok(names.some((n) => /BAĞLANTI TESTİ/.test(n)), 'bağlantı testi yok');
});

console.log('\n=== Otomatik senkronizasyon (kilit davranışı) ===');
t('kilitli satır senkronizasyonda korunur', () => {
  const s = HDemo.build();
  const row = s.bom.find((r) => r.item === 'Kablo');
  row.locked = true;
  row.description = 'ELLE DEĞİŞTİRİLDİ';
  HDerive.syncBom(s);
  const after = s.bom.find((r) => r.autoKey === row.autoKey);
  eq(after.description, 'ELLE DEĞİŞTİRİLDİ');
});
t('kilitsiz satır yeniden hesaplanır', () => {
  const s = HDemo.build();
  const row = s.bom.find((r) => r.item === 'Konektör');
  const before = row.qty;
  row.qty = 999;
  HDerive.syncBom(s);
  eq(s.bom.find((r) => r.autoKey === row.autoKey).qty, before);
});
t('tekrarlı senkronizasyon satır çoğaltmaz', () => {
  const s = HDemo.build();
  const n1 = s.bom.length, t1 = s.testPlan.length;
  HDerive.syncAll(s); HDerive.syncAll(s); HDerive.syncAll(s);
  eq(s.bom.length, n1, 'BOM satır sayısı değişti');
  eq(s.testPlan.length, t1, 'test planı satır sayısı değişti');
});
t('varlık silinince otomatik satır düşer', () => {
  const s = HDemo.build();
  const before = s.bom.filter((r) => r.item === 'Terminal').length;
  ok(before > 0);
  s.terminals.slice().forEach((tm) => HSchema.removeEntity(s, 'terminal', tm.id));
  HDerive.syncBom(s);
  eq(s.bom.filter((r) => r.item === 'Terminal').length, 0);
});

console.log('\n=== Kütüphane ===');
t('yerleşik kayıtlar', () => ok(HLibrary.all().length >= 20));
t('kayıt konektöre uygulanıyor', () => {
  const s = HSchema.createEmpty();
  /* Pin sayısı ZATEN hedefte kurulur: applyToConnector artık pin sayısına
     dokunmuyor (aşağıdaki bekçi teste bak). Bu sınamanın konusu sembol,
     yüz düzeni, gövde ve buşonun taşınması. */
  const c = HSchema.addConnector(s, { pinCount: 9 });
  HLibrary.applyToConnector(c, HLibrary.findById('dsub-9'));
  eq(c.symbol, 'dsub');
  eq(c.faceLayout, 'dsub');
  eq(HSchema.signalPins(c).length, 9, 'pin sayısı bozuldu');
  ok(c.shell.present);
  eq(c.accessories.boot.type, 'molded');
});

/* BEKÇİ — kaldırılan veri kaybı hatası geri gelmesin.
 *
 * applyToConnector eskiden kayıtta fixedPinCount varsa resizeConnectorPins'i
 * DOĞRUDAN çağırıyordu ve veri kaybı kapısını atlıyordu: 25 pinli, kabloları
 * çizilmiş bir konektöre 9 pinli kayıt uygulanınca 16 pin ve o pinlere bağlı
 * kablolar hiçbir şey sorulmadan siliniyordu.
 *
 * Pin sayısı artık TEK kapıdan geçer (HSchema.setPinCount + HConnectorFit).
 * Bu test o kapının atlanmadığını bekçiler: saf veri katmanı kullanıcıya soru
 * soramaz, soramayan bir katman da veri silmemelidir. */
t('applyToConnector pin sayısına DOKUNMAZ (veri kaybı kapısı atlanamaz)', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 25 });
  const entry = HLibrary.findById('dsub-9');
  ok(entry, 'ön koşul: dsub-9 kaydı olmalı');
  HLibrary.applyToConnector(c, entry);
  eq(HSchema.signalPins(c).length, 25,
    'applyToConnector pin sayısını değiştirdi — kapı yeniden atlanıyor');
});
t('shell içermeyen aile shell pinini kaldırır', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { pinCount: 4 });
  HLibrary.applyToConnector(c, HLibrary.findById('molex-microfit'));
  eq(c.shell.present, false);
  eq(HSchema.shellPin(c), null);
});
t('kullanıcı kaydı ekleme / silme', () => {
  const n0 = HLibrary.all().length;
  const e = HLibrary.addCustom({ name: 'Test Konektör', symbol: 'dsub', gender: 'pin' });
  eq(HLibrary.all().length, n0 + 1);
  HLibrary.removeCustom(e.id);
  eq(HLibrary.all().length, n0);
});

console.log('\n=== Semboller ===');
t('tüm terminal tipleri sembol üretir', () => {
  HSchema.TERMINAL_TYPES.forEach((tt) => {
    const id = HSymbols.symbolForTerminal(tt.id);
    const m = HSymbols.symbolMeta(id);
    ok(m && m.svg && m.svg.length > 10, tt.id + ' sembolü boş');
  });
});
t('tüm eleman tipleri sembol üretir', () => {
  HSchema.COMPONENT_TYPES.forEach((ct) => {
    const m = HSymbols.renderComponent(ct.id, 0, 0, 1);
    ok(m.svg.length > 10, ct.id + ' sembolü boş');
  });
});
t('tüm nokta tipleri sembol üretir', () => {
  HSchema.NODE_TYPES.forEach((nt) => {
    const m = HSymbols.renderNode(nt.id, 0, 0, 1);
    ok(m.svg.length > 10, nt.id + ' sembolü boş');
  });
});
t('tüm buşon / backshell tipleri çizilebilir', () => {
  HSchema.BOOT_TYPES.forEach((b) => { HSymbols.renderBoot(b.id, 0, 0, 1, false); });
  HSchema.BACKSHELL_TYPES.forEach((b) => { HSymbols.renderBackshell(b.id, 0, 0, 1, false); });
});

console.log('\n=== Çizim üreticileri ===');
['render/assembly.js', 'render/wiredrawing.js'].forEach(load);
t('montaj çizimi üretiliyor', () => {
  const res = sandbox.HAssembly.build(demo);
  ok(res.svg.indexOf('<svg') === 0, 'svg değil');
  ok(res.labels.length > 0, 'etiket yok');
});
t('boş projede montaj çizimi çökmez', () => {
  const res = sandbox.HAssembly.build(HSchema.createEmpty());
  ok(res.svg.indexOf('<svg') === 0);
});
t('wiring diagram üretiliyor', () => {
  const svg = sandbox.HWireDrawing.buildSvg(demo);
  ok(svg.indexOf('<svg') === 0);
  ok(svg.indexOf('WIRING DIAGRAM') > 0);
});
t('boş projede wiring diagram çökmez', () => {
  ok(sandbox.HWireDrawing.buildSvg(HSchema.createEmpty()).indexOf('<svg') === 0);
});
t('taşınmış v1 projesinde çizimler üretiliyor', () => {
  ok(sandbox.HAssembly.build(mig).svg.indexOf('<svg') === 0);
  ok(sandbox.HWireDrawing.buildSvg(mig).indexOf('<svg') === 0);
});
t('ana demet dışı bağlantılar uyarı üretiyor', () => {
  const s = HDemo.build();
  const res = sandbox.HAssembly.build(s);
  ok(Array.isArray(res.warnings), 'warnings dizisi yok');
});

console.log('\n=== Referans tanımlayıcı (Ref Des) benzersizliği ===');

t('ardışık ekleme benzersiz numara üretir', () => {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { pinCount: 1 });
  const b = HSchema.addConnector(s, { pinCount: 1 });
  const c = HSchema.addConnector(s, { pinCount: 1 });
  eq(a.refDes, 'J1'); eq(b.refDes, 'J2'); eq(c.refDes, 'J3');
});

t('SİLME sonrası ekleme çakışmaz (asıl hata)', () => {
  const s = HSchema.createEmpty();
  HSchema.addConnector(s, { pinCount: 1 });                      /* J1 */
  const j2 = HSchema.addConnector(s, { pinCount: 1 });            /* J2 */
  HSchema.addConnector(s, { pinCount: 1 });                      /* J3 */
  HSchema.removeEntity(s, 'connector', j2.id);                   /* J2 silindi */
  const yeni = HSchema.addConnector(s, { pinCount: 1 });
  eq(yeni.refDes, 'J2', 'ilk boş numara verilmedi:');
  eq(HSchema.refDesConflicts(s).length, 0, 'çakışma oluştu');
});

t('sondan silip yeniden eklemek de çakışmaz', () => {
  const s = HSchema.createEmpty();
  const a = HSchema.addTerminal(s, {});
  const b = HSchema.addTerminal(s, {});
  eq(b.refDes, 'E2');
  HSchema.removeEntity(s, 'terminal', a.id);
  const c = HSchema.addTerminal(s, {});
  eq(c.refDes, 'E1');
  eq(HSchema.refDesConflicts(s).length, 0);
});

t('elle verilen çakışan Ref Des ilk boş numaraya kaydırılır', () => {
  const s = HSchema.createEmpty();
  HSchema.addConnector(s, { refDes: 'J5', pinCount: 1 });
  const ikinci = HSchema.addConnector(s, { refDes: 'J5', pinCount: 1 });
  eq(ikinci.refDes, 'J1', 'çakışan değer kabul edildi/yanlış kaydı:');
  eq(HSchema.refDesConflicts(s).length, 0);
});

t('TÜM varlık türleri tek isim uzayını paylaşır', () => {
  const s = HSchema.createEmpty();
  HSchema.addConnector(s, { refDes: 'X1', pinCount: 1 });
  const term = HSchema.addTerminal(s, { refDes: 'X1' });
  ok(term.refDes !== 'X1', 'terminal konektörle aynı Ref Des aldı');
  const node = HSchema.addNode(s, { refDes: 'X1' });
  const comp = HSchema.addComponent(s, { refDes: 'X1', type: 'diode' });
  const cab = HSchema.addCable(s, { refDes: 'X1' });
  const seg = HSchema.addSegment(s, { refDes: 'X1' });
  [term, node, comp, cab, seg].forEach((o) => ok(o.refDes !== 'X1', o.refDes + ' çakıştı'));
  eq(HSchema.refDesConflicts(s).length, 0);
});

t('damar grubu referansı da aynı isim uzayında', () => {
  const s = HSchema.createEmpty();
  const j = HSchema.addConnector(s, { pinCount: 2 });
  const k = HSchema.addConnector(s, { pinCount: 2 });
  const mk = (i) => HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j.id, pinId: HSchema.signalPins(j)[i].id },
    endB: { kind: 'connector', refId: k.id, pinId: HSchema.signalPins(k)[i].id }
  });
  const w1 = mk(0), w2 = mk(1);
  HSchema.addConnector(s, { refDes: 'TP1', pinCount: 1 });
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [w1.id, w2.id] });
  ok(g.refDes !== 'TP1', 'grup konektörle çakıştı');
  eq(HSchema.refDesConflicts(s).length, 0);
});

t('büyük/küçük harf farkı çakışma sayılır', () => {
  const s = HSchema.createEmpty();
  HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  eq(HSchema.isRefDesTaken(s, 'j1'), true);
  eq(HSchema.isRefDesTaken(s, 'J1'), true);
  const t2 = HSchema.addTerminal(s, { refDes: 'j1' });
  ok(t2.refDes.toLowerCase() !== 'j1', 'küçük harfli kopya kabul edildi: ' + t2.refDes);
});

t('baştaki / sondaki boşluk farkı çakışma sayılır', () => {
  const s = HSchema.createEmpty();
  HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  eq(HSchema.isRefDesTaken(s, '  J1  '), true);
  eq(HSchema.isRefDesTaken(s, ' j1 '), true);
});

t('boş Ref Des kullanımda sayılmaz ve üretimde ön ekten türetilir', () => {
  const s = HSchema.createEmpty();
  eq(HSchema.isRefDesTaken(s, ''), false);
  eq(HSchema.isRefDesTaken(s, '   '), false);
  const c = HSchema.addConnector(s, { refDes: '   ', pinCount: 1 });
  eq(c.refDes, 'J1');
});

t('elle düzenleme: geçerli değer kabul edilir ve kırpılır', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  const r = HSchema.setRefDes(s, c, '  J7  ');
  eq(r.ok, true);
  eq(c.refDes, 'J7');
  eq(r.trimmed, true);
});

t('elle düzenleme: çakışan değer REDDEDİLİR, eski değer korunur', () => {
  const s = HSchema.createEmpty();
  HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  const c2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 1 });
  const r = HSchema.setRefDes(s, c2, 'J1');
  eq(r.ok, false);
  eq(c2.refDes, 'J2', 'çakışan değer yazıldı:');
  eq(r.value, 'J2');
  ok(r.reason.length > 10, 'Türkçe gerekçe yok');
});

t('elle düzenleme: büyük/küçük ve boşluk varyantı da reddedilir', () => {
  const s = HSchema.createEmpty();
  HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  const t2 = HSchema.addTerminal(s, { refDes: 'E1' });
  eq(HSchema.setRefDes(s, t2, ' j1 ').ok, false, 'küçük harfli varyant kabul edildi');
  eq(t2.refDes, 'E1');
});

t('elle düzenleme: boş değer REDDEDİLİR', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  ['', '   ', null, undefined].forEach((v) => {
    const r = HSchema.setRefDes(s, c, v);
    eq(r.ok, false, JSON.stringify(v) + ' kabul edildi:');
  });
  eq(c.refDes, 'J1');
});

t('elle düzenleme: öğe kendi değerini yeniden yazabilir', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  eq(HSchema.setRefDes(s, c, 'J1').ok, true, 'kendi değeri çakışma sayıldı');
  eq(HSchema.setRefDes(s, c, 'j1').ok, true, 'kendi değerinin harf varyantı reddedildi');
  eq(c.refDes, 'j1');
});

t('çoğaltma benzersiz Ref Des üretir (uniqueRefDes)', () => {
  const s = HSchema.createEmpty();
  const src = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  /* ui/diagram.js duplicateEntities ile aynı yol: klon + nextRefDes(ön ek) */
  const copy = HSchema.clone(src);
  copy.id = HSchema.nextId('conn');
  copy.refDes = HSchema.nextRefDes(s, HSchema.refDesPrefixOf(src.refDes));
  s.connectors.push(copy);
  eq(copy.refDes, 'J2');
  eq(HSchema.refDesConflicts(s).length, 0);
});

t('refDesPrefixOf sondaki sayıyı atar', () => {
  eq(HSchema.refDesPrefixOf('J12'), 'J');
  eq(HSchema.refDesPrefixOf('GND3'), 'GND');
  eq(HSchema.refDesPrefixOf(' TP1 '), 'TP');
  eq(HSchema.refDesPrefixOf('HUB'), 'HUB');
  eq(HSchema.refDesPrefixOf('123'), '');
});

t('refDesConflicts mevcut çakışmaları raporlar ama veriyi DEĞİŞTİRMEZ', () => {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: 1 });
  const b = HSchema.addTerminal(s, { refDes: 'E1' });
  /* Eski projeden gelmiş gibi elle çakıştırılır */
  b.refDes = ' j1 ';
  const conf = HSchema.refDesConflicts(s);
  eq(conf.length, 1);
  eq(conf[0].count, 2);
  eq(b.refDes, ' j1 ', 'rapor veriyi değiştirdi');
  eq(a.refDes, 'J1');
});

t('bozuk / eksik state ile Ref Des yardımcıları çökmez', () => {
  eq(HSchema.isRefDesTaken({}, 'J1'), false);
  eq(HSchema.nextRefDes({}, 'J'), 'J1');
  eq(HSchema.uniqueRefDes({}, 'J1', 'J'), 'J1');
  eq(HSchema.refDesConflicts({}).length, 0);
  eq(HSchema.setRefDes({}, null, 'J1').ok, false);
});

console.log('\n=== Geçmiş (undo/redo) ===');
load('core/history.js');
t('geri al / yinele', () => {
  let st = HSchema.createEmpty();
  sandbox.HHistory.init({
    getState: () => st,
    applyState: (s) => { st = s; },
    onUpdate: () => {}
  });
  eq(sandbox.HHistory.canUndo(), false);
  HSchema.addConnector(st, { pinCount: 2 });
  sandbox.HHistory.commit('a');
  HSchema.addConnector(st, { pinCount: 2 });
  sandbox.HHistory.commit('b');
  eq(st.connectors.length, 2);
  sandbox.HHistory.undo();
  eq(st.connectors.length, 1, 'geri alma çalışmadı');
  sandbox.HHistory.undo();
  eq(st.connectors.length, 0);
  eq(sandbox.HHistory.canUndo(), false);
  sandbox.HHistory.redo();
  eq(st.connectors.length, 1, 'yineleme çalışmadı');
  sandbox.HHistory.redo();
  eq(st.connectors.length, 2);
});
t('aynı metin alanındaki hızlı düzenlemeler birleşir', () => {
  let st = HSchema.createEmpty();
  sandbox.HHistory.init({ getState: () => st, applyState: (s) => { st = s; }, onUpdate: () => {} });
  const d0 = sandbox.HHistory.status().depth;
  const field = { group: 'antet:projectName' };
  st.meta.projectName = 'A'; sandbox.HHistory.commit('ad', field);
  st.meta.projectName = 'AB'; sandbox.HHistory.commit('ad', field);
  st.meta.projectName = 'ABC'; sandbox.HHistory.commit('ad', field);
  eq(sandbox.HHistory.status().depth, d0 + 1, 'birleştirme çalışmadı');
});
t('aynı etiketle iki katalog ekleme ayrı geri alınır ve yinelenir', () => {
  let st = HSchema.createEmpty();
  const history = sandbox.HHistory;
  history.init({ getState: () => st, applyState: (s) => { st = s; } });
  HSchema.addConnector(st, { pinCount: 2 }); history.commit('katalog-konektor-ekle');
  HSchema.addConnector(st, { pinCount: 2 }); history.commit('katalog-konektor-ekle');
  history.undo(); eq(st.connectors.length, 1);
  history.undo(); eq(st.connectors.length, 0);
  history.redo(); eq(st.connectors.length, 1);
  history.redo(); eq(st.connectors.length, 2);
});
t('farklı alanlar ve kayıt sınırı metin gruplarını ayırır', () => {
  let st = { name: '', number: '' };
  const history = sandbox.HHistory;
  history.init({ getState: () => st, applyState: (s) => { st = s; } });
  st.name = 'A'; history.commit('antet', { group: 'name' });
  st.number = '1'; history.commit('antet', { group: 'number' });
  history.breakGroup();
  st.number = '12'; history.commit('antet', { group: 'number' });
  history.undo(); eq(st.number, '1'); eq(st.name, 'A');
  history.undo(); eq(st.number, ''); eq(st.name, 'A');
});
t('iç içe toplu düzenleme tek adımda geri alınır', () => {
  let st = { value: 0 };
  const history = sandbox.HHistory;
  history.init({ getState: () => st, applyState: (s) => { st = s; } });
  history.batch('dış', () => {
    st.value = 1;
    history.batch('iç', () => { st.value = 2; history.commit('ara'); });
    st.value = 3;
  });
  history.undo(); eq(st.value, 0); eq(history.canUndo(), false);
  history.redo(); eq(st.value, 3);
});
t('yarım kalan toplu işlem önceki durumu ve yineleme sırasını korur', () => {
  let st = { value: 0 };
  const history = sandbox.HHistory;
  history.init({ getState: () => st, applyState: (s) => { st = s; } });
  st.value = 1; history.commit('işlem');
  history.undo();
  let observed = false;
  try { history.batch('dış', () => {
    st.value = 2;
    history.batch('iç', () => { st.value = 3; throw new Error('işlem kesildi'); });
  }); } catch (error) { observed = error.message === 'işlem kesildi'; }
  eq(observed, true); eq(st.value, 0); eq(history.canRedo(), true);
  history.redo(); eq(st.value, 1);
  history.undo(); eq(st.value, 0);
});
t('yeni düzenleme yinele kuyruğunu temizler', () => {
  let st = HSchema.createEmpty();
  sandbox.HHistory.init({ getState: () => st, applyState: (s) => { st = s; }, onUpdate: () => {} });
  HSchema.addConnector(st, {}); sandbox.HHistory.commit('a');
  HSchema.addConnector(st, {}); sandbox.HHistory.commit('b');
  sandbox.HHistory.undo();
  eq(sandbox.HHistory.canRedo(), true);
  HSchema.addTerminal(st, {}); sandbox.HHistory.commit('c');
  eq(sandbox.HHistory.canRedo(), false);
});

/* ================= Demet parçası (segment) tabanlı uzunluk =================
 * Ayrıntılı kapsam tests/cutlength-test.js içindedir; buradakiler model
 * düzeyindeki sözleşmeyi korur. */
console.log('\n=== Demet parçası ve uzunluk kipi ===');

function segState() {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 3 });
  const bp = HSchema.addNode(s, { refDes: 'BP1', type: 'breakout' });
  const ws = HSchema.signalPins(j1).map((p) => HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: p.id },
    endB: { kind: 'node', refId: bp.id, pinId: null },
    lengthMm: 260
  }));
  return { s, j1, bp, ws };
}

t('boş projede cutParams var ve paylar boş', () => {
  const s = HSchema.createEmpty();
  ok(s.cutParams && typeof s.cutParams === 'object', 'cutParams yok');
  eq(s.cutParams.serviceLoopMm, null, 'servis kıvrımı varsayılansız olmalı');
  eq(s.cutParams.freeEndMm, 0);
});

t('addSegment demet parçası üretir ve Ref Des benzersizdir', () => {
  const { s, j1, bp } = segState();
  const seg = HSchema.addSegment(s, {
    fromRef: { kind: 'connector', refId: j1.id },
    toRef: { kind: 'node', refId: bp.id },
    lengthMm: 260
  });
  ok(seg.refDes, 'refDes yok');
  ok(HSchema.isRefDesTaken(s, seg.refDes), 'parça referansı isim uzayına girmeli');
  eq(HSchema.refDesConflicts(s).length, 0, 'çakışma olmamalı');
  eq(HSchema.segmentKey(seg), HSchema.segmentPairKey(seg.toRef, seg.fromRef), 'anahtar yönsüz olmalı');
});

t('aynı iki varlık arasındaki teller tek parçayı paylaşır', () => {
  const { s, ws } = segState();
  HSchema.syncSegments(s);
  eq(s.segments.length, 1);
  eq(HSchema.wiresOnSegment(s, s.segments[0]).length, ws.length);
});

t('uzunluk kipi varsayılanı manual, veri açılışta değişmez', () => {
  const { s, ws } = segState();
  eq(ws[0].lengthMode, 'manual');
  HSchema.syncSegments(s);
  eq(HSchema.syncWireLengths(s), 0, 'elle kipteki teller tazelenmemeli');
  eq(ws[0].lengthMm, 260);
});

t('parça kipinde boy türetilir ve lengthMm yansıtır', () => {
  const { s, ws } = segState();
  HSchema.syncSegments(s);
  HSchema.setWireLengthMode(s, ws[0], 'segment');
  s.segments[0].lengthMm = 280;
  HSchema.syncWireLengths(s);
  eq(ws[0].lengthMm, 280, 'türetilen boy yansıtılmalı');
  eq(ws[1].lengthMm, 260, 'elle kipteki komşu tel değişmemeli');
});

t('parça kipinden elle kipe dönüş son değeri korur', () => {
  const { s, ws } = segState();
  HSchema.syncSegments(s);
  HSchema.setWireLengthMode(s, ws[0], 'segment');
  s.segments[0].lengthMm = 310;
  HSchema.syncWireLengths(s);
  HSchema.setWireLengthMode(s, ws[0], 'manual');
  eq(ws[0].lengthMode, 'manual');
  eq(ws[0].lengthMm, 310, 'son bilinen değer korunmalı');
});

t('geçersiz kip reddedilir', () => {
  const { s, ws } = segState();
  const res = HSchema.setWireLengthMode(s, ws[0], 'sihirli');
  eq(res.ok, false);
  eq(ws[0].lengthMode, 'manual');
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);

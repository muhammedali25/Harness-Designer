/* Hazır kablaj (ready-made assembly) testleri
 *
 *   data/cables.js   — HCables.READY_ASSEMBLIES eşleştirme tablosu ve
 *                      HCables.createAssembly / setAssemblyLength
 *   data/library.js  — tabloda geçen kütüphane kayıtlarının GERÇEKTEN var olması
 *   core/schema.js   — HSchema.nextRefDes (Ref Des çakışması olmaması)
 *   core/drc.js      — bağımsız takımın projeyi ikiye böldüğünün görülmesi
 *
 * Bu paket DOM'a dokunmaz; sağ tık menüsü (ui/diagram.js) yalnızca bu
 * fonksiyonları çağırdığı için mantık burada doğrulanır.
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
  'data/wirespec.js', 'core/migrate.js', 'core/derive.js', 'core/demo.js', 'core/drc.js',
  'data/cables.js'].forEach(load);

const { HSchema, HColors, HCables, HLibrary, HDrc } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

const newState = () => HSchema.createEmpty();

/* Kütüphane kaydı uygulanmış konektör (senaryo A'nın başlangıç durumu) */
function libConnector(state, libraryId, refDes) {
  const lib = HLibrary.findById(libraryId);
  const conn = HSchema.addConnector(state, {
    refDes: refDes || HSchema.nextRefDes(state, 'J'),
    pinCount: lib && lib.fixedPinCount ? lib.fixedPinCount : 4
  });
  HLibrary.applyToConnector(conn, lib);
  return conn;
}

/* Bir kablonun uç bilgisi: { refDes, pinNum } */
function endOf(state, wire, which) {
  return HSchema.endpointInfo(state, which === 'a' ? wire.endA : wire.endB);
}

/* ================================================================== */
console.log('\n=== Eşleştirme tablosu — uydurma kimlik yok ===');

t('tablo dolu ve her satırın gerekçesi var', () => {
  ok(Array.isArray(HCables.READY_ASSEMBLIES), 'READY_ASSEMBLIES dizi değil');
  ok(HCables.READY_ASSEMBLIES.length >= 6, 'kayıt sayısı az: ' + HCables.READY_ASSEMBLIES.length);
  HCables.READY_ASSEMBLIES.forEach((r) => {
    ok(typeof r.note === 'string' && r.note.length > 30, r.connectorId + ': gerekçe notu eksik');
  });
});

t('her satırdaki konektör kimlikleri KÜTÜPHANEDE gerçekten var', () => {
  HCables.READY_ASSEMBLIES.forEach((r) => {
    ok(HLibrary.findById(r.connectorId), 'kütüphanede yok: ' + r.connectorId);
    ok(HLibrary.findById(r.mateConnectorId), 'kütüphanede yok (karşı uç): ' + r.mateConnectorId);
  });
});

t('her satırdaki kablo kimliği KATALOGDA gerçekten var', () => {
  HCables.READY_ASSEMBLIES.forEach((r) => {
    ok(HCables.findById(r.cableId), 'katalogda yok: ' + r.cableId);
  });
});

t('konektör kimlikleri benzersiz (tek konektör = tek öneri)', () => {
  const ids = HCables.READY_ASSEMBLIES.map((r) => r.connectorId);
  eq(new Set(ids).size, ids.length, 'aynı konektör birden fazla satırda');
});

t('sabit pinli konektörlerde pin sayısı damar sayısını karşılıyor', () => {
  HCables.READY_ASSEMBLIES.forEach((r) => {
    const cab = HCables.findById(r.cableId);
    [r.connectorId, r.mateConnectorId].forEach((id) => {
      const lib = HLibrary.findById(id);
      if (!lib.fixedPinCount) return;
      ok(lib.fixedPinCount >= cab.conductorCount,
        id + ' (' + lib.fixedPinCount + ' pin) ' + r.cableId + ' kablosunun ' +
        cab.conductorCount + ' damarını taşıyamaz');
    });
  });
});

t('ekranlı kablo seçilen satırlarda uçlarda gövde (shell) vardır', () => {
  HCables.READY_ASSEMBLIES.forEach((r) => {
    const cab = HCables.findById(r.cableId);
    if (!cab.shielded) return;
    [r.connectorId, r.mateConnectorId].forEach((id) => {
      const lib = HLibrary.findById(id);
      ok(lib.shell && lib.shell.present,
        id + ': ekranlı ' + r.cableId + ' için gövde (shell) tanımlı değil');
    });
  });
});

t('şüpheli eşleşmeler bilerek tabloda YOK', () => {
  const ids = HCables.READY_ASSEMBLIES.map((r) => r.connectorId);
  /* usb-c: USB 2.0 damarları 24 pinli Tip C\'ye düz gitmez (D+ = A6, D− = A7).
     xlr-multi: DMX\'te pin 1 ekran, pin sayısı sabit değil. */
  ['usb-c', 'xlr-multi', 'm12-d'].forEach((id) => {
    ok(ids.indexOf(id) < 0, id + ' doğrulanmadan tabloya konmuş');
  });
});

t('bilinen eşleşmeler beklenen kabloya işaret ediyor', () => {
  const map = {
    'rj45': 'cat6-utp', 'rj45-stp': 'cat6-ftp', 'usb-a': 'usb2',
    'bnc': 'rg58', 'tnc': 'rg58', 'sma': 'rg316', 'iec-c13': 'mains-3core'
  };
  Object.keys(map).forEach((k) => {
    const r = HCables.readyAssemblyFor(k);
    ok(r, k + ' için eşleşme yok');
    eq(r.cableId, map[k], k + ' kablosu');
  });
  eq(HCables.readyAssemblyFor('usb-a').mateConnectorId, 'usb-b',
    'USB kablosu simetrik değildir, karşı uç Tip B olmalı');
  eq(HCables.readyAssemblyFor('rj45').mateConnectorId, 'rj45',
    'RJ45 yama kablosunun iki ucu da fiştir');
});

t('sorgu yardımcıları çalışıyor', () => {
  eq(HCables.readyAssemblyFor('d38999-3-plug'), null, 'tanımsız konektör için null bekleniyor');
  eq(HCables.readyAssemblyFor(''), null);
  eq(HCables.assembliesForCable('rg58').length, 2, 'RG-58 hem BNC hem TNC ile kullanılır');
  eq(HCables.assembliesForCable('yok-boyle-kablo').length, 0);
  eq(HCables.readyAssemblies().length, HCables.READY_ASSEMBLIES.length);
});

/* ================================================================== */
console.log('\n=== Senaryo A — var olan RJ45 konektöründen ===');

function scenarioA() {
  const s = newState();
  const j1 = libConnector(s, 'rj45', 'J1');
  const res = HCables.createAssembly(s, {
    cableId: 'cat6-utp', sourceConnectorId: j1.id, lengthMm: 1000,
    bx: 700, by: 100
  });
  return { s, j1, res };
}

t('RJ45\'ten takım kurulunca 2 konektör + 1 kablo + 8 damar üretilir', () => {
  const { s, res } = scenarioA();
  ok(res, 'takım kurulamadı');
  eq(s.connectors.length, 2, 'konektör sayısı');
  eq(s.cables.length, 1, 'kablo sayısı');
  eq(s.wires.length, 8, 'damar sayısı');
  eq(res.createdConnectors.length, 1, 'senaryo A\'da yalnızca karşı uç eklenir');
});

t('karşı uç aynı kütüphane kaydından gelir (RJ45 → RJ45)', () => {
  const { res } = scenarioA();
  eq(res.connectorB.libraryId, 'rj45');
  eq(HSchema.signalPins(res.connectorB).length, 8, 'karşı uçta 8 pin olmalı');
  eq(res.connectorB.gender, 'pin', 'yama kablosunun iki ucu da fiştir');
});

t('damarlar pin↔pin (düz kablo) bağlanır', () => {
  const { s, res } = scenarioA();
  res.wires.forEach((w) => {
    const a = endOf(s, w, 'a');
    const b = endOf(s, w, 'b');
    eq(a.pinNum, b.pinNum, 'pin numaraları eşleşmiyor: ' + a.label + ' ↔ ' + b.label);
  });
  const nums = res.wires.map((w) => endOf(s, w, 'a').pinNum);
  eq(nums.join(','), '1,2,3,4,5,6,7,8', 'pin sırası');
});

t('her damarın cableId + conductorId\'si doğru, renk damardan geliyor', () => {
  const { s, res } = scenarioA();
  const cab = res.cable;
  res.wires.forEach((w, i) => {
    eq(w.cableId, cab.id, 'cableId');
    const cond = cab.conductors.find((c) => c.id === w.conductorId);
    ok(cond, 'conductorId kabloda yok');
    eq(cond.num, String(i + 1), 'damar numarası pin numarasıyla aynı olmalı');
    eq(HColors.codeLabel(HSchema.wireColor(s, w)), HColors.codeLabel(cond.color), 'renk damardan gelmiyor');
    eq(HSchema.wireAwg(s, w), cond.awg, 'AWG damardan gelmiyor');
  });
  /* T568B: 1 = WH/OG, 4 = BU */
  eq(HColors.codeLabel(HSchema.wireColor(s, res.wires[0])), 'WH/OG');
  eq(HColors.codeLabel(HSchema.wireColor(s, res.wires[3])), 'BU');
});

t('T568B için 4 bükümlü çift grubu oluşur', () => {
  const { s, res } = scenarioA();
  eq(res.groups.length, 4, 'grup sayısı');
  eq(HSchema.wireGroupList(s).length, 4);
  res.groups.forEach((g) => {
    eq(g.type, 'twisted-pair', g.refDes + ' tipi');
    eq(g.wireIds.length, 2, g.refDes + ' üye sayısı');
    eq(HSchema.validateWireGroup(s, g).ok, true, g.refDes + ' doğrulaması: ' +
      HSchema.validateWireGroup(s, g).errors.join(' · '));
  });
  /* Çift 1 mavi: damar 5 ve 4 (T568B pin 4-5) */
  const p1 = res.groups.find((g) => (g.note || '').indexOf('Mavi') >= 0);
  ok(p1, 'mavi çift grubu yok');
  const nums = p1.wireIds.map((id) => endOf(s, HSchema.findWire(s, id), 'a').pinNum).sort();
  eq(nums.join(','), '4,5', 'mavi çift pinleri');
});

t('gruba giren damarlarda wire.twisted türetilir', () => {
  const { res } = scenarioA();
  res.wires.forEach((w) => eq(w.twisted, true, 'damar bükümlü işaretlenmemiş'));
});

t('uzunluk tüm damarlara ve kablo kaydına işlenir', () => {
  const { res } = scenarioA();
  eq(res.lengthMm, 1000);
  eq(res.cable.lengthMm, 1000, 'kablo kaydında uzunluk yok');
  res.wires.forEach((w) => eq(w.lengthMm, 1000, 'damar uzunluğu'));
});

t('uzunluk verilmezse varsayılan 1000 mm olur', () => {
  const s = newState();
  const res = HCables.createAssembly(s, { cableId: 'cat6-utp' });
  eq(res.lengthMm, 1000);
  eq(res.cable.lengthMm, 1000);
});

t('pin sinyalleri damar işlevinden kısa biçimde doldurulur', () => {
  const { res } = scenarioA();
  eq(HSchema.signalPins(res.connectorA)[0].signal, 'BI_DA+');
  eq(HSchema.signalPins(res.connectorB)[0].signal, 'BI_DA+');
});

t('takımın Ref Des\'leri çakışmıyor', () => {
  const { s } = scenarioA();
  const list = HSchema.allRefDes(s);
  eq(new Set(list).size, list.length, 'yinelenen Ref Des: ' + list.join(', '));
  eq(HDrc.checkRule(s, 'refdes-duplicate').length, 0, 'DRC Ref Des çakışması buldu');
});

/* ================================================================== */
console.log('\n=== Senaryo B — boşluktan bağımsız takım ===');

t('katalogdan seçilen kablo için iki uç birden üretilir', () => {
  const s = newState();
  const res = HCables.createAssembly(s, { cableId: 'cat6-utp', lengthMm: 2500, x: 100, y: 100, bx: 600, by: 100 });
  eq(s.connectors.length, 2);
  eq(res.createdConnectors.length, 2, 'iki uç da yeni olmalı');
  eq(res.connectorA.libraryId, 'rj45', 'kablo eşleşmesinden konektör türetilmedi');
  eq(res.connectorB.libraryId, 'rj45');
  eq(res.connectorA.x, 100);
  eq(res.connectorB.x, 600);
  res.wires.forEach((w) => eq(w.lengthMm, 2500));
});

t('bağımsız takım projeyi ikiye böler (HDrc.harnessGroups)', () => {
  const s = newState();
  HCables.createAssembly(s, { cableId: 'cat6-utp' });          /* ana demet */
  eq(HDrc.harnessGroups(s).length, 1, 'tek takım tek parçadır');
  eq(HDrc.checkRule(s, 'harness-split').length, 0, 'tek takımda uyarı olmamalı');

  HCables.createAssembly(s, { cableId: 'usb2' });               /* ikinci, bağımsız takım */
  const groups = HDrc.harnessGroups(s);
  eq(groups.length, 2, 'bağımsız takım ayrı bir demet olmalı');
  const f = HDrc.checkRule(s, 'harness-split');
  ok(f.length >= 1, 'harness-split uyarısı çıkmadı');
  f.forEach(x => eq(x.severity, 'warning', 'belirsiz kapsamda ayrı demet uyarı olmalı'));
  s.electricalSettings = { harnessScope:'single' };
  eq(HDrc.checkRule(s,'harness-split')[0].severity,'error');
});

t('USB takımında karşı uç Tip B olur (asimetrik kablo)', () => {
  const s = newState();
  const res = HCables.createAssembly(s, { cableId: 'usb2' });
  eq(res.connectorA.libraryId, 'usb-a');
  eq(res.connectorB.libraryId, 'usb-b');
  eq(res.wires.filter((w) => !w.shielded).length, 4, '4 sinyal damarı');
  /* USB 2.0 ekranlıdır; her iki gövdede de shell vardır -> ekran bağlanır */
  const shieldWire = res.wires.find((w) => w.shielded);
  ok(shieldWire, 'ekran damarı bağlanmadı');
  eq(endOf(s, shieldWire, 'a').isShell, true);
  eq(endOf(s, shieldWire, 'b').isShell, true);
  eq(res.groups.length, 1, 'USB 2.0 veri çifti tek bükümlü çifttir');
});

t('ekranlı RJ45 (STP) takımında ekran gövde pinsine bağlanır', () => {
  const s = newState();
  const res = HCables.createAssembly(s, { cableId: 'cat6-ftp', connectorLibraryId: 'rj45-stp' });
  eq(res.connectorA.libraryId, 'rj45-stp');
  eq(res.wires.length, 9, '8 sinyal + 1 ekran');
  const sh = res.wires[res.wires.length - 1];
  eq(sh.shielded, true);
  eq(endOf(s, sh, 'a').isShell, true);
  eq(endOf(s, sh, 'b').isShell, true);
  eq(res.notes.length, 0, 'beklenmeyen uyarı: ' + res.notes.join(' | '));
});

t('koaksiyel takım: 1 iç iletken + 1 ekran, bükümlü çift yok', () => {
  const s = newState();
  const res = HCables.createAssembly(s, { cableId: 'rg58' });
  eq(res.connectorA.libraryId, 'bnc');
  eq(res.connectorB.libraryId, 'bnc');
  eq(res.wires.length, 2, 'iç iletken + ekran');
  eq(res.groups.length, 0, 'koaksiyelde bükümlü çift olmaz');
  eq(endOf(s, res.wires[0], 'a').pinNum, 'C', 'merkez kontak etiketi');
});

t('şebeke kordonunda L / N / PE pinleri düz eşleşir', () => {
  const s = newState();
  const res = HCables.createAssembly(s, { cableId: 'mains-3core' });
  eq(res.connectorA.libraryId, 'iec-c13');
  eq(res.wires.length, 3);
  const pins = res.wires.map((w) => endOf(s, w, 'a').pinNum);
  eq(pins.join(','), 'L,N,PE');
  eq(HColors.codeLabel(HSchema.wireColor(s, res.wires[2])), 'GNYE', 'PE damarı yeşil-sarı olmalı');
});

t('gövdesi olmayan konektörde ekran bağlanamaz, damarlar ekranlı işaretlenir', () => {
  const s = newState();
  /* rj45 (gövdesiz) + cat6-ftp (ekranlı): bilerek uyumsuz eşleştirme */
  const res = HCables.createAssembly(s, { cableId: 'cat6-ftp', connectorLibraryId: 'rj45' });
  eq(res.wires.length, 8, 'ekran damarı bağlanmamalı');
  res.wires.forEach((w) => eq(w.shielded, true, 'damar ekranlı işaretlenmedi'));
  ok(res.notes.some((n) => n.indexOf('gövde') >= 0), 'durum notlanmadı: ' + res.notes.join(' | '));
});

t('pin sayısı damar sayısından azsa fazla damarlar bağlanmaz ve notlanır', () => {
  const s = newState();
  const j1 = libConnector(s, 'dsub-9', 'J1');          /* 9 pin */
  const res = HCables.createAssembly(s, { cableId: 'cat6-utp', sourceConnectorId: j1.id });
  eq(res.wires.length, 8, 'D-Sub 9 pin, Cat6 8 damar → 8 bağlantı');
  /* Ters durum: 1 pinli konektör, 8 damarlı kablo */
  const s2 = newState();
  const b1 = libConnector(s2, 'bnc', 'J1');
  const r2 = HCables.createAssembly(s2, { cableId: 'cat6-utp', sourceConnectorId: b1.id });
  eq(r2.wires.length, 1, 'yalnızca 1 pin kullanılabilir');
  ok(r2.notes.some((n) => n.indexOf('bağlanmadan') >= 0), 'eksik damar notlanmadı: ' + r2.notes.join(' | '));
});

/* ================================================================== */
console.log('\n=== Tekrar çalıştırma / tutarlılık ===');

t('aynı işlem iki kez çalıştırıldığında tutarlı sonuç verir', () => {
  const s = newState();
  const r1 = HCables.createAssembly(s, { cableId: 'cat6-utp', lengthMm: 500 });
  const r2 = HCables.createAssembly(s, { cableId: 'cat6-utp', lengthMm: 500 });

  eq(s.connectors.length, 4);
  eq(s.cables.length, 2);
  eq(s.wires.length, 16);
  eq(HSchema.wireGroupList(s).length, 8);

  /* Ref Des çakışması yok */
  const list = HSchema.allRefDes(s);
  eq(new Set(list).size, list.length, 'yinelenen Ref Des: ' + list.join(', '));
  eq(r1.cable.refDes, 'W1');
  eq(r2.cable.refDes, 'W2');
  eq([r1.connectorA.refDes, r1.connectorB.refDes, r2.connectorA.refDes, r2.connectorB.refDes].join(','),
    'J1,J2,J3,J4');

  /* İki takımın damarları birbirine karışmaz */
  const ids1 = new Set(r1.wires.map((w) => w.id));
  r2.wires.forEach((w) => ok(!ids1.has(w.id), 'damar kimliği yinelendi'));
  r2.wires.forEach((w) => eq(w.cableId, r2.cable.id, 'damar yanlış kabloya bağlı'));
  eq(HDrc.harnessGroups(s).length, 2);
});

t('araya silme girse de Ref Des çakışmaz', () => {
  const s = newState();
  const a = HCables.createAssembly(s, { cableId: 'rg58' });     /* J1, J2, W1 */
  HSchema.removeEntity(s, 'connector', a.connectorA.id);        /* J1 silindi */
  const b = HCables.createAssembly(s, { cableId: 'rg58' });
  const list = HSchema.allRefDes(s);
  eq(new Set(list).size, list.length, 'yinelenen Ref Des: ' + list.join(', '));
  eq(b.connectorA.refDes, 'J1', 'boşalan numara yeniden kullanılmalı');
  eq(b.cable.refDes, 'W2');
});

t('geçersiz katalog kimliğinde takım kurulmaz', () => {
  const s = newState();
  eq(HCables.createAssembly(s, { cableId: 'yok-boyle-kablo' }), null);
  eq(HCables.createAssembly(s, {}), null);
  eq(s.connectors.length, 0);
  eq(s.cables.length, 0);
  eq(s.wires.length, 0);
});

/* ================================================================== */
console.log('\n=== Takım uzunluğunun toplu değişmesi ===');

t('setAssemblyLength tüm damarları ve kablo kaydını günceller', () => {
  const s = newState();
  const res = HCables.createAssembly(s, { cableId: 'cat6-utp', lengthMm: 1000 });
  const n = HCables.setAssemblyLength(s, res.cable.id, 2750);
  eq(n, 8, 'güncellenen damar sayısı');
  eq(res.cable.lengthMm, 2750);
  s.wires.forEach((w) => eq(w.lengthMm, 2750));
});

t('setAssemblyLength yalnızca kendi takımını etkiler', () => {
  const s = newState();
  const r1 = HCables.createAssembly(s, { cableId: 'rg58', lengthMm: 300 });
  const r2 = HCables.createAssembly(s, { cableId: 'rg58', lengthMm: 300 });
  HCables.setAssemblyLength(s, r1.cable.id, 900);
  r1.wires.forEach((w) => eq(w.lengthMm, 900));
  r2.wires.forEach((w) => eq(w.lengthMm, 300));
  eq(r2.cable.lengthMm, 300);
});

t('setAssemblyLength geçersiz girdide durumu bozmaz', () => {
  const s = newState();
  const res = HCables.createAssembly(s, { cableId: 'rg58', lengthMm: 400 });
  eq(HCables.setAssemblyLength(s, null, 900), 0);
  res.wires.forEach((w) => eq(w.lengthMm, 400));
});

/* ================================================================== */
console.log('\n=== HSchema.nextRefDes ===');

t('kullanılmayan ilk numarayı verir', () => {
  const s = newState();
  eq(HSchema.nextRefDes(s, 'J'), 'J1');
  HSchema.addConnector(s, { refDes: 'J1' });
  HSchema.addConnector(s, { refDes: 'J3' });
  eq(HSchema.nextRefDes(s, 'J'), 'J2');
  HSchema.addConnector(s, { refDes: 'J2' });
  eq(HSchema.nextRefDes(s, 'J'), 'J4');
});

t('farklı varlık türlerindeki Ref Des\'leri de hesaba katar', () => {
  const s = newState();
  HSchema.addCable(s, { refDes: 'W1' });
  HSchema.addNode(s, { refDes: 'W2' });
  eq(HSchema.nextRefDes(s, 'W'), 'W3');
  eq(HSchema.allRefDes(s).indexOf('W1') >= 0, true);
});

/* ================================================================== */
console.log('\n=== Kural denetimi ile bütünlük ===');

t('kurulan takım kritik DRC hatası üretmez (kopukluk dışında)', () => {
  const s = newState();
  HCables.createAssembly(s, { cableId: 'cat6-utp' });
  const errs = HDrc.check(s).findings.filter((f) => f.severity === 'error');
  const other = errs.filter((f) => f.ruleId !== 'harness-split');
  eq(other.length, 0, 'beklenmeyen hata: ' + other.map((f) => f.ruleId + ': ' + f.message).join(' | '));
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);

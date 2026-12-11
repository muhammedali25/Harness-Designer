/* Damar grubu (bükümlü çift / üçlü / demet) testleri
 *
 * Bükümlülük tek bir kablonun onay kutusu değil, iki veya daha fazla damar
 * arasındaki bir ilişkidir. Bu paket core/schema.js içindeki state.wireGroups
 * modelini doğrular. ui/inspector.js DOM gerektirdiği için YÜKLENMEZ.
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
  'core/numbering.js', 'render/symbols.js', 'data/library.js', 'core/migrate.js', 'core/derive.js',
  'data/wirespec.js', 'core/mass.js', 'ui/bom.js', 'core/demo.js'].forEach(load);

const { HSchema, HMigrate, HDerive, HMass, HWireSpec, HBom, HDemo } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* n damarlı hazır proje: J1 ve J2 arasında n adet kablo */
function project(n) {
  const s = HSchema.createEmpty();
  const a = HSchema.addConnector(s, { refDes: 'J1', pinCount: n });
  const b = HSchema.addConnector(s, { refDes: 'J2', pinCount: n });
  const wires = [];
  for (let i = 0; i < n; i++) {
    wires.push(HSchema.addWire(s, {
      endA: { kind: 'connector', refId: a.id, pinId: HSchema.signalPins(a)[i].id },
      endB: { kind: 'connector', refId: b.id, pinId: HSchema.signalPins(b)[i].id },
      awg: '22', lengthMm: 300
    }));
  }
  return { s, a, b, wires };
}
const idsOf = (wires) => wires.map((w) => w.id);

console.log('\n=== Grup tipleri ve boş proje ===');
t('boş projede wireGroups dizisi var', () => {
  const s = HSchema.createEmpty();
  ok(Array.isArray(s.wireGroups), 'wireGroups dizi değil');
  eq(s.wireGroups.length, 0);
});
t('grup tipleri tanımlı ve üye sayısı sınırları tutarlı', () => {
  const T = HSchema.WIRE_GROUP_TYPES;
  ok(T.length >= 4, 'grup tipi az: ' + T.length);
  eq(new Set(T.map((x) => x.id)).size, T.length, 'yinelenen grup tipi kimliği');
  T.forEach((d) => {
    ok(d.id && d.tr, 'tipte id/tr eksik: ' + JSON.stringify(d));
    ok(d.minWires >= 2, d.id + ' en az 2 damar olmalı (büküm bir ilişkidir)');
    if (d.maxWires != null) ok(d.maxWires >= d.minWires, d.id + ' maxWires < minWires');
  });
  eq(HSchema.wireGroupType('twisted-pair').minWires, 2);
  eq(HSchema.wireGroupType('twisted-pair').maxWires, 2);
  eq(HSchema.wireGroupType('twisted-triple').minWires, 3);
  eq(HSchema.wireGroupType('twisted-quad').minWires, 4);
  eq(HSchema.wireGroupType('bundle').minWires, 2);
  eq(HSchema.wireGroupType('bundle').maxWires, null, 'demette üst sınır olmamalı');
});
t('bilinmeyen grup tipi null döner, çökmez', () => {
  eq(HSchema.wireGroupType('yok-boyle-tip'), null);
  eq(HSchema.isTwistedGroupType('bundle'), false);
  eq(HSchema.isTwistedGroupType('twisted-triple'), true);
});

console.log('\n=== Grup kurma ===');
t('2 kabloyla bükümlü çift kurulur, üyelerin twisted alanı true olur', () => {
  const { s, wires } = project(2);
  eq(wires[0].twisted, false, 'başlangıçta bükümlü olmamalı');
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: idsOf(wires), twistPerMeter: '12 tur/m' });
  eq(s.wireGroups.length, 1);
  eq(g.type, 'twisted-pair');
  eq(g.wireIds.length, 2);
  ok(g.refDes && g.refDes.indexOf('TP') === 0, 'referans TP ile başlamalı: ' + g.refDes);
  eq(HSchema.validateWireGroup(s, g).ok, true, 'geçerli grup doğrulamadan geçmeli');
  wires.forEach((w) => {
    eq(w.twisted, true, 'üye bükümlü işaretlenmedi');
    eq(w.twistPerMeter, '12 tur/m', 'büküm adımı üyeye yansımadı');
  });
});
t('1 kabloyla bükümlü çift kurulamaz (doğrulama hata verir)', () => {
  const { s, wires } = project(1);
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[0].id] });
  const v = HSchema.validateWireGroup(s, g);
  eq(v.ok, false, 'tek damarlı çift geçerli sayıldı');
  ok(v.errors.length >= 1, 'hata mesajı yok');
  ok(/en az 2 damar/.test(v.errors.join(' ')), 'hata metni üye sayısını anlatmıyor: ' + v.errors.join(' | '));
});
t('3 kablo bükümlü üçlü olur', () => {
  const { s, wires } = project(3);
  const g = HSchema.addWireGroup(s, { type: 'twisted-triple', wireIds: idsOf(wires) });
  eq(HSchema.validateWireGroup(s, g).ok, true, HSchema.validateWireGroup(s, g).errors.join(' | '));
  eq(g.wireIds.length, 3);
  wires.forEach((w) => eq(w.twisted, true, 'üçlü üyesi bükümlü değil'));
});
t('bükümlü çifte 3. damar eklenirse doğrulama üst sınırı yakalar', () => {
  const { s, wires } = project(3);
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: idsOf(wires) });
  const v = HSchema.validateWireGroup(s, g);
  eq(v.ok, false, 'üç damarlı çift geçerli sayıldı');
  ok(/en fazla 2 damar/.test(v.errors.join(' ')), v.errors.join(' | '));
});
t('demet (bundle) üyeleri bükümlü işaretlenmez', () => {
  const { s, wires } = project(4);
  const g = HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires) });
  eq(HSchema.validateWireGroup(s, g).ok, true);
  wires.forEach((w) => eq(w.twisted, false, 'demet üyesi bükümlü işaretlendi'));
});
t('ortak ekranlı grup varsayılan olarak ekranlı, üye kablonun kendi ekranı değişmez', () => {
  const { s, wires } = project(2);
  const g = HSchema.addWireGroup(s, { type: 'shielded-group', wireIds: idsOf(wires) });
  eq(g.shielded, true, 'ortak ekran varsayılanı');
  wires.forEach((w) => eq(w.shielded, false, 'grup ekranı kablonun kendi ekranına yazılmamalı'));
});
t('yinelenen üye kimliği grup kurulurken tekilleştirilir', () => {
  const { s, wires } = project(2);
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[0].id, wires[1].id, wires[0].id] });
  eq(g.wireIds.length, 2, 'yinelenen kimlik temizlenmedi');
});
t('aynı tipten ikinci grup ayrı referans alır', () => {
  const { s, wires } = project(4);
  const g1 = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[0].id, wires[1].id] });
  const g2 = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[2].id, wires[3].id] });
  ok(g1.refDes !== g2.refDes, 'referanslar çakıştı: ' + g1.refDes);
});

console.log('\n=== Sorgular ===');
t('groupsOfWire doğru grupları döndürür', () => {
  const { s, wires } = project(4);
  const tp = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[0].id, wires[1].id] });
  const bd = HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires) });
  eq(HSchema.groupsOfWire(s, wires[0].id).length, 2, 'kablo hem çiftte hem demette olmalı');
  eq(HSchema.groupsOfWire(s, wires[2].id).length, 1);
  eq(HSchema.groupsOfWire(s, wires[2].id)[0].id, bd.id);
  eq(HSchema.groupsOfWire(s, 'yok-boyle-kablo').length, 0);
  eq(HSchema.findWireGroup(s, tp.id).id, tp.id);
  eq(HSchema.findWireGroup(s, 'yok'), null);
  /* Demet içindeki bükümlü çift üyeleri bükümlü kalmalı */
  eq(wires[0].twisted, true, 'demete girince büküm kaybolmamalı');
  eq(wires[2].twisted, false);
});
t('grup etiketi okunabilir bir özet verir', () => {
  const { s, wires } = project(2);
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: idsOf(wires), twistPerMeter: '12 tur/m' });
  const lbl = HSchema.wireGroupLabel(s, g);
  ok(lbl.indexOf('Bükümlü Çift') === 0, 'etiket tipe göre başlamalı: ' + lbl);
  ok(lbl.indexOf(g.refDes) > 0 && lbl.indexOf('2 damar') > 0 && lbl.indexOf('12 tur/m') > 0, lbl);
});

console.log('\n=== Grup silme ve üye düşmesi ===');
t('grup silinince üyelerin twisted alanı geri alınır', () => {
  const { s, wires } = project(2);
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: idsOf(wires) });
  wires.forEach((w) => eq(w.twisted, true));
  HSchema.removeWireGroup(s, g.id);
  eq(s.wireGroups.length, 0, 'grup silinmedi');
  wires.forEach((w) => eq(w.twisted, false, 'grup silinince büküm geri alınmalı'));
});
t('iki büküm grubundan biri silinince diğerinin bükümü korunur', () => {
  const { s, wires } = project(4);
  const g1 = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[0].id, wires[1].id] });
  HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[2].id, wires[3].id] });
  HSchema.removeWireGroup(s, g1.id);
  eq(wires[0].twisted, false);
  eq(wires[2].twisted, true, 'ikinci çiftin bükümü kayboldu');
});
t('olmayan grubu silmek çökmez', () => {
  const s = HSchema.createEmpty();
  eq(HSchema.removeWireGroup(s, 'yok'), null);
});
t('gruptaki bir kablo silinince grup üyeliğinden düşer ve grup tutarlı kalır', () => {
  const { s, wires } = project(3);
  const g = HSchema.addWireGroup(s, { type: 'twisted-triple', wireIds: idsOf(wires) });
  HSchema.removeWire(s, wires[2].id);
  eq(s.wires.length, 2);
  const g2 = HSchema.findWireGroup(s, g.id);
  ok(g2, 'iki damar kaldığı için grup korunmalıydı');
  eq(g2.wireIds.length, 2, 'silinen kablo gruptan düşmedi');
  eq(g2.wireIds.indexOf(wires[2].id), -1, 'silinen kimlik hâlâ grupta');
  /* Üçlü, iki damarla üçlü sayılamaz: nötr demete düşürülür ve büküm iddiası kalkar */
  eq(g2.type, 'bundle', 'üye sayısı azalınca demete düşmeliydi');
  eq(g2.wireIds.every((id) => HSchema.findWire(s, id) !== null), true, 'grupta hayalet kablo kaldı');
  wires.slice(0, 2).forEach((w) => eq(w.twisted, false, 'demete düşen grubun üyesi bükümlü kaldı'));
  eq(HSchema.validateWireGroup(s, g2).ok, true, HSchema.validateWireGroup(s, g2).errors.join(' | '));
});
t('iki damarlı grupta bir kablo silinince grup tamamen kalkar', () => {
  const { s, wires } = project(2);
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: idsOf(wires) });
  HSchema.removeWire(s, wires[1].id);
  eq(HSchema.findWireGroup(s, g.id), null, 'tek damar kalan grup silinmeliydi');
  eq(s.wireGroups.length, 0);
  eq(wires[0].twisted, false, 'kalan kablonun bükümü geri alınmalı');
});
t('konektör silinince ona bağlı kablolar gruplardan da düşer', () => {
  const { s, a, wires } = project(3);
  const g = HSchema.addWireGroup(s, { type: 'twisted-triple', wireIds: idsOf(wires) });
  HSchema.removeEntity(s, 'connector', a.id);
  eq(s.wires.length, 0, 'kablolar silinmedi');
  eq(HSchema.findWireGroup(s, g.id), null, 'üyesiz grup silinmeliydi');
  eq(s.wireGroups.length, 0);
});
t('gruptan elle çıkarma üyeliği ve bükümü günceller', () => {
  const { s, wires } = project(4);
  const g = HSchema.addWireGroup(s, { type: 'twisted-quad', wireIds: idsOf(wires) });
  const res = HSchema.removeWireFromGroup(s, g.id, wires[3].id);
  eq(res, 'demete-dusuruldu', 'sonuç: ' + res);
  eq(g.wireIds.length, 3);
  eq(wires[3].twisted, false, 'çıkarılan kablonun bükümü geri alınmalı');
  eq(HSchema.findWireGroup(s, g.id).type, 'bundle');
});
t('gruba kablo eklenince büküm üyeye yansır', () => {
  const { s, wires } = project(3);
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[0].id, wires[1].id] });
  HSchema.addWireToGroup(s, g.id, wires[2].id);
  eq(g.wireIds.length, 3);
  eq(wires[2].twisted, true);
  eq(HSchema.validateWireGroup(s, g).ok, false, 'üç damarlı çift geçerli sayılmamalı');
});

console.log('\n=== Doğrulama kuralları ===');
t('aynı kablo iki büküm grubuna eklenemez (doğrulama yakalar)', () => {
  const { s, wires } = project(3);
  HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[0].id, wires[1].id] });
  const g2 = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[1].id, wires[2].id] });
  const v = HSchema.validateWireGroup(s, g2);
  eq(v.ok, false, 'çakışan büküm üyeliği yakalanmadı');
  ok(/birden fazla büküm grubunda/.test(v.errors.join(' ')), v.errors.join(' | '));
});
t('bükümlü çift ayrıca bir demetin içinde olabilir', () => {
  const { s, wires } = project(4);
  const tp = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[0].id, wires[1].id] });
  const bd = HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires) });
  eq(HSchema.validateWireGroup(s, tp).ok, true, HSchema.validateWireGroup(s, tp).errors.join(' | '));
  eq(HSchema.validateWireGroup(s, bd).ok, true, HSchema.validateWireGroup(s, bd).errors.join(' | '));
});
t('var olmayan kablo kimliği doğrulamada yakalanır', () => {
  const { s, wires } = project(2);
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: [wires[0].id, 'yok-boyle-kablo'] });
  const v = HSchema.validateWireGroup(s, g);
  eq(v.ok, false);
  ok(/Kablo bulunamadı/.test(v.errors.join(' ')), v.errors.join(' | '));
});
t('bilinmeyen tip ve boş grup doğrulamada yakalanır, çökmez', () => {
  const s = HSchema.createEmpty();
  const v1 = HSchema.validateWireGroup(s, { id: 'x', type: 'yok-boyle-tip', wireIds: [] });
  eq(v1.ok, false);
  const v2 = HSchema.validateWireGroup(s, null);
  eq(v2.ok, false);
  ok(Array.isArray(v2.errors) && v2.errors.length >= 1);
});

console.log('\n=== Geriye dönük uyumluluk ===');
t('eski proje (wireGroups alanı olmayan state) çökmez', () => {
  const { s, wires } = project(2);
  delete s.wireGroups;                       // v2.6 öncesi kayıt
  eq(HSchema.groupsOfWire(s, wires[0].id).length, 0);
  eq(HSchema.findWireGroup(s, 'x'), null);
  eq(HSchema.wireGroupList(s).length, 0);
  HSchema.removeWire(s, wires[0].id);        // silme yolu da çökmemeli
  const g = HSchema.addWireGroup(s, { type: 'bundle', wireIds: [wires[1].id] });
  ok(Array.isArray(s.wireGroups), 'dizi kendiliğinden oluşmalı');
  eq(HSchema.validateWireGroup(s, g).ok, false, 'tek damarlı demet geçerli sayılmamalı');
});
t('wireGroups alanı bozuk (null) ise savunmacı davranır', () => {
  const { s, wires } = project(2);
  s.wireGroups = null;
  eq(HSchema.wireGroupList(s).length, 0);
  const g = HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: idsOf(wires) });
  eq(HSchema.validateWireGroup(s, g).ok, true);
});
t('eski projedeki elle işaretlenmiş wire.twisted bozulmaz', () => {
  const { s, wires } = project(2);
  wires[0].twisted = true;
  wires[0].twistPerMeter = '10 tur/m';
  /* Bu kablo hiçbir gruba girmiyor; başka bir grup kurulması onu etkilememeli. */
  HSchema.addWireGroup(s, { type: 'bundle', wireIds: [wires[1].id] });
  eq(wires[0].twisted, true, 'eski büküm işareti silindi');
  eq(wires[0].twistPerMeter, '10 tur/m');
});
t('migrate normalizeV2 eski dosyada wireGroups dizisini üretir', () => {
  const raw = JSON.parse(JSON.stringify(HSchema.createEmpty()));
  delete raw.wireGroups;
  const s = HMigrate.migrate(raw);
  ok(Array.isArray(s.wireGroups), 'taşımadan sonra wireGroups dizisi yok');
  eq(s.wireGroups.length, 0);
});
t('kaydedilmiş gruplar taşımadan sağ çıkar', () => {
  const { s, wires } = project(2);
  HSchema.addWireGroup(s, { type: 'twisted-pair', wireIds: idsOf(wires), twistPerMeter: '12 tur/m' });
  const round = HMigrate.migrate(JSON.parse(JSON.stringify(s)));
  eq(round.wireGroups.length, 1, 'grup kayıp');
  eq(round.wireGroups[0].wireIds.length, 2);
  eq(round.wireGroups[0].twistPerMeter, '12 tur/m');
  eq(HSchema.validateWireGroup(round, round.wireGroups[0]).ok, true);
});
t('syncWireGroups elle bozulmuş dosyayı toparlar', () => {
  const { s, wires } = project(3);
  const g = HSchema.addWireGroup(s, { type: 'twisted-triple', wireIds: idsOf(wires) });
  g.wireIds.push('hayalet-kablo');            // dosyada kalmış ölü referans
  g.wireIds.push(wires[0].id);                // yinelenen üye
  HSchema.syncWireGroups(s);
  const g2 = HSchema.findWireGroup(s, g.id);
  eq(g2.wireIds.length, 3, 'ölü/yinelenen referanslar temizlenmedi');
  eq(HSchema.validateWireGroup(s, g2).ok, true, HSchema.validateWireGroup(s, g2).errors.join(' | '));
});

console.log('\n=== Ortak kılıfın fiziksel kapsamı ===');
t('doğrudan aynı parçadan geçen iki kablo tek ortak uzunluk verir', () => {
  const { s, wires } = project(2);
  wires[0].sleeveType = 'braid';
  const g = HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires), sleeveType: 'heatshrink' });
  const before = JSON.stringify(s);
  const cover = HSchema.groupCovering(s, g);
  eq(cover.spans.length, 1);
  eq(cover.lengthMm, 300);
  eq(g.sleeveType, 'heatshrink');
  eq(wires[0].sleeveType, 'braid');
  eq(wires[1].sleeveType, 'none');
  eq(JSON.stringify(s), before, 'hesap duruma yazdı');
});
t('dallanan ve ters yönlü iki teli sadece ortak fiziksel parça bağlar', () => {
  const { s, wires } = project(2);
  const knot = HSchema.addNode(s, { type: 'breakout' });
  const branch = HSchema.addConnector(s, { refDes: 'J3', pinCount: 1 });
  wires[0].route = [knot.id];
  wires[1].route = [knot.id];
  wires[1].endB = { kind: 'connector', refId: branch.id, pinId: branch.pins[0].id };
  HSchema.swapWireEnds(wires[1]);
  const common = HSchema.addSegment(s, {
    fromRef: wires[0].endA, toRef: { kind: 'node', refId: knot.id }, lengthMm: 125.5
  });
  const g = HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires) });
  const actual = HSchema.groupCovering(s, g);
  eq(actual.keys.join(','), HSchema.segmentKey(common));
  eq(actual.lengthMm, 125.5);
  s.segments.push({ ...common, id: 'duplicate-length' });
  eq(HSchema.groupCovering(s, g).lengthMm, null, 'birden çok boy kaydı kabul edildi');
});
t('eksik veya çelişkili doğrudan boy, kablo toplamıyla doldurulmaz', () => {
  const { s, wires } = project(2);
  const g = HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires), sleeveType: 'heatshrink' });
  wires[1].lengthMm = 350;
  eq(HSchema.groupCovering(s, g).lengthMm, null);
  const common = HSchema.addSegment(s, { fromRef: wires[0].endA, toRef: wires[0].endB, lengthMm: 230 });
  eq(HSchema.groupCovering(s, g).lengthMm, 230);
  common.lengthMm = 0;
  wires[1].lengthMm = 300;
  eq(HSchema.groupCovering(s, g).lengthMm, null, 'ölçüsüz açık parça kaydı atlandı');
});
t('hazır kablonun sabit kesim boyu ortak kılıf ölçüsü yerine geçmez', () => {
  const { s, wires } = project(2);
  s.cables.push({ id: 'precut-300', openEnded: true, lengthMm: 300 });
  wires[0].cableId = 'precut-300';
  const g = HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires), sleeveType: 'braid' });
  eq(HSchema.groupCovering(s, g).spans.length, 1);
  eq(HSchema.groupCovering(s, g).lengthMm, null);
  HSchema.addSegment(s, { fromRef: wires[0].endA, toRef: wires[0].endB, lengthMm: 200 });
  eq(HSchema.groupCovering(s, g).lengthMm, 200);
});
t('geçersiz pin veya kaybolmuş güzergâh ortak kaplama üretmez', () => {
  const { s, wires } = project(2);
  const g = HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires) });
  wires[0].route = ['missing-waypoint'];
  eq(HSchema.groupCovering(s, g).keys.length, 0);
  wires[0].route = [];
  wires[0].endA.pinId = 'missing-pin';
  eq(HSchema.groupCovering(s, g).lengthMm, null);
});
t('eski ayrı kılıf ve yeni ortak kılıf birlikte kaydedilip açılır', () => {
  const { s, wires } = project(2);
  wires[0].sleeveType = 'spiral';
  const g = HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires), sleeveType: 'braid' });
  const loaded = HMigrate.migrate(JSON.parse(JSON.stringify(s)));
  eq(loaded.wireGroups[0].id, g.id);
  eq(loaded.wireGroups[0].sleeveType, 'braid');
  eq(loaded.wires[0].sleeveType, 'spiral');
  eq(loaded.wires[1].sleeveType, 'none');
});

console.log('\n=== Örnek proje bütünlüğü ===');
t('HDemo.build() projesi hâlâ kurulur', () => {
  const d = HDemo.build();
  ok(d.connectors.length > 0, 'konektör yok');
  ok(d.wires.length > 0, 'kablo yok');
  ok(Array.isArray(d.wireGroups), 'örnek projede wireGroups dizisi yok');
});
t('HDerive.syncAll örnek projede çalışır', () => {
  const d = HDemo.build();
  HDerive.syncAll(d);
  ok(d.bom.length > 0, 'BOM üretilmedi');
  ok(d.testPlan.length > 0, 'test planı üretilmedi');
});
t('örnek projede bükümlü çift kurulup çözülünce türev çıktılar tutarlı', () => {
  const d = HDemo.build();
  const two = d.wires.slice(0, 2).map((w) => w.id);
  const g = HSchema.addWireGroup(d, { type: 'twisted-pair', wireIds: two, twistPerMeter: '12 tur/m' });
  eq(HSchema.validateWireGroup(d, g).ok, true, HSchema.validateWireGroup(d, g).errors.join(' | '));
  HDerive.syncAll(d);
  ok(d.testPlan.some((r) => /Büküm Adımı/.test(r.testName || '')), 'büküm adımı testi üretilmedi');
  HSchema.removeWireGroup(d, g.id);
  HDerive.syncAll(d);
  eq(d.wires[0].twisted, false, 'grup çözülünce büküm kalkmalı');
  ok(d.bom.length > 0, 'BOM bozuldu');
});

console.log('\n=== Ortak kaplama malzemesi ===');
const sharedRows = (state) => state.bom.filter((row) => row.autoKey?.startsWith('sleeve-group:'));

t('ortak makaron bir kez ve bireysel örgüden ayrı sayılır', () => {
  const { s, wires } = project(3);
  wires[0].sleeveType = 'braid';
  const bundle = HSchema.addWireGroup(s, {
    type: 'bundle', wireIds: idsOf(wires.slice(0, 2)), sleeveType: 'heatshrink'
  });
  HSchema.addSegment(s, { fromRef: wires[0].endA, toRef: wires[0].endB, lengthMm: 250 });
  HDerive.syncBom(s);
  eq(sharedRows(s).length, 1);
  eq(sharedRows(s)[0].qty, 250, 'ölçülü ortak parça bir kez sayılır');
  eq(sharedRows(s)[0].refDes, bundle.refDes);
  eq(s.bom.find((row) => row.autoKey === 'sleeve:braid').qty, 300, 'bireysel kaplama korunur');
  eq(wires[1].sleeveType, 'none', 'ortak makaron üyeye yazılmaz');
  eq(wires[2].sleeveType, 'none', 'aynı hattın grup dışı üyesi değişmez');
});

t('ölçülmeyen ortak boy CSV ve tabloda eksik olarak bildirilir, boy girildiğinde durum temizlenir', () => {
  const { s, wires } = project(2);
  wires[1].lengthMm = 320;
  HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires), sleeveType: 'braid' });
  HDerive.syncBom(s);
  const [row] = sharedRows(s);
  eq(row.qty, '', 'uyuşmayan tel boyları bir ortak miktar üretmez');
  eq(row.coverLengthIssue, 'missing-length');
  ok(HBom.coverLengthStatus(row, 'en').includes('shared route length'));
  ok(HBom.toCsv(s).includes('ortak güzergâh boyu eksik'));
  HSchema.addSegment(s, { fromRef: wires[0].endA, toRef: wires[0].endB, lengthMm: 275 });
  HDerive.syncBom(s);
  eq(sharedRows(s)[0].id, row.id, 'otomatik satırın kimliği korunur');
  eq(row.qty, 275);
  eq(row.coverLengthIssue, '');
  eq(HBom.coverLengthStatus(row, 'en'), '');
});

t('güzergâhı ayrılmış grubun kaplaması tahmini sipariş miktarı üretmez', () => {
  const { s, wires } = project(2);
  const bypass = HSchema.addNode(s, { refDes: 'BP1', type: 'breakout' });
  wires[1].route = [bypass.id];
  HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires), sleeveType: 'heatshrink' });
  HDerive.syncBom(s);
  const [row] = sharedRows(s);
  eq(row.qty, '');
  eq(row.coverLengthIssue, 'no-route');
  ok(HBom.undefOf(row, 'tr').text.includes('ortak güzergâh tanımlı değil'));
  const mass = HMass.projectMass(s);
  eq(mass.sleeving, 0);
  eq(mass.estimatedSharedSleeveCount, 0);
  ok(mass.unknownItems.some((entry) => entry.kind === 'sleeving' && entry.label.includes(row.refDes)));
});

t('ortak kılıf kütlesi yalnız grubun kendi üyelerinin çapını kullanır', () => {
  const { s, wires } = project(3);
  wires[2].awg = '10';
  const group = HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires.slice(0, 2)), sleeveType: 'braid' });
  const diameter = HMass.bundleOD(s, wires.slice(0, 2));
  const expected = Math.round(HWireSpec.sleeveMassPerMeter('braid', diameter) * 30) / 100;
  const wrap = HMass.projectMass(s);
  eq(wrap.sleeving, expected);
  eq(wrap.estimatedSharedSleeveCount, 1);
  HSchema.removeWireGroup(s, group.id);
  eq(HMass.projectMass(s).sleeving, 0, 'grup silinince ortak kılıf kalmaz');
});

t('beş pinli konektörden ayrılan beş serbest uç tek grup çıkışı tarif eder', () => {
  const s = HSchema.createEmpty();
  const c = HSchema.addConnector(s, { refDes: 'J1', pinCount: 5 });
  const wires = HSchema.signalPins(c).map((pin, i) => {
    const end = HSchema.addTerminal(s, { refDes: 'E' + (i+1), type: 'loose' });
    const source = { kind: 'connector', refId: c.id, pinId: pin.id };
    const terminal = { kind: 'terminal', refId: end.id };
    return HSchema.addWire(s, {
      endA: i % 2 ? terminal : source, endB: i % 2 ? source : terminal, lengthMm: 300 + i * 15
    });
  });
  const g = HSchema.addWireGroup(s, { type: 'bundle', wireIds: idsOf(wires), sleeveType: 'heatshrink' });
  const paths = JSON.stringify(s.wires.map((w) => HSchema.wirePathRefs(s, w)));
  const cover = HSchema.groupCovering(s, g);
  eq(cover.spans.length, 0);
  eq(cover.fanout.sourceKey, 'connector:' + c.id);
  eq(cover.fanout.legs.length, 5);
  eq(cover.lengthMm, null);
  eq(cover.fanout.limitMm, 300);
  HDerive.syncBom(s);
  const row = () => s.bom.find((line) => line.autoKey === 'sleeve-group:' + g.id + ':heatshrink');
  eq(row().qty, '');
  eq(row().coverLengthIssue, 'missing-length');
  row().coverLengthIssue = 'no-route';
  const manual = { id: 'manual', auto: false, locked: true, qty: 4 };
  s.bom.push(manual);
  const originalRows = s.bom.slice();
  HDerive.refreshSharedCoveringRows(s);
  eq(row().coverLengthIssue, 'missing-length');
  eq(s.bom.length, originalRows.length);
  ok(s.bom.every((line, i) => line === originalRows[i]));
  row().locked = true;
  g.fanoutLengthMm = 110;
  HDerive.refreshSharedCoveringRows(s);
  eq(row().qty, '');
  row().locked = false;
  HDerive.syncBom(s);
  eq(row().qty, 110);
  eq(row().coverLengthIssue, '');
  eq(JSON.stringify(s.wires.map((w) => HSchema.wirePathRefs(s, w))), paths);
  g.fanoutLengthMm = 315;
  eq(HSchema.groupCovering(s, g).lengthMm, null);
  const first = wires[0];
  HSchema.addWire(s, { endA: first.endA, endB: first.endB, lengthMm: 300 });
  eq(HSchema.groupCovering(s, g).fanout, null, 'bağımsız damar demete dahil edildi');
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);

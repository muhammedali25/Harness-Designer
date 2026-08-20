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
  'core/demo.js'].forEach(load);

const { HSchema, HMigrate, HDerive, HDemo } = sandbox;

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

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);

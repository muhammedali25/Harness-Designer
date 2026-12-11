/* Hazır kablo kataloğu testi
 *   data/cables.js — HCables: çok damarlı hazır kablo kayıtları,
 *                    damar renkleri/işlevleri, çift eşleşmeleri ve
 *                    HSchema kablosuna uygulama (applyToCable / createCable)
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
  'data/cables.js'].forEach(load);

const { HSchema, HColors, HCables, HWireSpec } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* Farklı tire/eksi karakterlerini eşitler (D− / D-) */
const nf = (s) => String(s == null ? '' : s).replace(/[−–—]/g, '-');
const fnsOf = (id) => HCables.conductorFunctions(id).map(nf);
const hasFn = (list, needle) => list.some((f) => f.indexOf(nf(needle)) >= 0);
const colorOf = (e, num) => {
  const c = e.conductors.find((x) => x.num === String(num));
  return c ? HColors.codeLabel(c.color) : null;
};
const newState = () => HSchema.createEmpty();

const T568B = [
  ['1', 'WH/OG'], ['2', 'OG'], ['3', 'WH/GN'], ['4', 'BU'],
  ['5', 'WH/BU'], ['6', 'GN'], ['7', 'WH/BN'], ['8', 'BN']
];

console.log('\n=== Katalog yapısı ===');
t('katalog dolu ve kimlikler benzersiz', () => {
  ok(HCables.CATALOG.length >= 18, 'kayıt sayısı az: ' + HCables.CATALOG.length);
  const ids = HCables.CATALOG.map((e) => e.id);
  eq(new Set(ids).size, ids.length, 'yinelenen kayıt kimliği');
  ok(HCables.DISCLAIMER && HCables.DISCLAIMER.length > 30, 'uyarı metni yok');
});
t('her kaydın zorunlu alanları var', () => {
  const cats = HCables.CATEGORIES.map((c) => c.id);
  const types = HSchema.CABLE_TYPES.map((c) => c.id);
  HCables.CATALOG.forEach((e) => {
    ok(e.id && e.name, 'kimlik/ad eksik: ' + e.id);
    ok(cats.indexOf(e.category) >= 0, e.id + ' geçersiz kategori: ' + e.category);
    ok(e.template && e.standard === null || typeof e.standard === 'string' && e.standard.length > 3 || /^https:\/\//.test(e.source || ''), e.id + ' standart veya üretici kaynağı eksik');
    ok(Array.isArray(e.manufacturerExamples), e.id + ' manufacturerExamples dizi değil');
    ok('partPattern' in e, e.id + ' partPattern alanı yok');
    ok(typeof e.conductorCount === 'number' && e.conductorCount >= 1, e.id + ' conductorCount geçersiz');
    ok(Array.isArray(e.pairs), e.id + ' pairs dizi değil');
    ok(typeof e.shielded === 'boolean', e.id + ' shielded boolean değil');
    ok(e.jacketColor && HColors.info(e.jacketColor), e.id + ' geçersiz kılıf rengi: ' + e.jacketColor);
    ok(typeof e.note === 'string' && e.note.length > 10, e.id + ' not eksik');
    ok(types.indexOf(e.schemaType) >= 0, e.id + ' geçersiz schemaType: ' + e.schemaType);
  });
});
t('conductors.length === conductorCount', () => {
  HCables.CATALOG.forEach((e) => {
    eq(e.conductors.length, e.conductorCount, e.id + ' damar sayısı tutmuyor:');
  });
});
t('her damarın rengi geçerli bir HColors kodu', () => {
  HCables.CATALOG.forEach((e) => {
    e.conductors.forEach((c) => {
      ok(e.template && !c.color.base || HColors.info(c.color.base), e.id + ' damar ' + c.num + ' geçersiz renk: ' + c.color.base);
      if (c.color.stripe) ok(HColors.info(c.color.stripe), e.id + ' damar ' + c.num + ' geçersiz şerit: ' + c.color.stripe);
    });
  });
});
t('damar numaraları benzersiz ve işlevleri tanımlı', () => {
  HCables.CATALOG.forEach((e) => {
    const nums = e.conductors.map((c) => c.num);
    eq(new Set(nums).size, nums.length, e.id + ' yinelenen damar numarası');
    e.conductors.forEach((c) => ok(c.fn && c.fn.length > 0, e.id + ' damar ' + c.num + ' işlevi boş'));
  });
});
t('damar kesitleri AWG tablosunda tanımlı', () => {
  HCables.CATALOG.forEach((e) => {
    e.conductors.forEach((c) => {
      ok(e.template && c.awg === null || HWireSpec.byAwg(c.awg), e.id + ' damar ' + c.num + ' AWG tabloda yok: ' + c.awg);
    });
  });
});
t('ekranlı kayıtlarda ekran tipi tanımlı, ekransızlarda null', () => {
  const sids = HCables.SHIELD_TYPES.map((s) => s.id);
  HCables.CATALOG.forEach((e) => {
    if (e.shielded) {
      ok(sids.indexOf(e.shieldType) >= 0, e.id + ' geçersiz shieldType: ' + e.shieldType);
      ok(HCables.shieldTypeLabel(e.shieldType).length > 0, e.id + ' ekran etiketi yok');
    } else {
      eq(e.shieldType, null, e.id + ' ekransız kayıtta shieldType dolu');
    }
  });
});
t('sayısal alanlar ya geçerli ya null (uydurma yok)', () => {
  HCables.CATALOG.forEach((e) => {
    [['impedanceOhm', e.impedanceOhm], ['odMm', e.odMm],
      ['temperatureC', e.temperatureC], ['voltageV', e.voltageV]].forEach(([k, v]) => {
      if (v !== null) {
        ok(typeof v === 'number' && isFinite(v) && v > 0, e.id + ' ' + k + ' geçersiz: ' + v);
      }
    });
  });
});
t('bükümlü kayıtlarda pairs tanımlı ve her çift 2 damara işaret eder', () => {
  HCables.CATALOG.forEach((e) => {
    if (!e.twisted) return;
    if (e.schemaType === 'coax') return;
    ok(e.pairs.length >= 1 || e.conductorCount > 2,
      e.id + ' bükümlü ama çift tanımı yok');
    e.pairs.forEach((p) => {
      ok(p.id, e.id + ' çift kimliği yok');
      eq(p.conductors.length, 2, e.id + '/' + p.id + ' çiftte 2 damar olmalı:');
      p.conductors.forEach((n) => {
        const c = e.conductors.find((x) => x.num === n);
        ok(c, e.id + '/' + p.id + ' çiftte olmayan damar: ' + n);
        eq(c.pair, p.id, e.id + ' damar ' + n + ' çift referansı ters:');
      });
      /* Büküm adımı üreticiye özgü; bilinmiyor olarak null bırakılmalı */
      ok(p.twistPerMeter === null || p.twistPerMeter > 0, e.id + '/' + p.id + ' büküm adımı geçersiz');
    });
    const paired = e.conductors.filter((c) => c.pair);
    paired.forEach((c) => {
      ok(e.pairs.some((p) => p.id === c.pair), e.id + ' damar ' + c.num + ' tanımsız çifte işaret ediyor');
    });
  });
});
t('pairConductors çiftin damarlarını döndürür', () => {
  const cs = HCables.pairConductors('cat5e-utp', 'P3');
  eq(cs.length, 2);
  eq(cs.map((c) => HColors.codeLabel(c.color)).sort().join(','), 'GN,WH/GN');
  eq(HCables.pairConductors('cat5e-utp', 'YOK').length, 0);
  eq(HCables.pairConductors('yok-boyle-kayit', 'P1').length, 0);
});

console.log('\n=== Ağ / veri kayıtları ===');
t('Cat5e ve Cat6 kayıtlarında T568B renk düzeni doğru', () => {
  ['cat5e-utp', 'cat6-utp', 'cat6-ftp'].forEach((id) => {
    const e = HCables.findById(id);
    ok(e, id + ' kaydı yok');
    eq(e.conductorCount, 8, id + ' damar sayısı:');
    T568B.forEach(([num, code]) => {
      eq(colorOf(e, num), code, id + ' damar ' + num + ' rengi:');
    });
  });
});
t('Cat kayıtlarında 4 çift ve beyaz şeritli eşler', () => {
  ['cat5e-utp', 'cat6-utp', 'cat6-ftp'].forEach((id) => {
    const e = HCables.findById(id);
    eq(e.pairs.length, 4, id + ' çift sayısı:');
    eq(e.impedanceOhm, 100, id + ' empedans:');
    e.pairs.forEach((p) => {
      const cs = HCables.pairConductors(e, p.id);
      const striped = cs.find((c) => c.color.base === 'WH' && c.color.stripe);
      const solid = cs.find((c) => !c.color.stripe);
      ok(striped, id + '/' + p.id + ' beyaz şeritli tel yok');
      ok(solid, id + '/' + p.id + ' düz renkli tel yok');
      eq(striped.color.stripe, solid.color.base, id + '/' + p.id + ' çift renkleri eşleşmiyor:');
    });
    /* T568B çift eşleşmesi: mavi 4-5, turuncu 1-2, yeşil 3-6, kahve 7-8 */
    const map = {};
    e.pairs.forEach((p) => { map[p.conductors.slice().sort().join('-')] = true; });
    ['4-5', '1-2', '3-6', '7-8'].forEach((k) => ok(map[k], id + ' T568B çifti eksik: ' + k));
  });
});
t('USB 2.0 işlevleri ve renkleri doğru', () => {
  const e = HCables.findById('usb2');
  ok(e, 'usb2 kaydı yok');
  eq(e.conductorCount, 4);
  const fns = fnsOf('usb2');
  ok(hasFn(fns, 'VBUS'), 'VBUS yok: ' + fns.join(','));
  ok(fns.some((f) => f === 'D-'), 'D− yok: ' + fns.join(','));
  ok(fns.some((f) => f === 'D+'), 'D+ yok: ' + fns.join(','));
  ok(fns.some((f) => f === 'GND'), 'GND yok: ' + fns.join(','));
  eq(colorOf(e, 1), 'RD', 'VBUS kırmızı olmalı:');
  eq(colorOf(e, 2), 'WH', 'D− beyaz olmalı:');
  eq(colorOf(e, 3), 'GN', 'D+ yeşil olmalı:');
  eq(colorOf(e, 4), 'BK', 'GND siyah olmalı:');
  eq(e.shielded, true, 'USB 2.0 ekranlı olmalı');
  eq(e.impedanceOhm, 90);
  eq(e.pairs.length, 1, 'D−/D+ çifti tanımlı olmalı:');
});
t('USB 3.0 SuperSpeed çiftleri tanımlı', () => {
  const e = HCables.findById('usb3');
  ok(e, 'usb3 kaydı yok');
  eq(e.conductorCount, 9);
  eq(e.pairs.length, 3, 'D çifti + SSTX + SSRX olmalı:');
  const fns = fnsOf('usb3');
  ['VBUS', 'GND', 'SSTX-', 'SSTX+', 'SSRX-', 'SSRX+'].forEach((s) => {
    ok(hasFn(fns, s), s + ' yok: ' + fns.join(','));
  });
  /* USB 2.0 damarları geri uyumluluk için aynı renklerde kalmalı */
  eq(colorOf(e, 1), 'RD'); eq(colorOf(e, 2), 'WH');
  eq(colorOf(e, 3), 'GN'); eq(colorOf(e, 4), 'BK');
});
t('RS-485 / PROFIBUS / CAN kayıtları bükümlü çift + ekran', () => {
  ['rs485-stp', 'profibus-dp-a', 'can-j1939'].forEach((id) => {
    const e = HCables.findById(id);
    ok(e, id + ' kaydı yok');
    eq(e.conductorCount, 2, id + ' damar sayısı:');
    eq(e.shielded, true, id + ' ekranlı olmalı');
    eq(e.twisted, true, id + ' bükümlü olmalı');
    eq(e.pairs.length, 1, id + ' çift sayısı:');
  });
  eq(HCables.findById('can-j1939').impedanceOhm, 120, 'CAN 120 Ω olmalı:');
  eq(colorOf(HCables.findById('can-j1939'), 1), 'YE', 'CAN_H sarı olmalı:');
  eq(colorOf(HCables.findById('can-j1939'), 2), 'GN', 'CAN_L yeşil olmalı:');
  const pb = HCables.findById('profibus-dp-a');
  eq(pb.jacketColor, 'VT', 'PROFIBUS kılıfı mor olmalı:');
  eq(colorOf(pb, 1), 'GN', 'PROFIBUS A yeşil olmalı:');
  eq(colorOf(pb, 2), 'RD', 'PROFIBUS B kırmızı olmalı:');
});
t('DMX512 ve RS-422 iki çift + ekran', () => {
  ['dmx512', 'rs422-2pair'].forEach((id) => {
    const e = HCables.findById(id);
    ok(e, id + ' kaydı yok');
    eq(e.conductorCount, 4, id + ' damar sayısı:');
    eq(e.pairs.length, 2, id + ' çift sayısı:');
    eq(e.shielded, true, id + ' ekranlı olmalı');
    eq(e.impedanceOhm, 120, id + ' empedans:');
  });
});

console.log('\n=== Havacılık / askeri kayıtlar ===');
t('M27500 ailesi 2/3/4 damar, ekranlı ve ekransız', () => {
  [2, 3, 4].forEach((n) => {
    const sh = HCables.findById('m27500-' + n + 'tg-sh');
    const un = HCables.findById('m27500-' + n + 'tg');
    ok(sh, n + ' damar ekranlı kayıt yok');
    ok(un, n + ' damar ekransız kayıt yok');
    eq(sh.conductorCount, n, 'ekranlı damar sayısı:');
    eq(un.conductorCount, n, 'ekransız damar sayısı:');
    eq(sh.shielded, true);
    eq(un.shielded, false);
    eq(sh.standard.indexOf('MIL-DTL-27500'), 0, 'standart alanı M27500 ile başlamalı:');
  });
  /* Alt sınır sınaması, TAM SAYI DEĞİL: bu satır eskiden kütüphanenin o günkü
   * büyüklüğünü donduruyordu ve MIL kategorisine yeni kayıt eklemeyi imkânsız
   * kılıyordu — testin işi kaydı korumak, büyümeyi yasaklamak değil. Kayıp
   * yine yakalanır (sayı düşerse kırılır), ekleme serbest kalır. */
  ok(HCables.byCategory('mil').length >= 9, 'MIL kategorisinden kayıt kaybolmuş');
});
t('MIL koaksiyel kayıtları empedans ve iç damar taşır', () => {
  [['rg58', 50, 4.95], ['rg316', 50, 2.49], ['rg179', 75, 2.54]].forEach(([id, z, od]) => {
    const e = HCables.findById(id);
    ok(e, id + ' kaydı yok');
    eq(e.conductorCount, 1, id + ' iç iletken sayısı:');
    eq(e.shielded, true, id + ' ekranlı olmalı');
    eq(e.schemaType, 'coax', id + ' şema tipi:');
    eq(e.impedanceOhm, z, id + ' empedans:');
    eq(e.odMm, od, id + ' dış çap:');
  });
});
t('koaksiyel dış çapları HWireSpec ile tutarlı', () => {
  [['rg316', 'RG-316'], ['rg179', 'RG-179']].forEach(([id, typeId]) => {
    eq(HCables.findById(id).odMm, HWireSpec.odFor(typeId, null), id + ' dış çap HWireSpec ile uyumsuz:');
  });
});
t('M27500 ekranlı dış çapı HWireSpec üzerinden hesaplanır', () => {
  const od22 = HCables.odFor('m27500-2tg-sh', '22');
  const od20 = HCables.odFor('m27500-2tg-sh', '20');
  ok(od22 > 0, 'dış çap hesaplanmadı');
  ok(od20 > od22, 'kalın kablo daha ince çıktı: ' + od20 + ' / ' + od22);
  eq(HCables.odFor('m27500-2tg', '22'), null, 'ekransız türevde dış çap bilinmiyor olmalı:');
});

console.log('\n=== Güç / endüstriyel kayıtlar ===');
t('şebeke gücü IEC renk düzeni (BN / BU / GNYE)', () => {
  const e = HCables.findById('mains-3core');
  ok(e, 'mains-3core kaydı yok');
  eq(e.conductorCount, 3);
  eq(colorOf(e, 1), 'BN', 'L kahverengi olmalı:');
  eq(colorOf(e, 2), 'BU', 'N mavi olmalı:');
  eq(colorOf(e, 3), 'GNYE', 'PE yeşil/sarı olmalı:');
  eq(e.shielded, false);
  const fns = fnsOf('mains-3core');
  ok(hasFn(fns, 'PE'), 'PE işlevi yok: ' + fns.join(','));
});
t('ekranlı motor kablosu 4 damar + ekran, L1/L2/L3/PE', () => {
  const e = HCables.findById('motor-4core-shielded');
  ok(e, 'motor kaydı yok');
  eq(e.conductorCount, 4);
  eq(e.shielded, true);
  eq(colorOf(e, 1), 'BN'); eq(colorOf(e, 2), 'BK');
  eq(colorOf(e, 3), 'GY'); eq(colorOf(e, 4), 'GNYE');
  const fns = fnsOf('motor-4core-shielded');
  ['L1', 'L2', 'L3', 'PE'].forEach((s) => ok(hasFn(fns, s), s + ' yok: ' + fns.join(',')));
});

console.log('\n=== Arama ve sorgu API\'si ===');
t('kategoriler tanımlı ve toplamları kataloğu kapsar', () => {
  const cats = HCables.categories();
  ok(cats.length >= 3, 'kategori sayısı az');
  const total = cats.reduce((a, c) => a + c.count, 0);
  eq(total, HCables.CATALOG.length, 'kategori toplamı katalog sayısını tutmuyor:');
  cats.forEach((c) => {
    ok(c.tr && c.tr.length > 2, c.id + ' Türkçe etiket yok');
    eq(HCables.byCategory(c.id).length, c.count, c.id + ' byCategory sayısı:');
  });
});
t('findById bilinen kaydı bulur, bilinmeyende null döner', () => {
  ok(HCables.findById('usb2'), 'usb2 bulunamadı');
  eq(HCables.findById('yok-boyle-bir-kablo'), null);
  eq(HCables.findById(''), null);
  eq(HCables.findById(null), null);
});
t('search anlamlı sonuç verir, bilinmeyende boş döner', () => {
  ok(HCables.search('usb').length >= 2, 'USB araması az sonuç verdi');
  ok(HCables.search('cat6').length >= 2, 'Cat6 araması az sonuç verdi');
  ok(HCables.search('M27500').length >= 6, 'M27500 araması kayıt kaybetmiş');
  ok(HCables.search('profibus').length >= 1, 'PROFIBUS bulunamadı');
  ok(HCables.search('koaksiyel').length >= 3, 'koaksiyel araması az sonuç verdi');
  eq(HCables.search('zzz-boyle-bir-kablo-yok').length, 0, 'bilinmeyen arama sonuç verdi:');
  eq(HCables.search('').length, HCables.CATALOG.length, 'boş arama tüm kataloğu vermeli:');
});
t('byCategory bilinmeyen kategoride boş dizi döner', () => {
  eq(HCables.byCategory('yok-boyle-kategori').length, 0);
  eq(HCables.byCategory('').length, 0);
  eq(HCables.byCategory(null).length, 0);
});
t('conductorFunctions işlev listesi verir, bilinmeyende boş', () => {
  eq(HCables.conductorFunctions('usb2').length, 4);
  eq(HCables.conductorFunctions('cat5e-utp').length, 8);
  eq(HCables.conductorFunctions('yok-boyle-kayit').length, 0);
  eq(HCables.conductorFunctions(null).length, 0);
  HCables.CATALOG.forEach((e) => {
    eq(HCables.conductorFunctions(e.id).length, e.conductorCount, e.id + ' işlev sayısı:');
  });
});

console.log('\n=== Şemaya uygulama ===');
t('createCable katalogtan kablo üretir', () => {
  const s = newState();
  const c = HCables.createCable(s, 'cat6-ftp');
  ok(c, 'kablo üretilmedi');
  eq(s.cables.length, 1, 'kablo state\'e eklenmedi:');
  eq(s.cables[0].id, c.id, 'dönen nesne state\'teki kablo değil');
  eq(c.conductors.filter((x) => !x.isShield).length, 8, 'sinyal damarı sayısı:');
  eq(c.conductors.filter((x) => x.isShield).length, 1, 'ekran damarı sayısı:');
  eq(c.type, 'shielded-multicore');
  eq(c.shielded, true);
  eq(c.twisted, true);
  eq(c.impedanceOhm, '100');
  eq(c.catalogId, 'cat6-ftp');
  eq(HColors.codeLabel(c.conductors[0].color), 'WH/OG', 'T568B ilk damar:');
});
t('tüm katalog kayıtları hatasız kabloya dönüşür', () => {
  const bad = [];
  HCables.CATALOG.forEach((e) => {
    const s = newState();
    const c = HCables.createCable(s, e.id);
    if (!c) { bad.push(e.id + ' (üretilemedi)'); return; }
    const sig = c.conductors.filter((x) => !x.isShield);
    const sh = c.conductors.filter((x) => x.isShield);
    if (sig.length !== e.conductorCount) bad.push(e.id + ' (damar ' + sig.length + '/' + e.conductorCount + ')');
    if (sh.length !== (e.shielded ? 1 : 0)) bad.push(e.id + ' (ekran ' + sh.length + ')');
    if (!e.template && c.conductors.some((x) => !HColors.info(x.color.base) && !x.isShield)) bad.push(e.id + ' (renk)');
    if (new Set(c.conductors.map((x) => x.id)).size !== c.conductors.length) bad.push(e.id + ' (damar kimliği)');
  });
  eq(bad.length, 0, 'sorunlu kayıtlar: ' + bad.join(', '));
});
t('createCable bilinmeyen kimlikte null döner, state bozulmaz', () => {
  const s = newState();
  eq(HCables.createCable(s, 'yok-boyle-bir-kablo'), null);
  eq(HCables.createCable(s, null), null);
  eq(HCables.createCable(null, 'usb2'), null);
  eq(s.cables.length, 0, 'state kirlendi:');
});
t('createCable seçenekleri (refDes / awg) uygulanır', () => {
  const s = newState();
  const c = HCables.createCable(s, 'm27500-4tg-sh', { refDes: 'W7', awg: '20' });
  eq(c.refDes, 'W7');
  c.conductors.filter((x) => !x.isShield).forEach((x) => eq(x.awg, '20', 'damar kesiti ezilmedi:'));
  ok(c.odMm > 0, 'dış çap hesaplanmadı');
  const c22 = HCables.createCable(s, 'm27500-4tg-sh', { awg: '22' });
  ok(c.odMm > c22.odMm, '20 AWG kablo 22 AWG\'den ince çıktı');
});
t('createCable damar kesiti kayıttan gelir (USB 2.0 karışık kesit)', () => {
  const s = newState();
  const c = HCables.createCable(s, 'usb2');
  eq(c.conductors[0].awg, '24', 'VBUS kesiti:');
  eq(c.conductors[1].awg, '28', 'D− kesiti:');
  eq(c.conductors[3].awg, '24', 'GND kesiti:');
});
t('applyToCable mevcut kabloyu doldurur, kimliğini bozmaz', () => {
  const s = newState();
  const c = HSchema.addCable(s, { refDes: 'W9', type: 'single' });
  const id = c.id;
  HCables.applyToCable(c, HCables.findById('profibus-dp-a'));
  eq(c.id, id, 'kablo kimliği değişti:');
  eq(c.refDes, 'W9', 'refDes değişti:');
  eq(c.type, 'stp');
  eq(c.shielded, true);
  eq(c.twisted, true);
  eq(c.conductors.length, 3, '2 damar + ekran olmalı:');
  eq(HColors.codeLabel(c.conductors[0].color), 'GN');
  eq(HColors.codeLabel(c.conductors[1].color), 'RD');
  eq(HColors.codeLabel(c.jacketColor), 'VT', 'mor kılıf:');
  eq(c.impedanceOhm, '150');
  eq(c.odMm, 8.0);
  eq(c.conductors[2].isShield, true, 'ekran damarı yok');
  eq(s.cables.length, 1, 'kablo sayısı değişti:');
});
t('applyToCable damar kimliklerini korur (bağlantı kopmaz)', () => {
  const s = newState();
  const c = HCables.createCable(s, 'cat5e-utp');
  const ids = c.conductors.map((x) => x.id);
  HCables.applyToCable(c, HCables.findById('cat6-ftp'));
  const after = c.conductors.filter((x) => !x.isShield).map((x) => x.id);
  eq(after.join(','), ids.filter((_, i) => i < 8).join(','), 'damar kimlikleri değişti:');
});
t('applyToCable bilinmeyen kayıtta çökmez ve kabloyu değiştirmez', () => {
  const s = newState();
  const c = HSchema.addCable(s, { refDes: 'W1', type: 'single' });
  const before = JSON.stringify(c);
  eq(HCables.applyToCable(c, null), c);
  eq(HCables.applyToCable(c, 'yok-boyle-bir-kablo'), c);
  eq(JSON.stringify(c), before, 'kablo değişti');
  eq(HCables.applyToCable(null, HCables.findById('usb2')), null);
});

console.log('\n=== Damar - kablo bağlantısı ===');
t('katalog damarına bağlanan kablo damarın rengini ve kesitini alır', () => {
  const s = newState();
  const cab = HCables.createCable(s, 'cat5e-utp');
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 8 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 8 });
  const cond = cab.conductors.find((c) => c.num === '2');          /* T568B: turuncu */
  const w = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[1].id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[1].id },
    cableId: cab.id, conductorId: cond.id, awg: '30', color: 'BK'
  });
  eq(HColors.codeLabel(HSchema.wireColor(s, w)), 'OG', 'damar rengi gelmedi:');
  eq(HSchema.wireAwg(s, w), '24', 'damar kesiti gelmedi:');
});
t('ekran damarına bağlanan kablo ekran rengini verir', () => {
  const s = newState();
  const cab = HCables.createCable(s, 'usb2');
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 4 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 4 });
  const sh = cab.conductors.find((c) => c.isShield);
  ok(sh, 'ekran damarı yok');
  const w = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.shellPin(j1).id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.shellPin(j2).id },
    cableId: cab.id, conductorId: sh.id
  });
  eq(HColors.codeLabel(HSchema.wireColor(s, w)), 'SR', 'ekran rengi:');
});
t('katalogtan üretilen kablo taşıma (migrate) sonrası korunur', () => {
  const s = newState();
  const cab = HCables.createCable(s, 'cat6-ftp');
  const round = JSON.parse(JSON.stringify(s));
  const back = sandbox.HMigrate ? sandbox.HMigrate.migrate(round) : round;
  const c2 = back.cables[0];
  eq(c2.conductors.length, 9, 'damar sayısı taşımada değişti:');
  eq(c2.catalogId, 'cat6-ftp', 'katalog kimliği kayboldu:');
  eq(c2.conductors[0].fn, cab.conductors[0].fn, 'damar işlevi kayboldu:');
  eq(HColors.codeLabel(c2.conductors[0].color), 'WH/OG');
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);

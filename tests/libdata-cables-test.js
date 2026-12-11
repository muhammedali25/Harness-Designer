/* Kablo / tel şartnamesi VERİ BÜTÜNLÜĞÜ testleri
 *   data/wirespec.js — HWireSpec: tel tipleri, dış çap, birim ağırlık
 *   data/cables.js   — HCables:   hazır çok damarlı kablo kataloğu
 *   core/mass.js     — HMass:     verinin ÜÇ DURUMLU okunması
 *
 * ==================== BU PAKET NEYİ KORUR ====================
 * Bu iki dosya bir çizim aracının süsü değil, DRC akım denetiminin, kütle
 * bütçesinin, demet çapının ve kesim uzunluğunun GİRDİSİDİR. Buradaki bir veri
 * hatası ekranda hata gibi görünmez — sessizce yanlış bir sayı üretir ve o sayı
 * imalata gider. Bu yüzden paket "çalışıyor mu" değil, "YANLIŞ BİR ŞEY
 * SÖYLÜYOR MU" diye sorar:
 *
 *   1. Kimlikler benzersiz mi (aynı kimlik iki kayıt -> biri sessizce yenir).
 *   2. conductorCount ile conductors dizisi TUTUYOR MU (ayrışırsa BOM'daki
 *      damar adedi yanlış çıkar, kimse fark etmez).
 *   3. Her damar rengi HColors'ta ÇÖZÜLÜYOR MU (çözülmeyen renk tezgâhta
 *      "hangi tel bu?" demektir).
 *   4. massGm ya sayı ya null — 0 ASLA. 0 "kütlesi yok" İDDİASIDIR; core/mass.js
 *      onu bilinen değer sayar ve proje toplamını sessizce eksiltir. Bilinmeyen
 *      kütlenin karşılığı null'dır, 0 değil.
 *   5. Yeni tipler API'yi çökertmiyor mu (odFor / massInfo / spec).
 *   6. core/mass.js'in ÜÇ DURUMLU ayrımı hâlâ doğru mu — paketin ASIL testi,
 *      aşağıda ayrıca anlatıldı.
 *   7. Mevcut kayıtlar kaybolmamış / değişmemiş mi (regresyon yakalayıcı).
 *
 * NOT: bu paket bilerek tests/run-all.js'e EKLENMEMİŞTİR; veri dosyaları çok
 * elden geçtiği için ayrı ayrı çalıştırılır.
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
  'data/wirespec.js', 'core/migrate.js', 'core/derive.js', 'data/cables.js',
  'core/mass.js'].forEach(load);

const { HSchema, HColors, HCables, HWireSpec, HMass } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

const TYPES = HWireSpec.cableTypes();
const AWGS = HWireSpec.awgList();

/* Sayısal alan sözleşmesi: DEĞER ya da BİLİNMİYOR. Aradaki hiçbir şey değil.
 * 0 ve negatif değer fiziksel olarak anlamsızdır; 0 ayrıca "bilinmiyor"
 * yerine geçirilirse yanlış bir İDDİA olur (bkz. dosya başı, 4. madde). */
function valueOrNull(v, label) {
  if (v === null || v === undefined) return;
  ok(typeof v === 'number', label + ' sayı da null da değil: ' + JSON.stringify(v));
  ok(isFinite(v), label + ' sonlu değil: ' + v);
  ok(v > 0, label + ' sıfır veya negatif (bilinmiyorsa null olmalı): ' + v);
}

console.log('\n=== 1. Kimlikler benzersiz ===');
t('katalog kablo kimlikleri benzersiz', () => {
  const ids = HCables.CATALOG.map((e) => e.id);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  eq(dup.length, 0, 'yinelenen katalog kimliği: ' + dup.join(', '));
});
t('tel tipi kimlikleri benzersiz (BÜYÜK/küçük harf duyarsız)', () => {
  /* BY_TYPE sözlüğü kimlikleri BÜYÜK HARFE çevirerek saklar; 'rg-58' ile
   * 'RG-58' aynı kutuya düşer ve ikincisi birincisini sessizce yer. */
  const ids = TYPES.map((x) => x.id.toUpperCase());
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  eq(dup.length, 0, 'yinelenen tel tipi kimliği: ' + dup.join(', '));
});
t('her tel tipi kendi kimliğinden geri bulunabiliyor', () => {
  TYPES.forEach((x) => {
    const back = HWireSpec.findType(x.id);
    ok(back, x.id + ' findType ile bulunamadı');
    eq(back.id, x.id, x.id + ' başka bir kayda çözüldü:');
  });
});
t('katalogtaki wirespecTypeId referansları gerçekten var', () => {
  HCables.CATALOG.forEach((e) => {
    if (!e.wirespecTypeId) return;
    ok(HWireSpec.findType(e.wirespecTypeId),
      e.id + ' tanımsız tel tipine işaret ediyor: ' + e.wirespecTypeId);
  });
});

console.log('\n=== 2. Damar dizisi ile damar SAYISI tutuyor ===');
t('conductors dizisi var ve conductorCount ile aynı', () => {
  HCables.CATALOG.forEach((e) => {
    ok(Array.isArray(e.conductors), e.id + ' conductors dizi değil');
    ok(typeof e.conductorCount === 'number' && e.conductorCount >= 1,
      e.id + ' conductorCount geçersiz: ' + e.conductorCount);
    /* Ayrışırsa BOM'daki damar adedi yanlış çıkar ve bu ekranda görünmez. */
    eq(e.conductors.length, e.conductorCount, e.id + ' damar dizisi/sayısı ayrışmış:');
  });
});
t('damar numaraları benzersiz ve işlevi dolu', () => {
  HCables.CATALOG.forEach((e) => {
    const nums = e.conductors.map((c) => c.num);
    eq(new Set(nums).size, nums.length, e.id + ' yinelenen damar numarası');
    e.conductors.forEach((c) => {
      ok(c.fn && String(c.fn).trim().length > 0, e.id + ' damar ' + c.num + ' işlevi boş');
    });
  });
});
t('createCable üretilen kablonun damar sayısı kayıtla aynı', () => {
  /* Kayıt tutarlı olsa bile ÜRETİM yolu bozulabilir; iki taraf ayrı ayrı
     doğrulanır ki BOM ile katalog aynı sayıyı söylesin. */
  HCables.CATALOG.forEach((e) => {
    const s = HSchema.createEmpty();
    const c = HCables.createCable(s, e.id);
    ok(c, e.id + ' kabloya dönüşmedi');
    const sig = c.conductors.filter((x) => !x.isShield);
    eq(sig.length, e.conductorCount, e.id + ' üretilen sinyal damarı sayısı:');
    eq(c.conductors.filter((x) => x.isShield).length, e.shielded ? 1 : 0,
      e.id + ' ekran damarı sayısı:');
  });
});

console.log('\n=== 3. Her damar rengi HColors ile çözülüyor ===');
t('damar renkleri (gövde ve şerit) tanımlı kodlar', () => {
  HCables.CATALOG.forEach((e) => {
    e.conductors.forEach((c) => {
      ok(e.template || c.color && c.color.base, e.id + ' damar ' + c.num + ' rengi boş');
      ok(e.template && !c.color.base || HColors.info(c.color.base),
        e.id + ' damar ' + c.num + ' çözülemeyen renk: ' + c.color.base);
      if (c.color.stripe) {
        ok(HColors.info(c.color.stripe),
          e.id + ' damar ' + c.num + ' çözülemeyen şerit: ' + c.color.stripe);
      }
    });
  });
});
t('renkler ekranda etiketlenebiliyor (boş etiket kalmıyor)', () => {
  HCables.CATALOG.forEach((e) => {
    e.conductors.forEach((c) => {
      ok(e.template || HColors.codeLabel(c.color).length > 0, e.id + ' damar ' + c.num + ' kod etiketi boş');
      ok(e.template || HColors.trLabel(c.color).length > 0, e.id + ' damar ' + c.num + ' Türkçe etiketi boş');
    });
  });
});
t('kılıf rengi tanımlı bir kod', () => {
  HCables.CATALOG.forEach((e) => {
    ok(HColors.info(e.jacketColor), e.id + ' çözülemeyen kılıf rengi: ' + e.jacketColor);
  });
});
t('damarlar renk veya flat kabloda sıra numarasıyla ayırt edilebilir', () => {
  /* Tezgâhta damar yalnızca renginden ayırt edilir. İki damar aynı renkteyse
     kontak yanlış tele kıvrılır ve çizim bunu göstermez — bu yüzden renk
     listesi eklemek kadar renklerin AYRIK olması da veri şartıdır. */
  HCables.CATALOG.forEach((e) => {
    const labels = e.conductors.map((c) => e.template || e.category === 'flat' ? c.num : HColors.codeLabel(c.color));
    const dup = labels.filter((x, i) => labels.indexOf(x) !== i);
    eq(dup.length, 0, e.id + ' yinelenen damar rengi: ' + dup.join(', '));
  });
});
t('damar kesitleri AWG tablosunda var', () => {
  HCables.CATALOG.forEach((e) => {
    e.conductors.forEach((c) => {
      ok(e.template && c.awg === null || HWireSpec.byAwg(c.awg), e.id + ' damar ' + c.num + ' AWG tabloda yok: ' + c.awg);
    });
  });
});

console.log('\n=== 4. massGm ya sayı ya null — 0 DEĞİL ===');
t('tel tiplerinde massGm 0 değil', () => {
  TYPES.forEach((x) => {
    if (!('massGm' in x)) return;
    /* 0 burada "ağırlığı yok" demektir ve core/mass.js bunu BİLİNEN değer
       sayar; bilinmeyen kütle 0 ile kapatılırsa proje toplamı sessizce eksilir. */
    ok(x.massGm !== 0, x.id + ' massGm = 0 (bilinmiyorsa null olmalı)');
    valueOrNull(x.massGm, x.id + ' massGm');
  });
});
t('fixedOdMm ya pozitif sayı ya null', () => {
  TYPES.forEach((x) => {
    if (!('fixedOdMm' in x)) return;
    valueOrNull(x.fixedOdMm, x.id + ' fixedOdMm');
  });
});
t('tel tiplerinin sıcaklık / gerilim / empedans alanları uydurulmamış', () => {
  TYPES.forEach((x) => {
    valueOrNull(x.tempC, x.id + ' tempC');
    valueOrNull(x.voltV, x.id + ' voltV');
    valueOrNull(x.impedanceOhm, x.id + ' impedanceOhm');
  });
});
t('katalog sayısal alanları ya geçerli ya null', () => {
  HCables.CATALOG.forEach((e) => {
    valueOrNull(e.odMm, e.id + ' odMm');
    valueOrNull(e.impedanceOhm, e.id + ' impedanceOhm');
    valueOrNull(e.temperatureC, e.id + ' temperatureC');
    valueOrNull(e.voltageV, e.id + ' voltageV');
  });
});
t('hesaplanan birim ağırlık asla 0 dönmüyor', () => {
  TYPES.forEach((x) => {
    AWGS.forEach((a) => {
      const g = HWireSpec.massPerMeter(x.id, a);
      if (g === null) return;
      ok(g > 0, x.id + ' / AWG' + a + ' birim ağırlık 0 veya negatif: ' + g);
    });
  });
});
t('hesaplanan dış çap asla 0 dönmüyor', () => {
  TYPES.forEach((x) => {
    AWGS.forEach((a) => {
      const d = HWireSpec.odFor(x.id, a);
      if (d === null) return;
      ok(d > 0, x.id + ' / AWG' + a + ' dış çap 0 veya negatif: ' + d);
    });
  });
});

console.log('\n=== 5. Yeni tipler API\'yi çökertmiyor ===');
t('odFor / massInfo / massPerMeter her tip × her AWG için çökmüyor', () => {
  const bad = [];
  TYPES.forEach((x) => {
    AWGS.concat([null, '', '999', 'abc']).forEach((a) => {
      try {
        HWireSpec.odFor(x.id, a);
        HWireSpec.odInfo(x.id, a);
        HWireSpec.massInfo(x.id, a);
        HWireSpec.massPerMeter(x.id, a);
        HWireSpec.spec(x.id, a);
        HWireSpec.supportsAwg(x, a);
      } catch (err) { bad.push(x.id + '/' + a + ': ' + err.message); }
    });
  });
  eq(bad.length, 0, 'çöken sorgular: ' + bad.slice(0, 5).join(' | '));
});
t('massInfo sözleşmesi: ya null ya gPerM alanı olan nesne', () => {
  TYPES.forEach((x) => {
    AWGS.forEach((a) => {
      const i = HWireSpec.massInfo(x.id, a);
      if (i === null) return;
      ok(typeof i === 'object', x.id + '/' + a + ' massInfo nesne değil');
      ok('gPerM' in i, x.id + '/' + a + ' massInfo gPerM alanı yok');
      ok(i.gPerM === null || (typeof i.gPerM === 'number' && i.gPerM > 0),
        x.id + '/' + a + ' gPerM ne sayı ne null: ' + JSON.stringify(i.gPerM));
      ok(typeof i.source === 'string' && i.source.length > 0,
        x.id + '/' + a + ' massInfo kaynağı yazılmamış');
    });
  });
});
t('bilinmeyen tip / bozuk girdi null döndürüyor, istisna fırlatmıyor', () => {
  eq(HWireSpec.odFor('yok-boyle-bir-tip', '22'), null);
  eq(HWireSpec.massInfo('yok-boyle-bir-tip', '22'), null);
  eq(HWireSpec.massPerMeter(null, null), null);
  eq(HWireSpec.spec('', ''), null);
  eq(HWireSpec.findType(undefined), null);
});
t('parsePartNumber yeni ailelerde doğru tipe çözülüyor', () => {
  const p1 = HWireSpec.parsePartNumber('M16878/4-22');
  ok(p1, 'M16878 parça numarası çözülmedi');
  eq(p1.typeId, 'M16878/4', 'M16878 tip kimliği:');
  eq(p1.awg, '22', 'M16878 kesiti:');
  eq(HWireSpec.parsePartNumber('RG-401').typeId, 'RG-401');
  eq(HWireSpec.parsePartNumber('RG58').typeId, 'RG-58', 'tiresiz RG yazımı:');
  eq(HWireSpec.parsePartNumber('zzz-yok'), null, 'bilinmeyen parça numarası:');
  /* 5–7 damarlı türevler eklendi; parça numarası bunlara da çözülmeli. */
  eq(HWireSpec.parsePartNumber('M27500-22TG6T14').typeId, 'M27500-6TG', '6 damarlı türev:');
});
t('katalog koaksiyel çapları HWireSpec ile BİREBİR aynı', () => {
  /* Aynı kablo iki tabloda duruyor. Ayrışırlarsa hangisinin doğru olduğunu
     kimse bilemez ve demet çapı, hangi yolun sorulduğuna göre değişir. */
  HCables.CATALOG.forEach((e) => {
    if (!e.wirespecTypeId || e.odMm == null) return;
    const w = HWireSpec.odFor(e.wirespecTypeId, e.awg);
    if (w == null) return;                       /* tel tarafı bilmiyorsa kıyas yok */
    eq(e.odMm, w, e.id + ' katalog çapı tel şartnamesinden ayrışmış:');
  });
});
t('7 damardan büyük türevlerde dış çap UYDURULMUYOR', () => {
  /* Kesin daire paketleme oranı 1–7 içindir. 8+ damarda çap üretmek, demet
     çapını ve ondan seçilen kılıf ölçüsünü sessizce yanlışlardı; doğru cevap
     null'dır (bilinmiyor), bir tahmin değil. */
  const big = HCables.CATALOG.filter((e) => e.conductorCount >= 8 && e.wirespecTypeId);
  ok(big.length > 0, '8+ damarlı, tel tipine bağlı kayıt yok — test boşa dönüyor');
  big.forEach((e) => {
    eq(HCables.odFor(e.id, '22'), null, e.id + ' 8+ damarda çap uydurulmuş:');
    eq(HWireSpec.odFor(e.wirespecTypeId, '22'), null,
      e.wirespecTypeId + ' 8+ damarda çap uydurulmuş:');
  });
});
t('7 damara kadar dış çap hesaplanıyor ve damar arttıkça büyüyor', () => {
  /* Yukarıdaki testin ters ucu: "hepsine null döndür" diye kolaya kaçılmadığını
     ve kesin oranın hâlâ kullanıldığını tutar. */
  const prev = [2, 3, 4, 6].map((n) => HCables.odFor('m27500-' + n + 'tg-sh', '22'));
  prev.forEach((v, i) => ok(v > 0, (i + 2) + ' damarlı türevde çap hesaplanmadı: ' + v));
  for (let i = 1; i < prev.length; i++) {
    ok(prev[i] > prev[i - 1], 'damar sayısı arttıkça çap büyümüyor: ' + prev.join(' < '));
  }
});
t('HCables.odFor hiçbir kayıtta çökmüyor', () => {
  const bad = [];
  HCables.CATALOG.forEach((e) => {
    AWGS.concat([null, 'abc']).forEach((a) => {
      try {
        const v = HCables.odFor(e.id, a);
        if (v !== null) ok(v > 0, e.id + ' dış çap 0/negatif: ' + v);
      } catch (err) { bad.push(e.id + ': ' + err.message); }
    });
  });
  eq(bad.length, 0, 'çöken kayıtlar: ' + bad.join(', '));
});

console.log('\n=== 6. core/mass.js ÜÇ DURUMLU ayrımı korunuyor ===');
/* ASIL TEST BURASI.
 *
 * core/mass.js kütleyi üç ayrı cevapla okur ve ikisi dışarıdan bakınca
 * BİRBİRİNE BENZER ama zıt sonuç doğurur:
 *   'değer'      -> katalog gram verdi.
 *   'bilinmiyor' -> katalog tipi TANIYOR ama ağırlığını bilmediğini SÖYLÜYOR.
 *                   Varsayıma DÜŞÜLMEZ; kalem bilinmeyen sayılır.
 *   'yok'        -> katalog hiçbir şey döndüremedi. Varsayılan tipe düşülür ve
 *                   kalem `assumed` işaretlenir.
 *
 * VERİNİN ŞEKLİ BU AYRIMI BOZABİLİR: ağırlığı bilinmeyen bir tip massInfo'dan
 * nesne yerine null döndürürse durum sessizce 'bilinmiyor'dan 'yok'a kayar ve
 * o koaksiyelin / veri yolu kablosunun gramı M22759/16 montaj telinin gramıyla
 * raporlanır — üstelik "varsayıldı" etiketiyle, yani makul görünerek. Aşağıdaki
 * testler ayrımın iki ucunu da tutar. */
function wireWith(partNumber, awg) {
  const s = HSchema.createEmpty();
  const j1 = HSchema.addConnector(s, { refDes: 'J1', pinCount: 2 });
  const j2 = HSchema.addConnector(s, { refDes: 'J2', pinCount: 2 });
  const w = HSchema.addWire(s, {
    endA: { kind: 'connector', refId: j1.id, pinId: HSchema.signalPins(j1)[0].id },
    endB: { kind: 'connector', refId: j2.id, pinId: HSchema.signalPins(j2)[0].id },
    awg: awg || '22', partNumber: partNumber, lengthMm: 1000
  });
  return { state: s, wire: w };
}

/* Kütlesini BİLMEDİĞİNİ söyleyen tipler: massInfo nesne döndürür, gPerM null. */
const UNKNOWN_MASS_TYPES = TYPES.filter((x) => {
  const i = HWireSpec.massInfo(x.id, '22');
  return i !== null && i.gPerM === null;
}).map((x) => x.id);

t('kütlesi bilinmeyen tipler gerçekten var (test boşa dönmüyor)', () => {
  ok(UNKNOWN_MASS_TYPES.length >= 5,
    'kütlesi bilinmeyen tip sayısı beklenenden az: ' + UNKNOWN_MASS_TYPES.length);
  ['RG-316', 'RG-142', 'MIL-1553-TWINAX', 'M27500-8TG'].forEach((id) => {
    ok(UNKNOWN_MASS_TYPES.indexOf(id) >= 0, id + ' bilinmeyen kütle listesinde değil');
  });
  /* 7 damara kadar geometri KESİNDİR; oradan gram gelmeye devam etmeli.
     Aksi hâlde "hepsini bilinmeyen say" diye kolaya kaçılmış olurdu. */
  ['M27500-2TG', 'M27500-6TG', 'M22759/16'].forEach((id) => {
    eq(UNKNOWN_MASS_TYPES.indexOf(id), -1, id + ' hesaplanabilir kütlesi kaybolmuş');
  });
});
t('8+ damarlı çok damarlı kablo TEK DAMARLI telin gramıyla raporlanmıyor', () => {
  /* Sessiz hatanın tam adresi: tip tanınmazsa core/mass.js varsayılan tipe
     (M22759/16) düşer ve 8 damarlı, ekranlı, kılıflı bir kablonun gramını tek
     damarlı bir montaj telinin gramı diye — "varsayıldı" etiketiyle — yazar.
     Tip tabloda olduğu ve massFromTable ile işaretli olduğu için cevap
     'bilinmiyor'dur ve kalem bilinmeyen olarak sayılır. */
  const { state, wire } = wireWith('M27500-22TG8T14', '22');
  const m = HMass.wireCatalogMassPerM(state, wire);
  eq(m.gPerM, null, '8 damarlı kabloya gram uydurulmuş:');
  eq(m.assumed, false, '8 damarlı kablo varsayılan tek damarlı tele düşürülmüş:');
  const single = HWireSpec.massPerMeter(HMass.DEFAULT_TYPE, '22');
  ok(single > 0 && m.gPerM !== single, 'değer varsayılan tipin gramına eşit');
});
t('kütlesi null olan tipte massLookup "bilinmiyor" diyor, "yok" DEMİYOR', () => {
  UNKNOWN_MASS_TYPES.forEach((id) => {
    const { state, wire } = wireWith(id, '22');
    const m = HMass.wireCatalogMassPerM(state, wire);
    eq(m.gPerM, null, id + ' bilinmeyen kütle sayıya döndü:');
    eq(m.known, false, id + ' bilinmeyen kütle "bilinen" sayıldı:');
    /* KRİTİK: 'bilinmiyor' varsayıma DÜŞMEZ. assumed true olursa başka bir
       tipin gramı bu tipin gramı diye raporlanıyor demektir. */
    eq(m.assumed, false, id + ' bilinmeyen kütle VARSAYILAN tipe düşürüldü:');
    ok(String(m.source).indexOf(id) >= 0, id + ' kaynak alanı tipi söylemiyor: ' + m.source);
  });
});
t('kütlesi bilinen tipte değer geliyor ve varsayım işaretlenmiyor', () => {
  const { state, wire } = wireWith('M22759/16-22', '22');
  const m = HMass.wireCatalogMassPerM(state, wire);
  ok(m.gPerM > 0, 'bilinen kütle gelmedi: ' + m.gPerM);
  eq(m.known, true);
  eq(m.assumed, false, 'kendi tipinden gelen değer varsayım sayıldı:');
});
t('tipi HİÇ çözülemeyen kabloda varsayıma düşülüyor ve işaretleniyor', () => {
  /* 'yok' ucu: burada varsayım DOĞRU davranıştır. İki ucun da tutulması,
     ayrımın "hepsini bilinmeyen say" diye düzleştirilmesini engeller. */
  const { state, wire } = wireWith('BİLİNMEYEN-PARÇA-NO', '22');
  const m = HMass.wireCatalogMassPerM(state, wire);
  ok(m.gPerM > 0, 'varsayılan tipten değer gelmedi');
  eq(m.known, true);
  eq(m.assumed, true, 'varsayım işaretlenmemiş:');
  eq(m.source, HMass.DEFAULT_TYPE + ' (varsayılan)', 'varsayımın kaynağı yazılmamış:');
});
t('wireMassBreakdown aynı kararı veriyor (iki yol ayrışmıyor)', () => {
  UNKNOWN_MASS_TYPES.concat(['M22759/16-22', 'BİLİNMEYEN-PARÇA-NO']).forEach((pn) => {
    const { state, wire } = wireWith(pn, '22');
    const a = HMass.wireCatalogMassPerM(state, wire);
    const b = HMass.wireMassBreakdown(state, wire);
    eq(b.assumed, a.assumed, pn + ' iki yol varsayım kararında ayrıştı:');
    eq(b.totalGPerM === null, a.gPerM === null, pn + ' iki yol değer varlığında ayrıştı:');
  });
});
t('bilinmeyen kütle elle girilen g/m ile KAPATILABİLİYOR', () => {
  /* Katalog "bilmiyorum" demeye devam eder; değişen tek şey kullanıcının
     kendi ölçümünü yazabilmesidir. */
  const { state, wire } = wireWith('RG-316', '22');
  eq(HMass.wireMassPerM(state, wire).known, false, 'başlangıçta bilinmiyor olmalı');
  wire.massGPerM = 27.5;
  const m = HMass.wireMassPerM(state, wire);
  eq(m.gPerM, 27.5, 'elle girilen değer okunmadı:');
  eq(m.known, true);
  eq(m.assumed, false, 'kullanıcının ölçümü "varsayım" sayıldı:');
});
t('kütlesi bilinmeyen tipin ÇAPI hâlâ hesaplanıyor (ayrım yalnız kütlede)', () => {
  /* Koaksiyelde çap GERÇEK veridir; kütle kuralını çapa da uygulayan biri
     çalışan çap hesabını bozar. */
  const { state, wire } = wireWith('RG-316', '22');
  const od = HMass.wireOd(state, wire);
  eq(od.known, true, 'koaksiyel çapı bilinmiyor sayıldı');
  eq(od.assumed, false, 'koaksiyel çapı varsayıldı');
  eq(od.od, 2.49, 'koaksiyel çapı:');
});
t('projede bilinmeyen kütleler sessizce sıfırlanmıyor', () => {
  const { state, wire } = wireWith('RG-316', '22');
  const m = HMass.projectMass(state);
  ok(Array.isArray(m.unknown), 'unknown listesi yok');
  ok(m.unknown.length > 0, 'bilinmeyen kütle kalemi raporlanmadı');
  ok(HMass.wireMass(state, wire).grams === 0 && !HMass.wireMass(state, wire).known,
    'bilinmeyen kütle bilinen 0 gibi davrandı');
});

console.log('\n=== 7. Regresyon: mevcut kayıtlar duruyor ve DEĞİŞMEDİ ===');
/* Aşağıdaki iki tablo, yeni aileler eklenmeden ÖNCEKİ kayıtların dondurulmuş
 * hâlidir. Amaç "yeni veri eklerken eskisini kazara ezmeyi" yakalamaktır: bir
 * dış çapın ya da damar renginin sessizce değişmesi, o veriyi okuyan
 * projelerdeki kütle ve kesim sayılarını da sessizce değiştirir. */
const CATALOG_BASELINE = [
  /* id, damar, ekran, ekranTipi, empedans, odMm, awg, °C, V, kılıf, şema, damar renkleri */
  ['cat5e-utp', 8, false, null, 100, 5, '24', null, null, 'GY', 'multicore', 'WH/OG-OG-WH/GN-BU-WH/BU-GN-WH/BN-BN'],
  ['cat6-utp', 8, false, null, 100, 6.2, '24', null, null, 'GY', 'multicore', 'WH/OG-OG-WH/GN-BU-WH/BU-GN-WH/BN-BN'],
  ['cat6-ftp', 8, true, 'foil', 100, 7, '24', null, null, 'GY', 'shielded-multicore', 'WH/OG-OG-WH/GN-BU-WH/BU-GN-WH/BN-BN'],
  ['usb2', 4, true, 'both', 90, 4.5, '28', null, null, 'BK', 'shielded-multicore', 'RD-WH-GN-BK'],
  ['usb3', 9, true, 'both', 90, null, '28', null, null, 'BK', 'shielded-multicore', 'RD-WH-GN-BK-BU-YE-SR-VT-OG'],
  ['rs485-stp', 2, true, 'foil', 120, null, '24', null, null, 'GY', 'stp', 'WH-BK'],
  ['profibus-dp-a', 2, true, 'both', 150, 8, '22', null, null, 'VT', 'stp', 'GN-RD'],
  ['can-j1939', 2, true, 'foil', 120, null, '18', null, null, 'BK', 'stp', 'YE-GN'],
  ['dmx512', 4, true, 'foil', 120, null, '24', null, null, 'BK', 'shielded-multicore', 'WH-BK-RD-GN'],
  ['rs422-2pair', 4, true, 'foil', 120, null, '24', null, null, 'GY', 'shielded-multicore', 'WH-BK-RD-GN'],
  ['m27500-2tg-sh', 2, true, 'braid', null, null, '22', 150, 600, 'WH', 'stp', 'WH-BU'],
  ['m27500-2tg', 2, false, null, null, null, '22', 150, 600, 'CL', 'twisted-pair', 'WH-BU'],
  ['m27500-3tg-sh', 3, true, 'braid', null, null, '22', 150, 600, 'WH', 'shielded-triple', 'WH-BU-OG'],
  ['m27500-3tg', 3, false, null, null, null, '22', 150, 600, 'CL', 'twisted-triple', 'WH-BU-OG'],
  ['m27500-4tg-sh', 4, true, 'braid', null, null, '22', 150, 600, 'WH', 'shielded-multicore', 'WH-BU-OG-GN'],
  ['m27500-4tg', 4, false, null, null, null, '22', 150, 600, 'CL', 'multicore', 'WH-BU-OG-GN'],
  ['rg58', 1, true, 'braid', 50, 4.95, '20', null, null, 'BK', 'coax', 'SR'],
  ['rg316', 1, true, 'braid', 50, 2.49, '26', 200, null, 'BN', 'coax', 'SR'],
  ['rg179', 1, true, 'braid', 75, 2.54, '30', 200, null, 'WH', 'coax', 'SR'],
  ['mains-3core', 3, false, null, null, null, '16', 70, 500, 'BK', 'multicore', 'BN-BU-GNYE'],
  ['motor-4core-shielded', 4, true, 'braid', null, null, '14', 90, 1000, 'BK', 'shielded-multicore', 'BN-BK-GY-GNYE']
];

const WIRESPEC_BASELINE = [
  /* id, şartname, °C, V, fixedOdMm, odFor(22), massPerMeter(22) */
  ['M22759/16', 'MIL-DTL-22759/16', 150, 600, null, 1.14, 3.832],
  ['M22759/11', 'MIL-DTL-22759/11', 200, 600, null, 1.3, 4.725],
  ['M22759/32', 'MIL-DTL-22759/32', 150, 600, null, 1.2, 4.02],
  ['M81044/12', 'MIL-DTL-81044/12', 150, 600, null, 1.1, 3.713],
  ['RG-316', 'MIL-DTL-17/113', 200, null, 2.49, 2.49, null],
  ['RG-178', 'MIL-DTL-17/93', 200, null, 1.8, 1.8, null],
  ['RG-179', 'MIL-DTL-17/94', 200, null, 2.54, 2.54, null],
  ['RG-400', 'MIL-DTL-17/128', 200, null, 4.95, 4.95, null],
  ['RG-142', 'MIL-DTL-17/60', 200, null, 4.95, 4.95, null],
  ['M27500-1TG', 'MIL-DTL-27500', 150, 600, null, 2.04, 9.59],
  ['M27500-2TG', 'MIL-DTL-27500', 150, 600, null, 3.18, 17.81],
  ['M27500-3TG', 'MIL-DTL-27500', 150, 600, null, 3.36, 22.323],
  ['M27500-4TG', 'MIL-DTL-27500', 150, 600, null, 3.65, 27.291],
  ['M27500-1SB', 'MIL-DTL-27500', 200, 600, null, 2.2, 11.099],
  ['M27500-2SB', 'MIL-DTL-27500', 200, 600, null, 3.5, 20.827],
  ['M27500-3SB', 'MIL-DTL-27500', 200, 600, null, 3.7, 26.327],
  ['M27500-4SB', 'MIL-DTL-27500', 200, 600, null, 4.04, 32.347]
];

t('mevcut katalog kayıtlarının hiçbiri kaybolmamış', () => {
  const missing = CATALOG_BASELINE.map((r) => r[0]).filter((id) => !HCables.findById(id));
  eq(missing.length, 0, 'kaybolan kayıtlar: ' + missing.join(', '));
});
t('mevcut katalog kayıtlarının hiçbir alanı değişmemiş', () => {
  CATALOG_BASELINE.forEach((r) => {
    const [id, n, sh, st, z, od, awg, tc, v, jc, sc, cols] = r;
    const e = HCables.findById(id);
    ok(e, id + ' kaydı yok');
    eq(e.conductorCount, n, id + ' damar sayısı:');
    eq(e.shielded, sh, id + ' ekran:');
    eq(e.shieldType, st, id + ' ekran tipi:');
    eq(e.impedanceOhm, z, id + ' empedans:');
    eq(e.odMm, od, id + ' dış çap:');
    eq(e.awg, awg, id + ' kesit:');
    eq(e.temperatureC, tc, id + ' sıcaklık:');
    eq(e.voltageV, v, id + ' gerilim:');
    eq(e.jacketColor, jc, id + ' kılıf rengi:');
    eq(e.schemaType, sc, id + ' şema tipi:');
    eq(e.conductors.map((c) => HColors.codeLabel(c.color)).join('-'), cols, id + ' damar renkleri:');
  });
});
t('mevcut tel tiplerinin hiçbiri kaybolmamış', () => {
  const missing = WIRESPEC_BASELINE.map((r) => r[0]).filter((id) => !HWireSpec.findType(id));
  eq(missing.length, 0, 'kaybolan tel tipleri: ' + missing.join(', '));
});
t('mevcut tel tiplerinin çapı ve birim ağırlığı değişmemiş', () => {
  WIRESPEC_BASELINE.forEach((r) => {
    const [id, spec, tc, v, fod, od22, g22] = r;
    const x = HWireSpec.findType(id);
    ok(x, id + ' tipi yok');
    eq(x.spec, spec, id + ' şartname referansı:');
    eq(x.tempC == null ? null : x.tempC, tc, id + ' sıcaklık:');
    eq(x.voltV == null ? null : x.voltV, v, id + ' gerilim:');
    eq(x.fixedOdMm == null ? null : x.fixedOdMm, fod, id + ' sabit dış çap:');
    eq(HWireSpec.odFor(id, '22'), od22, id + ' 22 AWG dış çapı:');
    eq(HWireSpec.massPerMeter(id, '22'), g22, id + ' 22 AWG birim ağırlığı:');
  });
});
t('koaksiyellerin birim ağırlığı hâlâ BİLİNMİYOR (uydurulmamış)', () => {
  /* data/wirespec.js\'in yazılı duruşu: "BİRİM AĞIRLIK BİLİNMİYOR ->
     massGm: null bırakılmıştır (uydurulmadı)." Bu satır o duruşu bekçiler. */
  TYPES.filter((x) => x.family === 'COAX').forEach((x) => {
    eq(x.massGm, null, x.id + ' koaksiyele birim ağırlık uydurulmuş:');
    const i = HWireSpec.massInfo(x.id, '22');
    ok(i && i.gPerM === null && i.source === 'bilinmiyor',
      x.id + ' kütle cevabı "bilinmiyor" değil: ' + JSON.stringify(i));
  });
});
t('katalog ve tel tipi sayısı büyüdü, küçülmedi', () => {
  ok(HCables.CATALOG.length >= CATALOG_BASELINE.length,
    'katalog küçülmüş: ' + HCables.CATALOG.length);
  ok(TYPES.length >= WIRESPEC_BASELINE.length, 'tel tipi listesi küçülmüş: ' + TYPES.length);
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' başarılı, ' + fail + ' başarısız\n');
process.exit(fail ? 1 : 0);

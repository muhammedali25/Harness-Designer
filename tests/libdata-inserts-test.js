/* Insert (kavite düzeni) tablosu — data/inserts.js veri bütünlüğü testleri
 *
 * NEDEN BU PAKET VAR
 *   Bu tablo üretim belgesine basılan konektör yüz diyagramını ve
 *   `cavity-contact-size-mismatch` denetimini besler. Buradaki bir hata
 *   ekranda görünmez: yanlış kaviteye kıvrılmış bir kontak tezgâhta fark
 *   edilmez, kablo demeti sökülene kadar da edilmez.
 *
 *   Bu yüzden paket, mantığı değil VERİYİ bekçiler ve iki soruyu sorar:
 *
 *     1. Kayıt kendi içinde tutarlı mı? Boyut dağılımının toplamı kavite
 *        sayısını tutmuyorsa kayıt zaten yanlıştır — hangi rakamın doğru
 *        olduğunu bilemeyiz, ama ikisinin birden doğru OLAMAYACAĞINI biliriz.
 *
 *     2. Kaynaksız kayıt sızmış mı? Paketin ASIL amacı budur. `source` alanı
 *        boş bir kayıt, "birinin aklına yatan" bir düzendir; tablonun tamamının
 *        güvenilirliğini o tek satır düşürür.
 *
 *   Ayrıca "bilmemek" davranışı da sınanır: doğrulanmamış bir kayıttan boyut
 *   kararı ÇIKMAMALIDIR. Sessizce known:true dönmeye başlayan bir sorgu,
 *   denetime uydurma veriyle bulgu ürettirir.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');
const sandbox = {
  console, Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp, Boolean, Error,
  parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

/* Tablo bilinçli olarak yalnız çalışabilir (HSchema / HLibrary isteğe bağlıdır).
 * Tek başına yüklemek bu bağımsızlığı da bekçiler: modül başka bir dosyaya
 * sessizce bağlanırsa bu paket yüklemede çöker. */
load('data/inserts.js');
const { HInserts } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* Tablodaki HER kayıt üzerinde gezen yardımcı: (aile, kod, ham kayıt) */
function eachRecord(fn) {
  Object.keys(HInserts.ARRANGEMENTS).forEach((fam) => {
    const table = HInserts.ARRANGEMENTS[fam];
    Object.keys(table).forEach((code) => fn(fam, code, table[code]));
  });
}
function recordCount() {
  let n = 0;
  eachRecord(() => { n++; });
  return n;
}
const sumOf = (obj) => Object.keys(obj).reduce((a, k) => a + obj[k], 0);

/* ====================================================================
 * 1. Kayıt bütünlüğü — her aile, her kayıt
 * ==================================================================== */
console.log('\n=== Kayıt bütünlüğü (tüm aileler) ===');

t('kavite sayısı pozitif tam sayıdır', () => {
  eachRecord((fam, code, rec) => {
    const n = rec.contacts;
    ok(typeof n === 'number', fam + '/' + code + ': contacts sayı değil');
    ok(Number.isInteger(n), fam + '/' + code + ': contacts tam sayı değil (' + n + ')');
    ok(n > 0, fam + '/' + code + ': contacts pozitif değil (' + n + ')');
  });
});

t('boyut dağılımının TOPLAMI kavite sayısına eşittir', () => {
  /* Paketteki en değerli sınama. sizes toplamı contacts'ı tutmuyorsa kayıt
   * kendi kendisiyle çelişiyordur: ya sayılmamış kaviteler vardır ya da
   * olmayan kaviteler sayılmıştır. İkisi de yanlış kapasite denetimi demektir.
   * Ayrıca uniformSizeOf() tam bu eşitliğe bakarak "tek boyutlu" kararı verir;
   * eşitlik bozulursa tek boyutlu düzenler sessizce "bilinmiyor"a düşer. */
  eachRecord((fam, code, rec) => {
    if (!rec.sizes) return;
    const keys = Object.keys(rec.sizes);
    ok(keys.length > 0, fam + '/' + code + ': sizes boş nesne — null olmalıydı');
    keys.forEach((k) => {
      const v = rec.sizes[k];
      ok(Number.isInteger(v) && v > 0, fam + '/' + code + ': #' + k + ' adedi geçersiz (' + v + ')');
    });
    eq(sumOf(rec.sizes), rec.contacts, fam + '/' + code + ' boyut toplamı ≠ kavite sayısı;');
  });
});

t('kavite haritasının ANAHTAR SAYISI kavite sayısına eşittir', () => {
  /* Eksik haritalı bir düzende "haritada olmayan kavite" bilinmiyor sayılır;
   * bu güvenlidir ama harita eksik olduğunu SÖYLEMEZ. Harita yazıldıysa
   * eksiksiz olmalı, yoksa hiç olmamalı. */
  eachRecord((fam, code, rec) => {
    if (!rec.cavities) return;
    const keys = Object.keys(rec.cavities);
    eq(keys.length, rec.contacts, fam + '/' + code + ' kavite haritası eksik/fazla;');
    const uniq = new Set(keys.map((k) => String(k).trim().toUpperCase()));
    eq(uniq.size, keys.length, fam + '/' + code + ': aynı kavite etiketi iki kez');
  });
});

t('kavite haritasındaki boyutlar sizes dağılımıyla birebir tutuyor', () => {
  /* İki alan aynı gerçeği iki kez anlatıyor; ayrışırlarsa hangisinin doğru
   * olduğu bilinemez. Denetim `sizes` ile kapasite, `cavities` ile kavite
   * kararı verir — ayrışma "kapasite dolu değil ama kavite yok" gibi
   * açıklanamaz bulgular üretir. */
  eachRecord((fam, code, rec) => {
    if (!rec.cavities || !rec.sizes) return;
    const tally = {};
    Object.keys(rec.cavities).forEach((k) => {
      const s = rec.cavities[k];
      tally[s] = (tally[s] || 0) + 1;
    });
    Object.keys(rec.sizes).forEach((s) => {
      eq(tally[s] || 0, rec.sizes[s], fam + '/' + code + ' #' + s + ' harita/dağılım uyuşmuyor;');
    });
    eq(Object.keys(tally).length, Object.keys(rec.sizes).length,
      fam + '/' + code + ': haritada sizes\'ta olmayan boyut var');
  });
});

t('sıra dağılımının TOPLAMI kavite sayısına eşittir', () => {
  eachRecord((fam, code, rec) => {
    if (!rec.rows) return;
    ok(Array.isArray(rec.rows), fam + '/' + code + ': rows dizi değil');
    ok(rec.rows.length > 0, fam + '/' + code + ': rows boş dizi — null olmalıydı');
    rec.rows.forEach((n) => ok(Number.isInteger(n) && n > 0,
      fam + '/' + code + ': sıra adedi geçersiz (' + n + ')'));
    eq(rec.rows.reduce((a, b) => a + b, 0), rec.contacts,
      fam + '/' + code + ' sıra toplamı ≠ kavite sayısı;');
  });
});

/* ====================================================================
 * 2. Kaynak zorunluluğu — paketin ASIL amacı
 * ==================================================================== */
console.log('\n=== Kaynak zorunluluğu ===');

t('HER kayıtta dolu bir `source` vardır', () => {
  /* Kaynaksız kayıt = doğrulanamaz kayıt. Tablonun tamamının değeri, en zayıf
   * satırı kadardır; bu yüzden kural istisnasızdır. */
  eachRecord((fam, code, rec) => {
    ok(typeof rec.source === 'string', fam + '/' + code + ': source metin değil');
    ok(rec.source.trim().length > 10,
      fam + '/' + code + ': kaynak yok veya anlamsız kısa ("' + rec.source + '")');
  });
});

t('`verified` ve `note` alanları her kayıtta tanımlıdır', () => {
  eachRecord((fam, code, rec) => {
    eq(typeof rec.verified, 'boolean', fam + '/' + code + ': verified boolean değil;');
    eq(typeof rec.note, 'string', fam + '/' + code + ': note metin değil;');
  });
});

t('doğrulanmamış kaydın notu NEDEN doğrulanmadığını söyler', () => {
  /* "verified: false" tek başına kullanıcıya bir şey anlatmaz; tezgâhtaki
   * kişinin neyi kontrol edeceğini bilmesi gerekir. */
  eachRecord((fam, code, rec) => {
    if (rec.verified) return;
    ok(rec.note && rec.note.trim().length > 10,
      fam + '/' + code + ': doğrulanmamış kayıtta açıklama yok');
    ok(/doğrulan|kontrol|katalog|veri sayfas/i.test(rec.note),
      fam + '/' + code + ': not neyin doğrulanacağını söylemiyor ("' + rec.note + '")');
  });
});

t('kayıt yalnızca tanınan alanları taşır', () => {
  /* Yazım hatası bir alanı sessizce ölü veriye çevirir: `sizeVerified` diye
   * yazılan bir bayrak asla okunmaz ve kayıt doğrulanmamış sayılmaya devam
   * ederken kaydı yazan kişi doğruladığını sanır. */
  const ALLOWED = ['contacts', 'sizes', 'cavities', 'rows', 'verified',
    'sizesVerified', 'source', 'note'];
  eachRecord((fam, code, rec) => {
    Object.keys(rec).forEach((k) => {
      ok(ALLOWED.indexOf(k) >= 0, fam + '/' + code + ': tanınmayan alan "' + k + '"');
    });
  });
});

/* ====================================================================
 * 3. Bilinen / bilinmeyen ayrımı — karar kuralları
 * ==================================================================== */
console.log('\n=== Karar kuralları: ne zaman biliniyor, ne zaman bilinmiyor ===');

t('KOŞUL 1: tek boyutlu düzende kavite boyutu ÇIKARILABİLİR', () => {
  /* Bu bir çıkarımdır, uydurma değil: düzende başka boyut yoktur. */
  [['38999', '15-35', '22D'], ['microd', '25', '23'], ['dsub', 'DE-9', '20'],
    ['dsub', 'DD-78HD', '22']].forEach(([f, c, want]) => {
    const r = HInserts.cavitySize(f, c, 'A1');
    ok(r.known, f + '/' + c + ' karar verilemedi: ' + r.reason);
    eq(r.size, want, f + '/' + c + ' boyutu;');
    eq(r.source, 'tek boyutlu düzen', f + '/' + c + ' gerekçesi;');
    /* Etiketten bağımsız olmalı — düzende her kavite aynı boyuttadır. */
    eq(HInserts.cavitySize(f, c, '99').size, want, f + '/' + c + ' etikete bağımlı çıktı');
  });
});

t('KOŞUL 2: kavite haritası varsa boyut haritadan okunur', () => {
  const r = HInserts.cavitySize('dsub', 'DB-13W3', '4');
  ok(r.known, r.reason);
  eq(r.size, '20');
  eq(r.source, 'kavite haritası');
});

t('karışık boyutlu ama HARİTASIZ düzende boyut BİLİNMİYOR sayılır', () => {
  /* Tabloda böyle bir kayıt bulunmayabilir (bugün hepsi ya tek boyutlu ya da
   * doğrulanmamış); kuralın kendisi yine de sınanmalı, yoksa yarın eklenen
   * karışık bir kayıtta kural sessizce kaybolur. Bu yüzden kayıt burada
   * KURULUR: sınanan şey veri değil, cavitySizeIn()'in kararıdır. */
  const rec = {
    code: '99-TEST', contacts: 16, sizes: { '16': 4, '22D': 12 },
    rows: null, verified: true, sizesVerified: true, source: 'test', note: ''
  };
  const r = HInserts.cavitySizeIn(rec, '3');
  eq(r.known, false, 'karışık düzende boyut uydurulmuş');
  eq(r.size, null);
  ok(/karışık|harita/i.test(r.reason), 'gerekçe kuralı anlatmıyor: ' + r.reason);
  /* Buna karşılık "bu boyut bu insertte HİÇ yok" kararı verilebilir. */
  eq(HInserts.acceptsSizeIn(rec, '16'), true);
  eq(HInserts.acceptsSizeIn(rec, '20'), false);
  eq(HInserts.sizeCapacityIn(rec, '22D'), 12);
});

t('tek boyutlu SAYILMA koşulu sıkıdır: adet kavite sayısını tutmalı', () => {
  /* Tek anahtar yetmez. { '20': 9 } ama 13 kavite -> tabloda sayılmamış 4
   * kavite var demektir; onların boyutu bilinmiyordur. */
  eq(HInserts.uniformSizeOf({ contacts: 13, sizes: { '20': 13 } }), '20');
  eq(HInserts.uniformSizeOf({ contacts: 13, sizes: { '20': 9 } }), null);
  eq(HInserts.uniformSizeOf({ contacts: 13, sizes: null }), null);
  /* 'özel' kavite bir MIL kontak boyutu değildir; tek boyutlu olsa bile karar yok. */
  eq(HInserts.uniformSizeOf({ contacts: 3, sizes: { 'özel': 3 } }), null);
});

t('doğrulanmamış HER kayıtta boyut kararı VERİLMEZ', () => {
  /* Görevin kırmızı çizgisi: verified:false bir kayıttan asla known:true
   * çıkmamalı. Tek tek değil, tabloda ne varsa hepsi üzerinden sınanır —
   * yarın eklenen doğrulanmamış bir kayıt da bu ağa takılsın. */
  let seen = 0;
  eachRecord((fam, code, rec) => {
    if (HInserts.sizesVerifiedOf(rec)) return;
    seen++;
    const r = HInserts.cavitySize(fam, code, 'A1');
    eq(r.known, false, fam + '/' + code + ': doğrulanmamış kayıttan boyut kararı çıktı');
    eq(r.size, null, fam + '/' + code + ': boyut uydurulmuş');
    ok(r.reason.trim().length > 5, fam + '/' + code + ': gerekçe yazılmamış');
    /* Repertuvar sorgusu da karar vermemeli (üç durumlu: null = bilinmiyor). */
    eq(HInserts.acceptsSize(fam, code, '20'), null,
      fam + '/' + code + ': doğrulanmamış kayıttan repertuvar kararı çıktı');
    eq(HInserts.sizeCapacity(fam, code, '20'), null,
      fam + '/' + code + ': doğrulanmamış kayıttan kapasite kararı çıktı');
  });
  ok(seen > 0, 'tabloda hiç doğrulanmamış kayıt yok — test kendini kandırıyor');
});

t('boyut dağılımı tanımsız (sizes:null) kayıtta karar verilmez', () => {
  let seen = 0;
  eachRecord((fam, code, rec) => {
    if (rec.sizes) return;
    seen++;
    eq(HInserts.cavitySize(fam, code, '1').known, false, fam + '/' + code);
    eq(HInserts.acceptsSize(fam, code, '23'), null, fam + '/' + code);
  });
  ok(seen > 0, 'sizes:null kayıt kalmamış — Nano-D ailesi kaybolmuş olabilir');
});

t('özel (koaksiyel / güç) kavitede boyut kararı verilmez', () => {
  const r = HInserts.cavitySize('dsub', 'DB-13W3', 'A2');
  eq(r.known, false);
  eq(r.size, null);
  ok(/özel kavite/.test(r.reason), r.reason);
});

t('haritası olan düzende haritada OLMAYAN kavite bilinmiyor kalır', () => {
  const r = HInserts.cavitySize('dsub', 'DB-13W3', '12');
  eq(r.known, false);
  eq(r.size, null);
});

/* ====================================================================
 * 4. API dayanıklılığı — yeni kayıtlar hiçbir girişi çökertmiyor
 * ==================================================================== */
console.log('\n=== API dayanıklılığı (tüm kayıtlar üzerinde) ===');

t('lookup / label / sizeGroups her kayıtta çalışır', () => {
  eachRecord((fam, code, rec) => {
    const r = HInserts.lookup(fam, code);
    ok(r, fam + '/' + code + ': lookup null döndü');
    eq(r.code, code, fam + '/' + code + ': kod değişti;');
    eq(r.family, fam, fam + '/' + code + ': aile değişti;');
    eq(r.contacts, rec.contacts, fam + '/' + code + ': kavite sayısı değişti;');
    ok(Array.isArray(r.sizeGroups), fam + '/' + code + ': sizeGroups dizi değil');
    const lbl = HInserts.label(fam, code);
    ok(typeof lbl === 'string' && lbl.indexOf(code) >= 0,
      fam + '/' + code + ': etiket kodu içermiyor ("' + lbl + '")');
    ok(lbl.indexOf(rec.contacts + ' kavite') >= 0, fam + '/' + code + ': etikette kavite sayısı yok');
    /* Doğrulanmamış kayıt etikette AÇIKÇA işaretlenmeli — kullanıcı listeden
     * seçerken bunu görmeden geçmemeli. */
    eq(lbl.indexOf('doğrulanmalı') >= 0, !rec.verified, fam + '/' + code + ': uyarı işareti;');
  });
});

t('kavite boyutu sorguları her kayıtta çökmeden sonuç döndürür', () => {
  eachRecord((fam, code) => {
    ['1', 'A', 'A1', '', null, undefined, '999'].forEach((lbl) => {
      const r = HInserts.cavitySize(fam, code, lbl);
      ok(r && typeof r.known === 'boolean', fam + '/' + code + ' etiket=' + lbl + ': sözleşme bozuk');
      ok(typeof r.reason === 'string', fam + '/' + code + ': gerekçe metin değil');
      if (!r.known) eq(r.size, null, fam + '/' + code + ': bilinmiyorken boyut dolu');
      else ok(r.size && r.size.length > 0, fam + '/' + code + ': biliniyorken boyut boş');
    });
    ['22D', '20', '16', 'yok-boyle-bir-boyut'].forEach((s) => {
      const a = HInserts.acceptsSize(fam, code, s);
      ok(a === true || a === false || a === null, fam + '/' + code + ': üç durumlu değil');
      const cap = HInserts.sizeCapacity(fam, code, s);
      ok(cap === null || (Number.isInteger(cap) && cap > 0), fam + '/' + code + ': kapasite geçersiz');
    });
  });
});

t('byContactCount her kaydı kendi kavite sayısında buluyor', () => {
  eachRecord((fam, code, rec) => {
    const hits = HInserts.byContactCount(fam, rec.contacts);
    ok(hits.indexOf(code) >= 0, fam + '/' + code + ': kendi kavite sayısıyla bulunamadı');
  });
});

t('normCode her kaydın kodunu kendine çözüyor', () => {
  eachRecord((fam, code) => {
    eq(HInserts.normCode(fam, code), code, fam + '/' + code + ': kod normalleştirmede kaydı;');
    /* Boşluk / küçük harf / eğik çizgi yazımları da aynı kayda inmeli. */
    const messy = ' ' + code.toLowerCase().replace(/-/g, '/') + ' ';
    eq(HInserts.normCode(fam, messy), code, fam + '/' + code + ' serbest yazım ("' + messy + '");');
  });
});

t('takma adlar gerçek kayıtlara çözülüyor (ölü takma ad yok)', () => {
  Object.keys(HInserts.CODE_ALIASES).forEach((fam) => {
    const al = HInserts.CODE_ALIASES[fam];
    Object.keys(al).forEach((k) => {
      const target = al[k];
      ok(HInserts.ARRANGEMENTS[fam][target],
        fam + ': "' + k + '" takma adı olmayan kayda ("' + target + '") işaret ediyor');
      const r = HInserts.lookup(fam, k);
      ok(r && r.code === target, fam + ': "' + k + '" takma adı çözülmüyor');
    });
  });
});

t('aile takma adları ve FAMILIES listesi tabloyla örtüşüyor', () => {
  HInserts.FAMILIES.forEach((f) => {
    ok(HInserts.ARRANGEMENTS[f.id], 'FAMILIES\'te tabloda olmayan aile: ' + f.id);
    ok(HInserts.list(f.id).length > 0, f.id + ': aile boş');
  });
  Object.keys(HInserts.ARRANGEMENTS).forEach((fam) => {
    ok(HInserts.FAMILIES.some((f) => f.id === fam), 'tabloda FAMILIES\'te olmayan aile: ' + fam);
  });
  Object.keys(HInserts.FAMILY_ALIASES).forEach((k) => {
    const target = HInserts.FAMILY_ALIASES[k];
    ok(HInserts.ARRANGEMENTS[target], 'aile takma adı "' + k + '" boşa işaret ediyor');
  });
  /* Yüz yerleşimi eşlemesi de gerçek ailelere inmeli. */
  Object.keys(HInserts.LAYOUT_FAMILY).forEach((k) => {
    ok(HInserts.ARRANGEMENTS[HInserts.LAYOUT_FAMILY[k]], 'yerleşim "' + k + '" boşa işaret ediyor');
  });
});

t('entries() ve families() yeni kayıtlarla çökmüyor', () => {
  /* ui/library.js "Insert Düzenleri" sekmesini tam olarak böyle kuruyor;
   * sizes:null veya rows:null bir kayıt burada çökerse kütüphane açılmaz. */
  const fams = HInserts.families();
  ok(fams.length === HInserts.FAMILIES.length, 'aile sayısı değişti');
  let total = 0;
  fams.forEach((f) => {
    ok(Number.isInteger(f.count) && f.count > 0, f.id + ': sayaç yok');
    const es = HInserts.entries(f.id);
    eq(es.length, f.count, f.id + ' entries/count uyuşmuyor;');
    es.forEach((rec) => {
      total++;
      const pn = rec.sizeGroups.map((x) => '#' + x.size + '×' + x.count).join(' + ');
      ok(typeof pn === 'string', rec.code + ': sizeGroups metne dönmüyor');
    });
    /* verifiedOnly süzgeci gerçekten daraltıyor mu (ya da hiç değiştirmiyorsa
     * ailede doğrulanmamış kayıt yok demektir) */
    const v = HInserts.list(f.id, { verifiedOnly: true });
    ok(v.length <= f.count, f.id + ': verifiedOnly süzgeci genişletmiş');
    v.forEach((c) => ok(HInserts.ARRANGEMENTS[f.id][c].verified, f.id + '/' + c + ' doğrulanmamış'));
  });
  eq(total, recordCount(), 'entries() tabloyu eksik dolaşıyor');
});

t('connectorSizeReport yeni kayıtlarda çökmüyor ve karar uydurmuyor', () => {
  eachRecord((fam, code, rec) => {
    const pins = [];
    for (let i = 1; i <= Math.min(rec.contacts, 8); i++) {
      pins.push({ id: 'p' + i, num: String(i), contactSize: '20' });
    }
    const conn = { pins: pins, insertFamily: fam, insertCode: code, shell: {} };
    const rep = HInserts.connectorSizeReport(conn);
    ok(rep && Array.isArray(rep.pins), fam + '/' + code + ': rapor sözleşmesi bozuk');
    eq(rep.pins.length, pins.length, fam + '/' + code + ': pin sayısı;');
    if (!HInserts.sizesVerifiedOf(rec)) {
      eq(rep.decidable, false, fam + '/' + code + ': doğrulanmamış kayıt karar verilebilir sayıldı');
      eq(rep.mismatches.length, 0, fam + '/' + code + ': doğrulanmamış kayıttan bulgu üretildi');
      eq(rep.capacity.length, 0, fam + '/' + code + ': doğrulanmamış kayıttan kapasite bulgusu üretildi');
    }
    rep.pins.forEach((p) => {
      ok(['ok', 'mismatch', 'not-in-insert', 'unknown-cavity', 'no-contact-size']
        .indexOf(p.status) >= 0, fam + '/' + code + ': tanınmayan durum ' + p.status);
    });
    /* pinCavitySize aynı kararı vermeli — iki giriş, tek gerçek. */
    const r = HInserts.pinCavitySize(conn, pins[0], HInserts.lookup(fam, code));
    eq(r.known, rep.pins[0].expectedKnown, fam + '/' + code + ': iki giriş ayrışmış;');
  });
});

t('bozuk / eksik girdi çökertmiyor', () => {
  [null, undefined, {}, { pins: null }, { pins: [{}] }].forEach((c) => {
    const rep = HInserts.connectorSizeReport(c);
    ok(rep && Array.isArray(rep.pins), 'rapor üretilemedi');
    eq(rep.decidable, false, 'bozuk girdiden karar çıktı');
  });
  eq(HInserts.lookup('yok', 'yok'), null);
  eq(HInserts.lookup(null, null), null);
  eq(HInserts.contactsOf('yok', 'yok'), null);
  eq(HInserts.list('yok').length, 0);
  eq(HInserts.entries('yok').length, 0);
  eq(HInserts.label('yok', 'yok'), '');
  eq(HInserts.forConnector(null), null);
  eq(HInserts.familyOf(null), null);
  eq(HInserts.cavitySize(null, null, null).known, false);
});

/* ====================================================================
 * 5. Regresyon — mevcut kayıtların HİÇBİRİ kaybolmadı / değişmedi
 * ==================================================================== */
console.log('\n=== Regresyon: mevcut kayıtlar korundu ===');

/* Tablo genişletilmeden ÖNCEKİ hâlin anlık görüntüsü.
 * kod -> [kavite sayısı, boyut toplamı (sizes null ise -1), verified]
 * Buradaki bir sayının değişmesi, üretim belgesine basılan bir düzenin
 * sessizce başka bir şeye dönüşmesi demektir; değişiklik bilinçliyse bu
 * anlık görüntü de aynı işlemde güncellenmelidir. */
const BASELINE = {
  '38999': {
    '9-35': [6, 6, true], '11-35': [13, 13, true], '13-35': [22, 22, true],
    '15-35': [37, 37, true], '17-35': [55, 55, true], '19-35': [66, 66, true],
    '21-35': [79, 79, true], '23-35': [100, 100, true], '25-35': [128, 128, true],
    '11-2': [2, 2, false], '11-5': [5, 5, false], '17-26': [26, 26, false],
    '21-41': [41, 41, false], '25-61': [61, 61, false]
  },
  'microd': {
    '9': [9, 9, true], '15': [15, 15, true], '21': [21, 21, true], '25': [25, 25, true],
    '31': [31, 31, true], '37': [37, 37, true], '51': [51, 51, true], '100': [100, 100, true]
  },
  'nanod': {
    '9': [9, -1, true], '15': [15, -1, true], '21': [21, -1, true], '25': [25, -1, true],
    '31': [31, -1, true], '37': [37, -1, true], '51': [51, -1, true]
  },
  'dsub': {
    'DE-9': [9, 9, true], 'DA-15': [15, 15, true], 'DB-25': [25, 25, true],
    'DC-37': [37, 37, true], 'DD-50': [50, 50, true], 'DE-15HD': [15, 15, true],
    'DA-26HD': [26, 26, true], 'DB-44HD': [44, 44, true], 'DC-62HD': [62, 62, true],
    'DB-13W3': [13, 13, true], '24W7': [24, 24, false]
  }
};

t('anlık görüntüdeki her kayıt hâlâ var ve aynı sayıları veriyor', () => {
  Object.keys(BASELINE).forEach((fam) => {
    Object.keys(BASELINE[fam]).forEach((code) => {
      const [contacts, sizeSum, verified] = BASELINE[fam][code];
      const rec = HInserts.ARRANGEMENTS[fam][code];
      ok(rec, fam + '/' + code + ': KAYIT KAYBOLMUŞ');
      eq(rec.contacts, contacts, fam + '/' + code + ' kavite sayısı;');
      eq(rec.verified, verified, fam + '/' + code + ' doğrulama bayrağı;');
      eq(rec.sizes ? sumOf(rec.sizes) : -1, sizeSum, fam + '/' + code + ' boyut toplamı;');
    });
  });
});

t('anlık görüntüdeki aile kayıt sayıları AZALMAMIŞ', () => {
  Object.keys(BASELINE).forEach((fam) => {
    const before = Object.keys(BASELINE[fam]).length;
    const now = HInserts.list(fam).length;
    ok(now >= before, fam + ': kayıt sayısı düşmüş (' + before + ' -> ' + now + ')');
  });
});

t('yeni kayıtlar ESKİ eşleşmeleri belirsizleştirmedi', () => {
  /* forConnector, bir kavite sayısına birden çok DOĞRULANMIŞ aday düşerse
   * null döner. Yeni bir doğrulanmış kayıt eski bir sayıyla çakışırsa,
   * daha önce çözülen konektörler sessizce "düzen bulunamadı"ya düşer —
   * bulgu üretmeyi kesen, gürültüsüz ve bu yüzden fark edilmeyen bir kayıp. */
  Object.keys(BASELINE).forEach((fam) => {
    const counts = {};
    Object.keys(BASELINE[fam]).forEach((code) => {
      const [contacts, , verified] = BASELINE[fam][code];
      if (!verified) return;
      counts[contacts] = (counts[contacts] || 0) + 1;
    });
    Object.keys(counts).forEach((n) => {
      const nowVerified = HInserts.byContactCount(fam, Number(n))
        .filter((c) => HInserts.ARRANGEMENTS[fam][c].verified);
      eq(nowVerified.length, counts[n],
        fam + ': ' + n + ' kaviteli doğrulanmış aday sayısı değişti (' +
        nowVerified.join(', ') + ');');
    });
  });
});

t('kabuk boyutu elemesi hâlâ yürürlükte (yanlış düzene düşmüyor)', () => {
  /* Kabuk 13, 6 kavite: 6 kaviteli tek kayıt 9-35 (kabuk 9). Eşleşmemeli. */
  const conn = {
    pins: [1, 2, 3, 4, 5, 6].map((i) => ({ id: 'p' + i, num: String(i) })),
    insertFamily: '38999', shell: { size: '13' }
  };
  eq(HInserts.forConnector(conn), null, 'kabuk 13 konektör kabuk 9 düzenine eşleşti');
  conn.shell.size = '9';
  const rec = HInserts.forConnector(conn);
  ok(rec && rec.code === '9-35', 'kabuk 9 konektör kendi düzenini bulamadı');
});

t('bilinen sabit sorgular değişmedi', () => {
  /* Diğer paketlerin (cavity-mass-test) dayandığı değerler burada da
   * bekçilenir; bu dosyaya dokunan biri o paketi çalıştırmasa da görsün. */
  eq(HInserts.contactsOf('38999', '11-35'), 13);
  eq(HInserts.sizeCapacity('38999', '13-35', '22D'), 22);
  eq(HInserts.sizeCapacity('38999', '13-35', '16'), null);
  eq(HInserts.sizeCapacity('dsub', 'DB-13W3', '20'), 10);
  eq(HInserts.acceptsSize('38999', '15-35', '22D'), true);
  eq(HInserts.acceptsSize('38999', '15-35', '16'), false);
  eq(HInserts.acceptsSize('dsub', 'DB-13W3', '8'), null);
  eq(HInserts.normSize('#22d'), '22D');
  eq(HInserts.normSize(' size 20 '), '20');
  eq(HInserts.normSize(null), '');
  eq(HInserts.normCode('dsub', '13W3'), 'DB-13W3');
  eq(HInserts.normFamily('MIL-STD-1560'), '38999');
});

/* ====================================================================
 * 6. Tablonun eksikliği BİLİNÇLİ — boşluk yazılı olarak duruyor
 * ==================================================================== */
console.log('\n=== Bilinçli boşluklar yazılı ===');

t('doğrulanmamış D38999 düzeni ekleme gerekçesi dosyada duruyor', () => {
  /* Bu yorum bir açıklama değil, bir KARARDIR: düzen kodunun ikinci parçasını
   * kavite sayısı sanıp tablo doldurmak yasaktır. Yorum silinirse bir sonraki
   * geliştirici aynı cazip hataya yeniden düşer. */
  const src = fs.readFileSync(path.join(R, 'data', 'inserts.js'), 'utf8');
  ok(/MIL-STD-1560 düzen\s*\n?\s*\*?\s*numaraları bir SIRA NUMARASIDIR/.test(src.replace(/\r/g, '')) ||
    src.indexOf('SIRA NUMARASIDIR') >= 0, 'D38999 gerekçesi silinmiş');
  ok(src.indexOf('MIL-DTL-5015') >= 0 && src.indexOf('MIL-DTL-26482') >= 0,
    'tabloda olmayan ailelerin gerekçesi silinmiş');
});

t('5015 / 26482 aileleri tabloda YOK (ve olduğu sanılmıyor)', () => {
  ['5015', '26482', 'MIL-DTL-5015', 'MIL-DTL-26482', 'MIL-STD-1651', 'MIL-STD-1669']
    .forEach((f) => {
      eq(HInserts.normFamily(f), null, f + ': olmayan aile çözülüyor');
      eq(HInserts.list(f).length, 0, f + ': olmayan aileden kayıt geldi');
    });
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata' +
  '  (tabloda ' + recordCount() + ' düzen)');
process.exit(fail ? 1 : 0);

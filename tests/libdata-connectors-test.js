/* Kütüphane VERİSİ (data/library.js) bütünlük testleri
 *
 * NEDEN AYRI BİR PAKET
 *   tests/library-test.js kütüphanenin DAVRANIŞINI (ekleme/silme/kütle taşıma,
 *   arayüz kimlikleri) bekçiliyor. Bu paket ise VERİNİN KENDİSİNİ bekçiliyor:
 *   kayıtların birbirine ve öteki tablolara (sembol, yüz düzeni, insert ailesi,
 *   terminal tipi) tutarlı bağlanıp bağlanmadığını.
 *
 * NEDEN ÖNEMLİ — BURADAKİ HER HATA SESSİZDİR
 *   Bu dosyadaki kırılmaların ortak özelliği ISTISNA FIRLATMAMALARIDIR:
 *     · Çakışan id  -> ikinci kayıt listede görünür ama findById hep ilkini
 *                      döndürür; kullanıcı "yanlış konektörü" seçtiğini fark
 *                      etmez.
 *     · Olmayan sembol -> HSymbols.symbol() sessizce 'circular-plug'a düşer;
 *                      çizimde D-Sub yerine dairesel konektör basılır.
 *     · Olmayan yüz düzeni -> konektör yüzü boş/yanlış çizilir.
 *     · Olmayan insert ailesi -> kavite boyutu sorgusu "bilinmiyor" döner,
 *                      DRC bulgu üretmez; denetim ÇALIŞIYOR görünür ama sessizdir.
 *     · Tek yönlü mating -> karşılık üretimi bir yönde çalışıp öbür yönde
 *                      "doğrulanmamış" tarife düşer.
 *   Hiçbiri ekranda hata göstermez. Bu yüzden kapı burada, testte durur.
 *
 * VERİ DÜRÜSTLÜĞÜ
 *   Bu askeri bir kablaj aracıdır: kütüphane verisi DRC'yi, kütle raporunu,
 *   kıvırma çizelgesini ve imzalanan imalat belgesini besler. Uydurulmuş bir
 *   parça numarası gerçek bir uçakta yanlış kabloya dönüşür. Son bölümdeki
 *   "uydurma tam P/N yok" ve "ehsimStockNo boş" testlerinin varlık sebebi budur.
 *
 * KAPSAM: zorunlu alanlar · kimlik benzersizliği · çizim katmanı bağları ·
 *   insert ailesi · karşılık (mating) haritası · terminal kataloğu · uydurma
 *   P/N kapısı · EHSİM stok numarası · KATEGORİ ALANI (12. bölüm: arayüzün
 *   gruplama sözleşmesi) · sabit kimlik sınamaları (10. ve 13. bölüm).
 *
 * ÇALIŞTIRMA: node tests/libdata-connectors-test.js
 * (run-all.js paket listesinde de yer alır.)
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
  'render/face.js', 'data/library-imported.js', 'data/library.js', 'data/wirespec.js', 'data/inserts.js',
  'data/cables.js', 'core/migrate.js'].forEach(load);

const { HLibrary, HSymbols, HFace, HInserts, HSchema } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

const BUILTIN = HLibrary.BUILTIN;
const TERMS = HLibrary.TERMINAL_LIBRARY;
const PAIRS = HLibrary.MATING_PAIRS;

const SYMBOL_IDS = Object.keys(HSymbols.SYMBOLS);
const LAYOUT_IDS = HFace.LAYOUTS.map((l) => l.id);
const INSERT_FAMILY_IDS = HInserts.families().map((f) => f.id);
const TERMINAL_TYPE_IDS = HSchema.TERMINAL_TYPES.map((x) => x.id);
const BUILTIN_IDS = BUILTIN.map((e) => e.id);

/* Bir listedeki her kayıt için aynı denetimi yapıp BÜTÜN ihlalleri toplar.
 * İlk hatada durmak, 80 kayıtlık bir tabloda testi 80 kez çalıştırmayı
 * gerektirirdi; hepsi tek seferde raporlanır. */
function forEachEntry(list, check) {
  const bad = [];
  list.forEach((e) => { const msg = check(e); if (msg) bad.push((e && e.id) + ': ' + msg); });
  if (bad.length) throw new Error(bad.length + ' kayıt:\n      - ' + bad.join('\n      - '));
}

console.log('\n=== 1. Zorunlu alanlar ===');
/* Bu beş alan olmadan kayıt kullanılamaz: adsız kayıt listede boş satır olur,
 * ailesiz kayıt karşılık üretemez, sembolsüz/cinsiyetsiz kayıt yanlış çizilir. */
t('her BUILTIN kaydında id, name, family, symbol, gender dolu', () => {
  forEachEntry(BUILTIN, (e) => {
    const missing = ['id', 'name', 'family', 'symbol', 'gender']
      .filter((k) => !(typeof e[k] === 'string' && e[k].trim().length > 0));
    return missing.length ? 'boş alan(lar): ' + missing.join(', ') : null;
  });
});
t('gender yalnızca pin | socket | herm olabilir', () => {
  /* Serbest metin cinsiyet, applyToConnector içindeki
   * "socket değilse pin" dalını sessizce yanlış tarafa düşürür. */
  forEachEntry(BUILTIN, (e) =>
    ['pin', 'socket', 'herm'].indexOf(e.gender) < 0 ? 'tanınmayan gender: ' + e.gender : null);
});
t('faceLayout her kayıtta yazılmış', () => {
  forEachEntry(BUILTIN, (e) => e.faceLayout ? null : 'faceLayout boş');
});

console.log('\n=== 2. Kimlik benzersizliği ===');
t('BUILTIN id\'leri benzersiz', () => {
  /* Çakışan id SESSİZDİR: kayıt listede görünür ama findById hep ilkini
   * döndürür — kullanıcı seçtiğini sandığı konektörü asla alamaz. */
  const seen = {}; const dup = [];
  BUILTIN_IDS.forEach((id) => { if (seen[id]) dup.push(id); seen[id] = 1; });
  eq(dup.length, 0, 'çakışan id: ' + dup.join(', '));
});
t('TERMINAL_LIBRARY id\'leri benzersiz', () => {
  const seen = {}; const dup = [];
  TERMS.forEach((e) => { if (seen[e.id]) dup.push(e.id); seen[e.id] = 1; });
  eq(dup.length, 0, 'çakışan id: ' + dup.join(', '));
});

console.log('\n=== 3. Çizim katmanına bağlar ===');
t('her symbol HSymbols.SYMBOLS içinde GERÇEKTEN var', () => {
  /* HSymbols.symbol() bilinmeyen tipte sessizce circular-plug\'a düşer:
   * D-Sub çizilmesi gereken yere dairesel konektör basılır ve imalat belgesi
   * yanlış parçayı gösterir. */
  forEachEntry(BUILTIN, (e) =>
    SYMBOL_IDS.indexOf(e.symbol) < 0 ? 'SYMBOLS içinde yok: ' + e.symbol : null);
});
t('her faceLayout HFace.LAYOUTS içinde var', () => {
  forEachEntry(BUILTIN, (e) =>
    LAYOUT_IDS.indexOf(e.faceLayout) < 0 ? 'LAYOUTS içinde yok: ' + e.faceLayout : null);
});
t('her terminal symbol\'ü SYMBOLS içinde var', () => {
  forEachEntry(TERMS, (e) =>
    SYMBOL_IDS.indexOf(e.symbol) < 0 ? 'SYMBOLS içinde yok: ' + e.symbol : null);
});
t('konektör sembolleri Terminal grubundan seçilmemiş', () => {
  /* Ters karışım da mümkün: konektöre 'ring-terminal' verilirse çizim
   * "bir halka uç" olur ve kimse hata görmez. */
  forEachEntry(BUILTIN, (e) =>
    HSymbols.SYMBOLS[e.symbol].group === 'Terminal'
      ? 'konektör kaydına TERMİNAL sembolü verilmiş: ' + e.symbol : null);
});

console.log('\n=== 4. Insert (kavite düzeni) ailesi ===');
t('insertFamily yazılmışsa HInserts.families() içinde var', () => {
  /* Tanınmayan aile, kavite boyutu sorgusunu "bilinmiyor"a düşürür; DRC bulgu
   * ÜRETMEZ. Denetim çalışıyor görünür ama sessizce körleşir. */
  forEachEntry(BUILTIN, (e) =>
    (e.insertFamily && INSERT_FAMILY_IDS.indexOf(e.insertFamily) < 0)
      ? 'tanınmayan insert ailesi: ' + e.insertFamily : null);
});
t('38999 dışı dairesel askeri aileler insert tablosuna BAĞLANMAMIŞ', () => {
  /* data/library.js\'in yazılı kararı: MIL-DTL-26482 (MIL-STD-1669) ve
   * MIL-DTL-5015 (MIL-STD-1651) BAŞKA düzen tablolarına dayanır; 38999
   * tablosuna bağlanmaları kavite boyutu denetimini sessizce YANLIŞ çalıştırır.
   * Bu test o kararın ileride kazara bozulmasını engeller. */
  forEachEntry(BUILTIN, (e) => {
    const f = String(e.family || '');
    const yasak = f.indexOf('26482') >= 0 || f.indexOf('5015') >= 0 || f.indexOf('83723') >= 0;
    return (yasak && e.insertFamily)
      ? f + ' ailesine insertFamily yazılmış: ' + e.insertFamily : null;
  });
});

console.log('\n=== 5. Karşılık (mating) eşleşmeleri ===');
t('MATING_PAIRS\'ın iki ucu da BUILTIN\'de', () => {
  const bad = [];
  Object.keys(PAIRS).forEach((a) => {
    if (BUILTIN_IDS.indexOf(a) < 0) bad.push('anahtar BUILTIN\'de yok: ' + a);
    if (BUILTIN_IDS.indexOf(PAIRS[a]) < 0) bad.push('değer BUILTIN\'de yok: ' + PAIRS[a]);
  });
  eq(bad.length, 0, bad.join(' | '));
});
t('MATING_PAIRS çift yönlü (a->b ise b->a)', () => {
  /* Tek yönlü tanım, karşılık üretimini bir yönde "kütüphanede tanımlı",
   * öbür yönde "doğrulanmamış tarif" yapar: aynı çift için iki farklı
   * sipariş metni çıkar. */
  const bad = [];
  Object.keys(PAIRS).forEach((a) => { if (PAIRS[PAIRS[a]] !== a) bad.push(a + ' -> ' + PAIRS[a] + ' ama geri dönüşü yok'); });
  eq(bad.length, 0, bad.join(' | '));
});
t('bir konektör kendisiyle eşleştirilmemiş (hermafrodit hariç)', () => {
  const bad = Object.keys(PAIRS).filter((a) => PAIRS[a] === a);
  eq(bad.length, 0, 'kendine eşleşen: ' + bad.join(', '));
});
t('eşleşen çiftlerin cinsiyetleri TERS', () => {
  const byId = {}; BUILTIN.forEach((e) => { byId[e.id] = e; });
  const bad = [];
  Object.keys(PAIRS).forEach((a) => {
    const x = byId[a], y = byId[PAIRS[a]];
    if (x && y && x.gender !== 'herm' && x.gender === y.gender) bad.push(a + ' ve ' + PAIRS[a] + ' ikisi de ' + x.gender);
  });
  eq(bad.length, 0, bad.join(' | '));
});
t('matingFor her BUILTIN kaydı için sonuç döndürüyor', () => {
  forEachEntry(BUILTIN, (e) => {
    const m = HLibrary.matingFor(e);
    if (!m) return 'matingFor null döndü';
    return (typeof m.confirmed === 'boolean' && typeof m.name === 'string') ? null : 'eksik alanlı sonuç';
  });
});

console.log('\n=== 6. Terminal kataloğu ===');
t('her terminalType HSchema.TERMINAL_TYPES içinde var', () => {
  /* Tanınmayan tip, terminalin çizim sembolünü ve malzeme listesindeki
   * adını birden koparır. */
  forEachEntry(TERMS, (e) =>
    TERMINAL_TYPE_IDS.indexOf(e.terminalType) < 0 ? 'tanınmayan terminalType: ' + e.terminalType : null);
});
t('terminal kaydının symbol\'ü, tipinin sembolüyle aynı', () => {
  /* İkisi ayrışırsa katalogdan seçilen terminal çizimde BAŞKA bir parça
   * olarak görünür. */
  const symOfType = {}; HSchema.TERMINAL_TYPES.forEach((x) => { symOfType[x.id] = x.symbol; });
  forEachEntry(TERMS, (e) =>
    (symOfType[e.terminalType] && e.symbol !== symOfType[e.terminalType])
      ? 'tip sembolü ' + symOfType[e.terminalType] + ' ama kayıtta ' + e.symbol : null);
});
t('her terminal kaydında id, name, terminalType, note dolu', () => {
  forEachEntry(TERMS, (e) => {
    const missing = ['id', 'name', 'terminalType', 'note']
      .filter((k) => !(typeof e[k] === 'string' && e[k].trim().length > 0));
    return missing.length ? 'boş alan(lar): ' + missing.join(', ') : null;
  });
});
t('terminalsForType katalogdaki her tipi geri buluyor', () => {
  forEachEntry(TERMS, (e) =>
    HLibrary.terminalsForType(e.terminalType).some((x) => x.id === e.id) ? null : 'terminalsForType bulamadı');
});

console.log('\n=== 7. Veri dürüstlüğü: uydurma parça numarası yok ===');
/* ÖLÇÜT ve GEREKÇESİ
 *   Kabul edilen partPattern iki biçimden biridir:
 *     (a) DESEN — içinde '__' yer tutucusu vardır. Kullanıcı eksik haneleri
 *         üretici kataloğundan doldurur; kayıt kendi eksikliğini söyler.
 *     (b) GENEL TİP ADI — aşağıdaki listedeki gibi, sipariş edilebilir bir
 *         parça numarası DEĞİL, bir arayüz/tip adıdır ('USB-A', 'DE-9',
 *         '8P8C'). Bunlar üreticiden bağımsızdır; kimse bu metinle sipariş
 *         veremez, dolayısıyla yanlış parça getirtemez.
 *   Kabul EDİLMEYEN: sipariş edilebilir görünen, tam haneli, uydurulmuş bir
 *   numara. Bu, malzeme listesine gerçekmiş gibi girer ve hiç kimse ona
 *   bakıp yanlış olduğunu anlayamaz.
 *
 *   Liste BİLEREK açıkça yazılmıştır (regex ile "tam numara" tanımlamaya
 *   çalışmak yerine): yeni bir kayıt yer tutucusuz bir metin getirirse test
 *   kırılır ve yazan kişi metnin sipariş edilebilir olup olmadığını
 *   düşünmek ZORUNDA kalır. Sessiz geçiş yoktur. */
const GENERIC_TYPE_NAMES = [
  'DE-9', 'DA-15', 'DB-25', 'DC-37', 'DE-15HD',       /* D-Sub kabuk boyutu adları */
  'USB-A', 'USB-B', 'USB-MicroB', 'USB-MiniB', 'USB-C', /* USB arayüz adları */
  '8P8C', '8P8C-STP', '6P_C',                          /* modüler jak kontak düzeni */
  'M12-D-4P',                                          /* M12 kodlama + yol sayısı */
  'C13 / C14', 'PP15 / PP30 / PP45', 'ATO / ATC'       /* tip/boyut sınıfı adları */
];
t('her partPattern ya yer tutuculu desen ya da genel tip adı', () => {
  forEachEntry(BUILTIN, (e) => {
    const p = String(e.partPattern == null ? '' : e.partPattern).trim();
    if (!p) return 'partPattern boş';
    if (p.indexOf('__') >= 0) return null;
    if (GENERIC_TYPE_NAMES.indexOf(p) >= 0) return null;
    return 'yer tutucusuz ve listede olmayan partPattern: "' + p + '" — sipariş edilebilir ' +
      'tam bir P/N ise UYDURULMUŞ demektir; desenleştirin veya genel tip listesine gerekçesiyle ekleyin';
  });
});
t('terminal kayıtlarında tam P/N ancak kaynağıyla birlikte olabilir', () => {
  /* Terminal kaydında partNumber ALANI vardır ve tam numara taşıyabilir —
   * ama yalnızca doğrulanabilir bir `source` ile. Kaynaksız tam numara,
   * "bir yerden bakıp yazdım" ile "uydurdum"u ayırt edilemez kılar. */
  forEachEntry(TERMS, (e) =>
    (e.partNumber && !e.source) ? 'partNumber var ama source yok: ' + e.partNumber : null);
});
t('terminallerde bilinmeyen teknik değerler null (0 veya "" DEĞİL)', () => {
  /* 0 A bir ölçüm sonucudur, "bilmiyorum" değil. Boş metin de arayüzde
   * "girilmiş ama boş" gibi görünür. Bilinmeyen TEK gösterimi null\'dır. */
  const NUMERIC = ['ratedCurrentA', 'ratedVoltageV', 'crossSectionMm2'];
  forEachEntry(TERMS, (e) => {
    const bad = NUMERIC.filter((k) => e[k] === 0 || e[k] === '' || e[k] === undefined);
    return bad.length ? 'bilinmeyen değer null değil: ' + bad.join(', ') : null;
  });
});

console.log('\n=== 8. EHSİM stok numarası (parça düzeyi) ===');
t('alanın adı ehsimStockNo — ehsimPartNumber DEĞİL', () => {
  /* İKİ AYRI KAVRAM, KARIŞTIRILMAMALI:
   *   meta.ehsimPartNumber -> ÇİZİM/PROJE numarası, antette basılır, tektir.
   *   entity.ehsimStockNo  -> PARÇA numarası, malzeme listesine sütun olur,
   *                           her projede aynıdır.
   * Kütüphane PARÇA kataloğudur; buraya proje alanının adı sızarsa
   * core/derive.js sütunu boş bırakır ve kimse hata görmez. */
  forEachEntry(BUILTIN, (e) =>
    ('ehsimPartNumber' in e) ? 'kütüphane kaydına PROJE alanı sızmış: ehsimPartNumber' : null);
  forEachEntry(TERMS, (e) =>
    ('ehsimPartNumber' in e) ? 'terminal kaydına PROJE alanı sızmış: ehsimPartNumber' : null);
});
t('her BUILTIN kaydında ehsimStockNo alanı VAR ve null', () => {
  /* ASIL AMAÇ: uydurma stok numarası sızmasın. EHSİM\'in iç numaraları bu
   * dosyadan bilinemez; yer tutucu bir numara malzeme listesine gerçek gibi
   * girer ve yanlış parça sipariş ettirir. Alanın VARLIĞI ise arayüzdeki
   * giriş kutusunun görünmesi için gerekir. */
  forEachEntry(BUILTIN, (e) => {
    if (!('ehsimStockNo' in e)) return 'alan hiç yok';
    return e.ehsimStockNo === null ? null : 'yerleşik kayda değer yazılmış: ' + JSON.stringify(e.ehsimStockNo);
  });
});
t('her TERMINAL_LIBRARY kaydında ehsimStockNo alanı VAR ve null', () => {
  forEachEntry(TERMS, (e) => {
    if (!('ehsimStockNo' in e)) return 'alan hiç yok';
    return e.ehsimStockNo === null ? null : 'yerleşik kayda değer yazılmış: ' + JSON.stringify(e.ehsimStockNo);
  });
});
t('addCustom ile girilen ehsimStockNo saklanıyor ve geri okunuyor', () => {
  const added = HLibrary.addCustom({ name: 'Test Konektör', ehsimStockNo: 'EHS-12345' });
  ok(added, 'addCustom null döndü');
  const back = HLibrary.findById(added.id);
  ok(back, 'kayıt geri okunamadı');
  eq(back.ehsimStockNo, 'EHS-12345');
  HLibrary.removeCustom(added.id);
});
t('addCustom boş ehsimStockNo\'yu null\'a normalize ediyor', () => {
  /* "" ile "hiç girilmemiş" iki ayrı durum olarak yaşarsa, applyToConnector\'ın
   * "boşsa mevcut değeri silme" kuralı ikisine farklı davranır. */
  const a = HLibrary.addCustom({ name: 'Test 2', ehsimStockNo: '   ' });
  eq(a.ehsimStockNo, null);
  HLibrary.removeCustom(a.id);
  const b = HLibrary.addCustom({ name: 'Test 3' });
  eq(b.ehsimStockNo, null);
  HLibrary.removeCustom(b.id);
});
t('addCustomPart tüm kategorilerde ehsimStockNo saklıyor', () => {
  HLibrary.partCategories().forEach((c) => {
    const p = HLibrary.addCustomPart(c.id, { name: 'X', ehsimStockNo: 'EHS-' + c.id });
    ok(p, c.id + ' kategorisinde ekleme başarısız');
    const back = HLibrary.getCustomParts(c.id).find((x) => x.id === p.id);
    eq(back.ehsimStockNo, 'EHS-' + c.id, c.id + ':');
    HLibrary.removeCustomPart(c.id, p.id);
  });
});

console.log('\n=== 9. applyToConnector: stok numarası taşıma ===');
function freshConnector() {
  const s = HSchema.createEmpty();
  return HSchema.addConnector(s, { pinCount: 4 });
}
t('kayıtta ehsimStockNo doluysa konektöre yazılıyor', () => {
  const c = freshConnector();
  HLibrary.applyToConnector(c, { id: 'x', name: 'X', ehsimStockNo: 'EHS-777' });
  eq(c.ehsimStockNo, 'EHS-777');
});
t('kayıtta YOKKEN konektördeki mevcut değer KORUNUYOR', () => {
  /* SESSİZ SİLME YAKALAYICI: kullanıcı stok numarasını elle girmiş olabilir.
   * Kütüphane kaydı değiştirildiğinde o değerin boşalması, malzeme listesinden
   * bir sütunu hiçbir uyarı vermeden düşürür. massG alanında da aynı karar
   * verilmiştir (bkz. data/library.js applyToConnector yorumu). */
  const c = freshConnector();
  c.ehsimStockNo = 'ELLE-GIRILEN-001';
  HLibrary.applyToConnector(c, { id: 'x', name: 'X' });
  eq(c.ehsimStockNo, 'ELLE-GIRILEN-001');
  HLibrary.applyToConnector(c, { id: 'x', name: 'X', ehsimStockNo: null });
  eq(c.ehsimStockNo, 'ELLE-GIRILEN-001', 'null da silmemeli:');
  HLibrary.applyToConnector(c, { id: 'x', name: 'X', ehsimStockNo: '   ' });
  eq(c.ehsimStockNo, 'ELLE-GIRILEN-001', 'boşluk da silmemeli:');
});
t('yerleşik kayıtların hiçbiri konektöre stok numarası yazmıyor', () => {
  /* Yerleşiklerin hepsi null olduğu için uygulanınca hiçbiri değeri
   * değiştirmemeli — 8. bölümdeki "uydurma yok" kuralının davranış tarafı. */
  BUILTIN.forEach((e) => {
    const c = freshConnector();
    c.ehsimStockNo = 'KORUNMALI';
    HLibrary.applyToConnector(c, e);
    if (c.ehsimStockNo !== 'KORUNMALI') throw new Error(e.id + ' stok numarasını değiştirdi: ' + c.ehsimStockNo);
  });
});
t('applyToTerminal aynı kuralı uyguluyor', () => {
  const s = HSchema.createEmpty();
  const term = HSchema.addTerminal(s, {});
  term.ehsimStockNo = 'ELLE-002';
  HLibrary.applyToTerminal(term, TERMS[0]);
  eq(term.ehsimStockNo, 'ELLE-002', 'yerleşik terminal kaydı silmemeli:');
  HLibrary.applyToTerminal(term, { id: 'y', terminalType: 'ring', ehsimStockNo: 'EHS-9' });
  eq(term.ehsimStockNo, 'EHS-9');
});

console.log('\n=== 10. Mevcut kayıtlar kaybolmamış ===');
/* SABİT KİMLİK SINAMASI
 *   Bu liste, genişletme çalışmasından ÖNCE dosyada bulunan kayıtların
 *   kimlikleridir. Bir kimliğin kaybolması / yeniden adlandırılması, o kaydı
 *   kullanan KAYITLI PROJELERİ sessizce koparır: conn.libraryId artık hiçbir
 *   şeye çözülmez, karşılık üretimi ve kütle taşıma durur, ama hiçbir hata
 *   çıkmaz. Bu yüzden liste kısaltılmaz; kayıt yalnızca EKLENİR.
 *
 *   NOT: görev tanımında "54 kayıt" deniyordu; dosyada bulunan gerçek sayı
 *   49'du. Sabit liste, VARSAYILAN sayıya değil dosyadan okunan GERÇEK
 *   kimliklere göre kuruldu — yanlış bir sayıyı test etmek, testi yalancı
 *   yapardı. Fark rapora ayrıca yazılmıştır. */
const LEGACY_IDS = [
  'd38999-3-plug', 'd38999-3-recep', 'd38999-1-plug', 'm26482-plug', 'm5015-plug',
  'glenair-mm-plug', 'glenair-mm-recep', 'souriau-8sta', 'amphenol-2m',
  'dsub-9', 'dsub-15', 'dsub-25', 'dsub-37', 'dsub-hd15', 'microd-m83513',
  'harwin-datamate', 'harwin-gecko', 'deutsch-dt', 'deutsch-dtm', 'molex-microfit',
  'jst-sm', 'header-2x5', 'bnc', 'tnc', 'sma',
  'usb-a', 'usb-b', 'usb-micro-b', 'usb-mini-b', 'usb-c',
  'rj45', 'rj45-stp', 'rj11',
  'klemens-vidali', 'klemens-yayli', 'klemens-topraklama', 'klemens-pcb',
  'klemens-fisli', 'klemens-baryer',
  'm12-a', 'm12-d', 'm8', 'harting-han', 'iec-c13', 'xlr3', 'xlr-multi',
  'jack-trs', 'anderson-pp', 'blade-fuse-holder'
];
t('genişletmeden önceki 49 kaydın hepsi yerinde', () => {
  const missing = LEGACY_IDS.filter((id) => BUILTIN_IDS.indexOf(id) < 0);
  eq(missing.length, 0, 'kaybolan kayıt: ' + missing.join(', '));
});
t('mevcut terminal kaydı (hatko-sf1d-63) yerinde ve alanları bozulmamış', () => {
  const e = HLibrary.findTerminal('hatko-sf1d-63');
  ok(e, 'kayıt yok');
  eq(e.partNumber, '04006');
  eq(e.terminalType, 'faston-f-sf1d');
  ok(e.source, 'source alanı boşalmış');
});
t('kütüphane yalnızca büyüdü (kayıt sayısı legacy listeden az değil)', () => {
  ok(BUILTIN.length >= LEGACY_IDS.length, 'BUILTIN küçülmüş: ' + BUILTIN.length);
});

console.log('\n=== 11. Genişletmenin kendi tutarlılığı ===');
t('yeni eklenen kayıtların partPattern\'i yer tutuculu', () => {
  /* Genel tip adı istisnası (7. bölüm) yalnızca ESKİ kayıtlar içindir.
   * Yeni eklenen her ailenin deseni '__' taşımak zorundadır — böylece
   * kural zamanla gevşemez. */
  const yeni = BUILTIN.filter((e) => LEGACY_IDS.indexOf(e.id) < 0);
  ok(yeni.length > 0, 'yeni kayıt yok');
  forEachEntry(yeni, (e) =>
    String(e.partPattern || '').indexOf('__') < 0 ? 'yeni kayıtta yer tutucusuz desen: ' + e.partPattern : null);
});
t('yeni kayıtların notu doğrulama gereğini SÖYLÜYOR', () => {
  /* Sözleşme: her kayıt hangi alanının doğrulanması gerektiğini kendi
   * notunda söyler. Notsuz bir kayıt, eksikliğini gizler. */
  const yeni = BUILTIN.filter((e) => LEGACY_IDS.indexOf(e.id) < 0);
  forEachEntry(yeni, (e) => {
    const n = String(e.note || '');
    if (n.trim().length < 20) return 'not çok kısa / boş';
    return /DOĞRULANMALI|GİRİLMELİ|doğrulanmalı|girilmeli|VERİLMEMİŞ/.test(n)
      ? null : 'notta doğrulama uyarısı yok';
  });
});
t('her aile en az bir kayıtla temsil ediliyor ve families() çalışıyor', () => {
  const fams = HLibrary.families();
  ok(fams.length > 0);
  forEachEntry(BUILTIN, (e) => fams.indexOf(e.family) >= 0 ? null : 'families() ailesini görmüyor: ' + e.family);
});

console.log('\n=== 12. Kategori alanı (arayüz gruplaması) ===');
/* NEDEN BU BÖLÜM VAR
 *   Kütüphane listesi arayüzde KATEGORİYE göre gruplanıyor. Gruplama, kayıttaki
 *   `category` metnini CATEGORIES kimlikleriyle eşleştirerek çalışır — yani iki
 *   ayrı dosyadaki iki metnin birbirini tutmasına dayanır. Tutmadığında ORTAYA
 *   HATA ÇIKMAZ: eşleşmeyen kimlik BOŞ bir grup üretir, o gruptaki kayıtlar
 *   listeden düşer ve kullanıcı konektörü bulamayınca YENİDEN ekler. Sonuç:
 *   aynı parça, iki ayrı kayıt, iki ayrı parça numarası, tek bir malzeme
 *   listesinde. Bu bölüm o sessiz kaymanın tek kapısıdır. */

/* Kimlikler BİREBİR bu listedir ve ui/library.js gruplamayı aynı listeye göre
 * yapar. Test, kimliklerin kendisini de SIRASINI da sabitler: sıra, arayüzdeki
 * grup sırasıdır (askeriden ticariye doğru) ve kazara alfabetiklenmesi
 * kullanıcının alıştığı düzeni bozar. */
const CATEGORY_IDS_BEKLENEN = [
  'circular-mil', 'circular-ind', 'dsub', 'rect-crimp', 'heavy-duty', 'rf-coax',
  'power', 'data', 'terminal-block', 'junction', 'audio', 'header', 'fiber'
];
t('CATEGORIES kimlikleri sözleşmedeki listeyle BİREBİR aynı', () => {
  const got = HLibrary.CATEGORIES.map((c) => c.id);
  eq(got.join('|'), CATEGORY_IDS_BEKLENEN.join('|'), 'kimlik listesi kaymış:');
});
t('her kategoride id ve tr dolu, id benzersiz', () => {
  /* tr boşsa arayüzde başlıksız bir grup çıkar; kullanıcı grubun ne olduğunu
   * ancak içindeki kayıtlara bakarak tahmin eder. */
  const seen = {};
  forEachEntry(HLibrary.CATEGORIES, (c) => {
    if (!(typeof c.id === 'string' && c.id.trim())) return 'id boş';
    if (!(typeof c.tr === 'string' && c.tr.trim())) return 'tr boş';
    if (seen[c.id]) return 'çakışan kategori kimliği';
    seen[c.id] = 1; return null;
  });
});
t('her BUILTIN kaydının category\'si CATEGORIES içinde GERÇEKTEN var', () => {
  /* Yazım hatası (ör. "rf-coaxial") kaydı gruplamadan sessizce düşürür. */
  forEachEntry(BUILTIN, (e) => {
    if (!('category' in e)) return 'category alanı hiç yok';
    return HLibrary.isKnownCategory(e.category)
      ? null : 'CATEGORIES içinde olmayan kategori: ' + JSON.stringify(e.category);
  });
});
t('byCategory + uncategorized birlikte all()\'ın TAMAMINI kapsıyor', () => {
  /* KAYIT KAYBI YAKALAYICI: gruplanan liste ile ham liste aynı sayıda olmalı.
   * Eksikse bir kayıt hiçbir grupta görünmüyor demektir. */
  const toplam = HLibrary.CATEGORIES.reduce((n, c) => n + HLibrary.byCategory(c.id).length, 0);
  eq(toplam + HLibrary.uncategorized().length, HLibrary.all().length, 'gruplanan ≠ toplam:');
});
t('gruplar KESİŞMİYOR (bir kayıt iki grupta görünmüyor)', () => {
  const seen = {}; const dup = [];
  HLibrary.CATEGORIES.forEach((c) => {
    HLibrary.byCategory(c.id).forEach((e) => { if (seen[e.id]) dup.push(e.id); seen[e.id] = 1; });
  });
  HLibrary.uncategorized().forEach((e) => { if (seen[e.id]) dup.push(e.id); seen[e.id] = 1; });
  eq(dup.length, 0, 'birden çok grupta: ' + dup.join(', '));
});
t('byCategory tanınmayan kimlikte BOŞ dizi döndürüyor', () => {
  /* Arayüz elindeki kimlikle sorar; tanınmayan kimlikte undefined dönerse
   * gruplama döngüsü patlar ve kütüphane hiç açılmaz. */
  eq(HLibrary.byCategory('boyle-bir-kategori-yok').length, 0);
  eq(HLibrary.byCategory(null).length, 0);
  eq(HLibrary.byCategory(undefined).length, 0);
});
t('kategorisiz kayıt sayısı raporlanabiliyor', () => {
  ok(Array.isArray(HLibrary.uncategorized()), 'uncategorized() dizi döndürmüyor');
  /* Kategorisiz kalan YERLEŞİK kayıt sayısı rapor edilir. Sıfırdan büyükse
   * test KIRILMAZ — bilerek boş bırakılmış (kategorisi kesin bilinmeyen) bir
   * kayıt, yanlış gruba atılmış bir kayıttan iyidir. Ama sayı GÖRÜNÜR olur,
   * sessizce büyüyemez. */
  const yerlesikKategorisiz = BUILTIN.filter((e) => !HLibrary.isKnownCategory(e.category));
  console.log('      → kategorisiz yerleşik kayıt: ' + yerlesikKategorisiz.length +
    (yerlesikKategorisiz.length ? ' (' + yerlesikKategorisiz.map((e) => e.id).join(', ') + ')' : ''));
});
t('kullanıcı kaydı kategorisiz eklenebiliyor ve "Kategorisiz"e düşüyor', () => {
  /* Ekleme formu kategori zorunlu tutmaz; kategorisiz kayıt KAYBOLMAMALI. */
  const a = HLibrary.addCustom({ name: 'Kategorisiz Test Konektör' });
  ok(a, 'addCustom null döndü');
  ok(HLibrary.uncategorized().some((e) => e.id === a.id), 'kategorisiz gruba düşmedi');
  HLibrary.removeCustom(a.id);
});
t('kullanıcı kaydı geçerli kategoriyle eklendiğinde o gruba düşüyor', () => {
  const a = HLibrary.addCustom({ name: 'Kategorili Test', category: 'rf-coax' });
  ok(HLibrary.byCategory('rf-coax').some((e) => e.id === a.id), 'rf-coax grubunda yok');
  HLibrary.removeCustom(a.id);
});
t('CATEGORIES\'teki hiçbir kategori BOŞ kalmamış', () => {
  /* Boş bir kategori, arayüzde başlığı olup içi olmayan bir grup demektir:
   * kullanıcı o başlığın altında bir şey arar, bulamaz. Kategori listesi
   * kütüphanenin KAPSAM SÖZÜDÜR — söz verilen her tipin en az bir kaydı olmalı. */
  const bos = HLibrary.CATEGORIES.filter((c) => HLibrary.byCategory(c.id).length === 0);
  eq(bos.length, 0, 'kaydı olmayan kategori: ' + bos.map((c) => c.id).join(', '));
});

console.log('\n=== 13. Kategori çalışmasından önceki 78 kayıt yerinde ===');
/* İKİNCİ SABİT KİMLİK SINAMASI
 *   10. bölümdeki liste ilk genişletmeden ÖNCEKİ 49 kaydı sabitliyor. Bu liste
 *   ise KATEGORİ çalışmasından önce dosyada bulunan 78 kaydın tamamıdır.
 *   Gerekçe aynı: kaybolan bir id, o kaydı kullanan KAYITLI PROJELERİ sessizce
 *   koparır (conn.libraryId hiçbir şeye çözülmez). Liste kısaltılmaz. */
const PRE_CATEGORY_IDS = [
  'd38999-3-plug', 'd38999-3-recep', 'd38999-1-plug', 'm26482-plug',
  'm5015-plug', 'glenair-mm-plug', 'glenair-mm-recep', 'souriau-8sta',
  'amphenol-2m', 'dsub-9', 'dsub-15', 'dsub-25',
  'dsub-37', 'dsub-hd15', 'microd-m83513', 'harwin-datamate',
  'harwin-gecko', 'deutsch-dt', 'deutsch-dtm', 'molex-microfit',
  'jst-sm', 'header-2x5', 'bnc', 'tnc',
  'sma', 'usb-a', 'usb-b', 'usb-micro-b',
  'usb-mini-b', 'usb-c', 'rj45', 'rj45-stp',
  'rj11', 'klemens-vidali', 'klemens-yayli', 'klemens-topraklama',
  'klemens-pcb', 'klemens-fisli', 'klemens-baryer', 'm12-a',
  'm12-d', 'm8', 'harting-han', 'iec-c13',
  'xlr3', 'xlr-multi', 'jack-trs', 'anderson-pp',
  'blade-fuse-holder', 'd38999-1-recep', 'd38999-2-plug', 'd38999-2-recep',
  'd38999-4-plug', 'd38999-4-recep', 'm5015-ms3100', 'm5015-ms3101',
  'm5015-ms3102', 'm5015-ms3108', 'm26482-recep', 'm26482-1-plug',
  'm26482-1-recep', 'm83723-3-plug', 'm83723-3-recep', 'souriau-8sta-recep',
  'm24308-plug', 'm24308-recep', 'microd-m83513-socket', 'nanod-m32139-plug',
  'nanod-m32139-recep', 'lemo-b-fgg', 'lemo-b-egg', 'deutsch-dtm-recep',
  'deutsch-dtp-plug', 'deutsch-dtp-recep', 'molex-minifit-jr', 'jst-xh',
  'jst-ph', 'jst-vh'
];
t('sabit listedeki 78 kaydın hepsi yerinde', () => {
  eq(PRE_CATEGORY_IDS.length, 78, 'sabit liste 78 kayıt olmalı:');
  const missing = PRE_CATEGORY_IDS.filter((id) => BUILTIN_IDS.indexOf(id) < 0);
  eq(missing.length, 0, 'kaybolan kayıt: ' + missing.join(', '));
});
t('10. bölümün 49\'luk listesi 78\'lik listenin ALT KÜMESİ', () => {
  /* İki sabit liste birbirinden ayrışırsa hangisinin doğru olduğu belirsizleşir. */
  const disarida = LEGACY_IDS.filter((id) => PRE_CATEGORY_IDS.indexOf(id) < 0);
  eq(disarida.length, 0, '49\'lukta olup 78\'likte olmayan: ' + disarida.join(', '));
});
t('78 kaydın DIŞINDA kalan her kayıt yeni TİP kaydıdır ve kategorisi var', () => {
  /* Yeni kayıt kategorisiz eklenirse "Kategorisiz" grubunda birikir ve
   * kategorilendirme işi sessizce yarım kalır. */
  const yeni = BUILTIN.filter((e) => PRE_CATEGORY_IDS.indexOf(e.id) < 0);
  ok(yeni.length > 0, 'yeni tip kaydı eklenmemiş');
  forEachEntry(yeni, (e) =>
    HLibrary.isKnownCategory(e.category) ? null : 'yeni kayıtta geçerli kategori yok');
  console.log('      → eklenen yeni tip kaydı: ' + yeni.length +
    ' (' + yeni.map((e) => e.id).join(', ') + ')');
});
t('yeni TİP kayıtları uydurma P/N getirmiyor', () => {
  /* 11. bölümün kuralı bu kayıtlar için de geçerlidir; burada AYRICA
   * sınanmasının nedeni, 11. bölümün ölçütünün 49\'luk listeye bağlı olması:
   * o liste değişirse kapı bu kayıtların üstünden kalkar. İki bağımsız kapı. */
  const yeni = BUILTIN.filter((e) => PRE_CATEGORY_IDS.indexOf(e.id) < 0);
  forEachEntry(yeni, (e) =>
    String(e.partPattern || '').indexOf('__') < 0
      ? 'yer tutucusuz desen: ' + e.partPattern : null);
});

console.log('\n' + (fail === 0 ? '✅ ' : '❌ ') + pass + ' geçti, ' + fail + ' hata');
process.exit(fail === 0 ? 0 : 1);

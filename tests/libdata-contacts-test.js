/* Kontak (data/contacts.js) ve kıvırma (data/crimpspec.js) veri bekçisi
 *
 * NEDEN BU PAKET VAR
 * Bu iki dosya doğrudan üretime akar: akım değeri DRC'nin aşırı yük denetimini,
 * AWG aralığı kesit uyum denetimini, parça numarası SİPARİŞİ, alet/pozisyoner de
 * TEZGÂHTAKİ KIVIRMAYI belirler. Buradaki bir sayının sessizce oynaması derlemede
 * hata vermez, testte görünmez, yalnızca sahada kopan bir kıvırma olarak ortaya
 * çıkar. Bu yüzden paket üç sınıf kırılmayı bekçiler:
 *
 *   1. REGRESYON — mevcut 8 kontak boyutunun değerleri BİREBİR sabit kalmalı.
 *   2. FİZİKSEL TUTARLILIK — AWG yönü ve çekme kuvveti eğrisi ters yazılamaz.
 *   3. VERİ DÜRÜSTLÜĞÜ — "bilinmiyor" diye işaretlenen her alan GERÇEKTEN null
 *      kalmalı; uydurma bir değer sessizce sızmamalı.
 *
 * (3) numaralı sınıf kasten katıdır: bir alan doğrulanıp doldurulduğunda bu test
 * KIRILIR ve testi güncelleyen kişi değerin nereden geldiğini yazmak zorunda kalır.
 * Bu bir zahmet değil, kasıtlı bir kapıdır.
 *
 * Bu paket tests/run-all.js'e EKLENMEZ; ayrıca çalıştırılır:
 *   node tests/libdata-contacts-test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.resolve(__dirname, '..', 'app', 'src', 'renderer');
const sandbox = {
  console, Date, JSON, Math, Object, Array, String, Number, Set, Map, RegExp,
  Boolean, Error, parseInt, parseFloat, isNaN, isFinite
};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = (rel) => vm.runInContext(fs.readFileSync(path.join(R, rel), 'utf8'), sandbox, { filename: rel });

load('data/contacts.js');
load('data/crimpspec.js');

const { HContacts, HCrimpSpec } = sandbox;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓ ' + name); }
  catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function eq(a, b, m) { if (a !== b) throw new Error((m || '') + ' beklenen=' + JSON.stringify(b) + ' gelen=' + JSON.stringify(a)); }
function ok(v, m) { if (!v) throw new Error(m || 'false'); }

/* =====================================================================
 * 1. REGRESYON — mevcut 8 boyut kaybolmamış ve değerleri DEĞİŞMEMİŞ
 *
 * Aşağıdaki tablo bir kopya değil, bir MÜHÜRDÜR. Bu değerler mevcut projelerin
 * malzeme listesinde ve tezgâh çizelgesinde zaten kullanılıyor; birinin değişmesi
 * yayımlanmış bir çizimle sahadaki demeti birbirinden ayırır.
 * ===================================================================== */
console.log('\n=== 1. Üretici kaynağına göre düzeltilmiş kontak referansı ===');

// Kaynaklar: Amphenol 38999 kontakt tablosu; Astro Tool M39029 seçim çizelgesi.
// Eski test bu değerlerdeki yapay zekâ hatalarını da kilitliyordu; bilinmeyenler null.
const SEALED = [
  { size: '23', awgMin: null, awgMax: null, currentA: null, pinPN: null, socketPN: null, tool: null, positioner: null },
  { size: '22D', awgMin: 28, awgMax: 22, currentA: 5, pinPN: 'M39029/58-360', socketPN: 'M39029/56-348', tool: 'M22520/2-01', positioner: null },
  { size: '20', awgMin: 24, awgMax: 20, currentA: 7.5, pinPN: 'M39029/58-363', socketPN: 'M39029/56-351', tool: 'M22520/1-01', positioner: 'M22520/1-04' },
  { size: '16', awgMin: 20, awgMax: 16, currentA: 13, pinPN: 'M39029/58-364', socketPN: 'M39029/56-352', tool: 'M22520/1-01', positioner: 'M22520/1-04' },
  { size: '12', awgMin: 14, awgMax: 12, currentA: 23, pinPN: 'M39029/58-365', socketPN: 'M39029/56-353', tool: 'M22520/1-01', positioner: 'M22520/1-04' },
  { size: '8', awgMin: null, awgMax: null, currentA: null, pinPN: null, socketPN: null, tool: null, positioner: null },
  { size: '4', awgMin: null, awgMax: null, currentA: null, pinPN: null, socketPN: null, tool: null, positioner: null },
  { size: '0', awgMin: null, awgMax: null, currentA: null, pinPN: null, socketPN: null, tool: null, positioner: null }
];

t('sekiz kurucu boyutun hiçbiri kaybolmamış', () => {
  SEALED.forEach((s) => ok(HContacts.info(s.size), s.size + ' boyutu tablodan silinmiş'));
});

SEALED.forEach((s) => {
  t('#' + s.size + ' üretici denetiminden sonraki referansla aynı', () => {
    const c = HContacts.info(s.size);
    Object.keys(s).forEach((k) => {
      eq(c[k], s[k], '#' + s.size + '.' + k + ' DEĞİŞMİŞ —');
    });
  });
});

t('kurucu 8 boyut listenin BAŞINDA ve aynı sırada', () => {
  /* suggestSize() ilk uygun kaydı döndürür; araya sokulan bir kayıt mevcut
   * tasarımların önerilen kontak boyutunu sessizce değiştirir. */
  SEALED.forEach((s, i) => eq(HContacts.CONTACTS[i].size, s.size, 'sıra ' + i + ' değişmiş —'));
});

t('mevcut boyut önerileri değişmemiş (suggestSize regresyonu)', () => {
  eq(HContacts.suggestSize(22), '22D');
  eq(HContacts.suggestSize(20), '20');
  eq(HContacts.suggestSize(16), '16');
  eq(HContacts.suggestSize(12), '12');
  eq(HContacts.suggestSize(24), '22D');
});

t('mevcut uyum kararları değişmemiş (isCompatible regresyonu)', () => {
  eq(HContacts.isCompatible('22D', 22), true);
  eq(HContacts.isCompatible('22D', 28), true);
  eq(HContacts.isCompatible('22D', 16), false, 'AWG16 kablo 22D kontağa uyumlu görünüyor');
  eq(HContacts.isCompatible('16', 16), true);
  eq(HContacts.isCompatible('16', 28), false);
});

t('etiketler değişmemiş', () => {
  eq(HContacts.awgRangeLabel('16'), 'AWG 20–16');
  eq(HContacts.partNumberFor('20', 'pin'), 'M39029/58-363');
  eq(HContacts.partNumberFor('20', 'socket'), 'M39029/56-351');
});

/* =====================================================================
 * 2. YAPISAL BÜTÜNLÜK
 * ===================================================================== */
console.log('\n=== 2. Kayıt yapısı ===');

t('her kaydın size alanı benzersiz', () => {
  const seen = {};
  HContacts.CONTACTS.forEach((c) => {
    ok(typeof c.size === 'string' && c.size.length, 'size metin olmalı');
    ok(!seen[c.size], 'yinelenen kontak boyutu: ' + c.size);
    seen[c.size] = true;
  });
});

t('size anahtarları BÜYÜK harf (info() büyük harfe çeviriyor)', () => {
  /* info() gelen değeri toUpperCase() yapıyor; küçük harf içeren bir anahtar
   * hiçbir zaman bulunamaz — sessizce "bilinmeyen boyut" olur. */
  HContacts.CONTACTS.forEach((c) => {
    eq(c.size, c.size.toUpperCase(), c.size + ' anahtarı info() ile bulunamaz');
  });
});

t('SIZES listesi CONTACTS ile aynı', () => {
  eq(HContacts.SIZES.length, HContacts.CONTACTS.length);
  HContacts.CONTACTS.forEach((c, i) => eq(HContacts.SIZES[i], c.size));
});

t('AWG yönü tutarlı: awgMin (ince) >= awgMax (kalın)', () => {
  /* AWG'de BÜYÜK sayı = İNCE tel. awgMin ince uç, awgMax kalın uçtur; bu yüzden
   * sayısal olarak awgMin >= awgMax olmalıdır. Ters yazılmış bir kayıt fitsAwg()
   * içinde HİÇBİR AWG'yi kabul etmez ve DRC her pini "uyumsuz" göstermeye başlar. */
  HContacts.CONTACTS.forEach((c) => {
    if (!HContacts.hasAwgRange(c)) return;   // bilinmeyen aralık ayrı testte
    ok(c.awgMin >= c.awgMax, '#' + c.size + ': awgMin(' + c.awgMin + ') < awgMax(' + c.awgMax + ') — aralık ters yazılmış');
  });
});

t('AWG aralığı gerçekten çalışıyor (uç değerler kabul, dışı ret)', () => {
  HContacts.CONTACTS.forEach((c) => {
    if (!HContacts.hasAwgRange(c)) return;
    eq(HContacts.fitsAwg(c, c.awgMin), true, '#' + c.size + ' en ince ucu reddediyor');
    eq(HContacts.fitsAwg(c, c.awgMax), true, '#' + c.size + ' en kalın ucu reddediyor');
    eq(HContacts.fitsAwg(c, c.awgMax - 1), false, '#' + c.size + ' aralık dışı kalın teli kabul ediyor');
    eq(HContacts.fitsAwg(c, c.awgMin + 1), false, '#' + c.size + ' aralık dışı ince teli kabul ediyor');
  });
});

t('currentA ya sayı ya null — 0, boş metin veya undefined OLAMAZ', () => {
  /* 0 veya '' bir "bilinmiyor" işareti DEĞİLDİR: core/drc.js bunu geçerli bir
   * sınır sanıp her akımı hata olarak işaretler (0 A sınır) ya da metinle sayı
   * karşılaştırıp sessizce yanlış karar verir. Bilinmiyorsa null olmalıdır. */
  HContacts.CONTACTS.forEach((c) => {
    ok('currentA' in c, '#' + c.size + ': currentA alanı yok');
    if (c.currentA === null) return;
    ok(typeof c.currentA === 'number', '#' + c.size + ': currentA sayı değil (' + typeof c.currentA + ')');
    ok(isFinite(c.currentA), '#' + c.size + ': currentA sonlu değil');
    ok(c.currentA > 0, '#' + c.size + ': currentA 0 veya negatif');
  });
});

t('currentFor() undefined DÖNMEZ', () => {
  HContacts.SIZES.forEach((s) => {
    const v = HContacts.currentFor(s);
    ok(v === null || typeof v === 'number', s + ': currentFor() ne sayı ne null döndürdü');
  });
  eq(HContacts.currentFor('YOK'), null);
});

/* =====================================================================
 * 3. VERİ DÜRÜSTLÜĞÜ — "bilinmiyor" işaretli alanlar gerçekten null
 *
 * Bu bölüm uydurma değer sızmasını yakalar. Bir alan doğrulanıp doldurulduğunda
 * ilgili test KASITLI olarak kırılır; testi güncelleyen kişi değerin kaynağını
 * (üretici veri sayfası / standart maddesi) commit mesajına yazmak zorundadır.
 * ===================================================================== */
console.log('\n=== 3. Veri dürüstlüğü: uydurma değer sızmamış ===');

t('plating (kaplama) hiçbir kayıtta iddia edilmiyor', () => {
  HContacts.CONTACTS.forEach((c) => {
    ok('plating' in c, '#' + c.size + ': plating alanı yok');
    eq(c.plating, null, '#' + c.size + ': kaplama doğrulanmadan yazılmış —');
  });
});

t('tempClass (sıcaklık sınıfı) hiçbir kayıtta iddia edilmiyor', () => {
  HContacts.CONTACTS.forEach((c) => {
    ok('tempClass' in c, '#' + c.size + ': tempClass alanı yok');
    eq(c.tempClass, null, '#' + c.size + ': sıcaklık sınıfı doğrulanmadan yazılmış —');
  });
});

t('doğrulanmamış M39029 slash sayfalarında cinsiyet İDDİA EDİLMİYOR', () => {
  /* /56 = soket, /58 = pim doğrulanmıştır. Diğer sayfaların cinsiyeti null
   * kalmalıdır: yanlış cinsiyet, yanlış kontağın sipariş edilmesi demektir. */
  const known = { '/56': 'socket', '/58': 'pin' };
  HContacts.M39029_SLASH.forEach((r) => {
    if (r.verified) {
      eq(r.gender, known[r.slash], r.slash + ': doğrulanmış cinsiyet değişmiş —');
      return;
    }
    eq(r.gender, null, r.slash + ': doğrulanmadan cinsiyet yazılmış —');
    ok(/doğrulan/i.test(r.note || ''), r.slash + ': gerekçe notu yok');
  });
});

t('doğrulanmamış alet gövdelerinde AWG aralığı İDDİA EDİLMİYOR', () => {
  HContacts.TOOL_FAMILIES.forEach((f) => {
    eq(f.awgRange, null, f.frame + ': alet AWG aralığı doğrulanmadan yazılmış —');
    if (!f.verified) eq(f.tr, null, f.frame + ': doğrulanmamış gövdeye açıklama yazılmış —');
  });
});

t('doğrulanmamış kontak yapılarında parça ailesi İDDİA EDİLMİYOR', () => {
  HContacts.CONTACT_STYLES.forEach((s) => {
    if (s.verified) return;
    if (s.id === 'power') return;    // M39029: mevcut #8/#4/#0 kayıtlarından okunuyor, yeni iddia değil
    eq(s.pnFamily, null, s.id + ': doğrulanmadan parça ailesi yazılmış —');
  });
});

t('PENDING_SIZES hiçbir sayısal değer TAŞIMIYOR', () => {
  /* Bu liste bir veri kaynağı değil, yapılacaklar listesidir. İçine sayı
   * sızarsa bir gün birileri onu tabloya kopyalar. */
  HContacts.PENDING_SIZES.forEach((p) => {
    ok(typeof p.size === 'string' && p.size.length, 'PENDING kaydında size yok');
    ok(Array.isArray(p.unknown) && p.unknown.length, p.size + ': eksik alan listesi yok');
    ['awgMin', 'awgMax', 'currentA', 'pinPN', 'socketPN', 'tool', 'positioner'].forEach((k) => {
      ok(!(k in p), p.size + ': PENDING kaydına ' + k + ' değeri sızmış —');
    });
    ok(/doğrulan/i.test(p.note || ''), p.size + ': gerekçe notu yok');
  });
});

t('PENDING_SIZES ile CONTACTS çakışmıyor', () => {
  /* Aynı boyut hem "kullanılabilir" hem "doğrulanmamış" olamaz. */
  HContacts.PENDING_SIZES.forEach((p) => {
    eq(HContacts.info(p.size), null, p.size + ': hem tabloda hem bekleyenler listesinde');
  });
});

t('bilinmeyen AWG aralığı "uyumsuz" değil "karar veremem" demeli', () => {
  /* Yanlış alarm, eksik veriden daha pahalıdır: her pini kırmızı gösteren bir
   * DRC, operatörü tüm hataları görmezden gelmeye alıştırır. */
  const fake = { size: 'TEST', awgMin: null, awgMax: null };
  eq(HContacts.hasAwgRange(fake), false);
  eq(HContacts.fitsAwg(fake, 20), false);
  eq(HContacts.isCompatible('YOK', 22), null, 'bilinmeyen boyut için karar veriliyor');
});

t('doğrulanmamış parça numarası malzeme listesine "null" olarak sızmıyor', () => {
  /* partNumberFor() metin döndürmeli; null bir P/N, malzeme listesinde
   * 'null' yazısına dönüşürse sipariş edilemez bir satır çıkar. */
  HContacts.SIZES.forEach((s) => {
    ok(typeof HContacts.partNumberFor(s, 'pin') === 'string', s + ': pin P/N metin değil');
    ok(typeof HContacts.partNumberFor(s, 'socket') === 'string', s + ': soket P/N metin değil');
    const tf = HContacts.toolFor(s);
    ok(typeof tf.tool === 'string' && typeof tf.positioner === 'string', s + ': alet alanları metin değil');
  });
  eq(HContacts.partNumberFor('YOK', 'pin'), '');
});

/* =====================================================================
 * 4. HContacts API'si hâlâ çalışıyor + core/drc.js'in okuduğu her ad mevcut
 * ===================================================================== */
console.log('\n=== 4. Dışa açılan API ve tüketici bağları ===');

t('kurucu sürümdeki fonksiyonların hiçbiri kaybolmamış', () => {
  ['CONTACTS', 'SIZES', 'info', 'sizesForAwg', 'suggestSize', 'isCompatible',
    'awgRangeLabel', 'partNumberFor', 'toolFor', 'currentFor', 'fitsAwg']
    .forEach((k) => ok(k in HContacts, 'HContacts.' + k + ' kaybolmuş'));
});

t('yeni eklenen API adları da dışa açık', () => {
  ['PENDING_SIZES', 'M39029_SLASH', 'CONTACT_STYLES', 'TOOL_FAMILIES',
    'hasAwgRange', 'slashInfo', 'slashOfPartNumber', 'styleInfo', 'toolFamily', 'unverifiedFields']
    .forEach((k) => ok(k in HContacts, 'HContacts.' + k + ' dışa açılmamış'));
});

t('core/drc.js ve core/derive.js\'in çağırdığı her HContacts adı tanımlı', () => {
  /* Yetim çağrı bekçisi: tüketicinin kaynak metnindeki HContacts.<ad> geçişleri
   * taranır. Bir fonksiyonun adının değişmesi ancak burada yakalanır — çağıran
   * dosyalar bu ajana kapalı olduğu için birlikte güncellenemez. */
  ['core/drc.js', 'core/derive.js', 'ui/crimp.js', 'ui/inspector.js', 'ui/library.js'].forEach((rel) => {
    const src = fs.readFileSync(path.join(R, rel), 'utf8');
    const used = new Set();
    let m;
    const re = /HContacts\.([A-Za-z_$][\w$]*)/g;
    while ((m = re.exec(src))) used.add(m[1]);
    used.forEach((name) => ok(name in HContacts, rel + ' -> HContacts.' + name + ' tanımlı değil'));
  });
});

t('tüketicilerin çağırdığı her HCrimpSpec adı tanımlı', () => {
  ['ui/crimp.js', 'ui/library.js'].forEach((rel) => {
    const src = fs.readFileSync(path.join(R, rel), 'utf8');
    const used = new Set();
    let m;
    const re = /HCrimpSpec\.([A-Za-z_$][\w$]*)/g;
    while ((m = re.exec(src))) used.add(m[1]);
    used.forEach((name) => ok(name in HCrimpSpec, rel + ' -> HCrimpSpec.' + name + ' tanımlı değil'));
  });
});

t('ekranların okuduğu kayıt ALANLARI her kayıtta mevcut', () => {
  /* ui/library.js kontak detayında bu alanları doğrudan okuyor; alan adının
   * değişmesi ekranda sessizce boş satır bırakır. */
  ['size', 'awgMin', 'awgMax', 'currentA', 'pinPN', 'socketPN', 'tool', 'positioner', 'note']
    .forEach((k) => {
      HContacts.CONTACTS.forEach((c) => ok(k in c, '#' + c.size + ': ' + k + ' alanı yok'));
    });
});

t('yardımcı sorgular doğru cevap veriyor', () => {
  eq(HContacts.slashOfPartNumber('M39029/56-348'), '/56');
  eq(HContacts.slashOfPartNumber('M39029/58-363'), '/58');
  eq(HContacts.slashOfPartNumber('—'), null);
  eq(HContacts.slashInfo('/56').gender, 'socket');
  eq(HContacts.slashInfo('/58').gender, 'pin');
  eq(HContacts.slashInfo('/99'), null);
  eq(HContacts.styleInfo('crimp-removable').id, 'crimp-removable');
  eq(HContacts.styleInfo('yok'), null);
  eq(HContacts.toolFamily('m22520/1').frame, 'M22520/1');
  eq(HContacts.toolFamily('yok'), null);
  ok(Array.isArray(HContacts.unverifiedFields('22D')));
  eq(HContacts.unverifiedFields('YOK'), null);
});

t('her kayıtta tanımlı bir kontak yapısı (style) var', () => {
  HContacts.CONTACTS.forEach((c) => {
    ok(HContacts.styleInfo(c.style), '#' + c.size + ': tanımsız style "' + c.style + '"');
  });
});

t('tablodaki her M39029 numarası, bilinen bir slash sayfasına ait', () => {
  HContacts.CONTACTS.forEach((c) => {
    [c.pinPN, c.socketPN].forEach((pn) => {
      const sl = HContacts.slashOfPartNumber(pn);
      if (!sl) return;                              // '—' veya null: ayrı konu
      ok(HContacts.slashInfo(sl), '#' + c.size + ': ' + pn + ' -> ' + sl + ' sayfası M39029_SLASH listesinde yok');
    });
  });
});

t('pim ve soket numaraları birbirine karışmamış', () => {
  /* Cinsiyeti doğrulanmış sayfalarda pinPN /58, socketPN /56 olmalıdır.
   * Karışması, tezgâha yanlış cinsiyette kontak gelmesi demektir. */
  HContacts.CONTACTS.forEach((c) => {
    const ps = HContacts.slashOfPartNumber(c.pinPN);
    const ss = HContacts.slashOfPartNumber(c.socketPN);
    if (ps && HContacts.slashInfo(ps) && HContacts.slashInfo(ps).verified) {
      eq(HContacts.slashInfo(ps).gender, 'pin', '#' + c.size + ': pinPN soket sayfasından —');
    }
    if (ss && HContacts.slashInfo(ss) && HContacts.slashInfo(ss).verified) {
      eq(HContacts.slashInfo(ss).gender, 'socket', '#' + c.size + ': socketPN pim sayfasından —');
    }
  });
});

/* =====================================================================
 * 5. data/crimpspec.js — fiziksel tutarlılık ve ayar dürüstlüğü
 * ===================================================================== */
console.log('\n=== 5. Kıvırma verisi ===');

t('PULL_FORCE: AWG numarası arttıkça kuvvet AZALIYOR', () => {
  /* Tel inceldikçe (AWG numarası büyüdükçe) kopma yükü düşer. Ters yazılmış bir
   * satır, kabul edilemez bir kıvırmayı tezgâhta "geçti" gösterir. */
  for (let i = 1; i < HCrimpSpec.PULL_FORCE.length; i++) {
    const prev = HCrimpSpec.PULL_FORCE[i - 1];
    const cur = HCrimpSpec.PULL_FORCE[i];
    ok(Number(cur.awg) < Number(prev.awg), 'PULL_FORCE sırası bozuk: ' + prev.awg + ' -> ' + cur.awg);
    ok(cur.lbf > prev.lbf,
      'AWG' + cur.awg + ' (' + cur.lbf + ' lbf), daha ince AWG' + prev.awg + ' (' + prev.lbf +
      ' lbf) telden DAHA AZ kuvvet istiyor — eğri ters');
  }
});

t('PULL_FORCE değerleri pozitif sonlu sayı', () => {
  HCrimpSpec.PULL_FORCE.forEach((r) => {
    ok(typeof r.lbf === 'number' && isFinite(r.lbf) && r.lbf > 0, 'AWG' + r.awg + ': geçersiz kuvvet');
    ok(typeof r.awg === 'string', 'AWG anahtarı metin olmalı (BY_AWG metinle aranıyor)');
  });
});

t('PULL_FORCE anahtarları benzersiz', () => {
  const seen = {};
  HCrimpSpec.PULL_FORCE.forEach((r) => {
    ok(!seen[r.awg], 'yinelenen AWG satırı: ' + r.awg);
    seen[r.awg] = true;
  });
});

t('bilinmeyen AWG için kuvvet UYDURULMUYOR', () => {
  eq(HCrimpSpec.pullForce('999'), null);
  eq(HCrimpSpec.pullForce('4'), null, 'AWG4 için doğrulanmamış bir kuvvet yazılmış —');
  eq(HCrimpSpec.pullForceLabel('4'), '—');
});

t('kuvvet çevrimi (lbf -> N) doğru yönde', () => {
  const p = HCrimpSpec.pullForce('20');
  eq(p.lbf, 19);
  ok(p.newton > p.lbf, 'N değeri lbf değerinden küçük görünüyor');
});

t('STRIP_LENGTH mevcut 8 boyutun tamamını kapsıyor', () => {
  HContacts.SIZES.forEach((s) => {
    ok(HCrimpSpec.stripLength(s), '#' + s + ': soyma boyu tanımsız');
  });
});

t('STRIP_LENGTH aralıkları tutarlı (min < max) ve boyutla birlikte büyüyor', () => {
  let prevMin = 0;
  HContacts.SIZES.forEach((s) => {
    const r = HCrimpSpec.stripLength(s);
    ok(r.min < r.max, '#' + s + ': soyma boyu aralığı ters');
    ok(r.min >= prevMin, '#' + s + ': daha kalın kontak daha kısa soyma istiyor — sıra bozuk');
    prevMin = r.min;
  });
});

t('bilinmeyen kontak boyutu için soyma boyu UYDURULMUYOR', () => {
  eq(HCrimpSpec.stripLength('YOK'), null);
  eq(HCrimpSpec.stripLengthLabel('YOK'), '—');
});

t('seçici (selector) ayarı hiçbir satırda İDDİA EDİLMİYOR', () => {
  /* Ayar uydurulamaz: alet veri sayfasından okunur. Buraya bir sayı sızarsa
   * operatör onu aletine girer ve ölçüsü tutmayan bir kıvırma üretir. */
  const table = HCrimpSpec.toolSelectionTable();
  ok(table.length === HContacts.SIZES.length, 'alet çizelgesi tüm boyutları kapsamıyor');
  table.forEach((r) => {
    eq(r.selectorSetting, null, '#' + r.size + ': seçici ayarı doğrulanmadan yazılmış —');
    ok(/veri sayfas/i.test(r.note || ''), '#' + r.size + ': ayarın nereden okunacağı yazmıyor');
  });
});

t('alet çizelgesi alet numarasını KOPYALAMIYOR, contacts.js\'ten okuyor', () => {
  /* İki yerde duran bir alet numarası er ya da geç ayrışır; tezgâhta hangisinin
   * doğru olduğu anlaşılmaz. Bu test tek kaynağı bekçiler. */
  HContacts.SIZES.forEach((s) => {
    const r = HCrimpSpec.toolSelection(s);
    eq(r.tool, HContacts.toolFor(s).tool || null, '#' + s + ': alet numarası ayrışmış');
    eq(r.positioner, HContacts.toolFor(s).positioner || null, '#' + s + ': pozisyoner ayrışmış');
  });
  eq(HCrimpSpec.toolSelection('YOK'), null);
});

t('muayene maddeleri sayısal sınır İDDİA ETMİYOR ve kaynak veriyor', () => {
  ok(HCrimpSpec.INSPECTION.length > 0, 'muayene listesi boş');
  const seen = {};
  HCrimpSpec.INSPECTION.forEach((r) => {
    ok(!seen[r.id], 'yinelenen muayene maddesi: ' + r.id);
    seen[r.id] = true;
    eq(r.limit, null, r.id + ': sayısal sınır doğrulanmadan yazılmış —');
    ok(/A-620/.test(r.ref || ''), r.id + ': IPC/WHMA-A-620 referansı yok');
    ok((r.tr || '').length > 20, r.id + ': madde metni yetersiz');
  });
});

t('acceptance() eski alanlarını KORUYOR, yenilerini ekliyor', () => {
  const a = HCrimpSpec.acceptance('20', '20');
  ['pullForce', 'pullForceLabel', 'stripLength', 'stripLengthLabel', 'visual', 'heightMethod']
    .forEach((k) => ok(k in a, 'acceptance().' + k + ' kaybolmuş'));
  eq(a.pullForceLabel, HCrimpSpec.pullForceLabel('20'));
  ok(Array.isArray(a.inspection));
  eq(a.tool.selectorSetting, null);
});

t('bilinmeyen girdilerle acceptance() çökmüyor', () => {
  const a = HCrimpSpec.acceptance('999', 'YOK');
  eq(a.pullForce, null);
  eq(a.stripLength, null);
  eq(a.tool, null);
});

console.log('\n' + (fail ? '❌ ' : '✅ ') + pass + ' geçti, ' + fail + ' hata');
process.exit(fail ? 1 : 0);

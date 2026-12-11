/* Harness Designer - Insert (pin düzeni) tablosu
 *
 * ==================== UYARI ====================
 * BU TABLO TASARIM KOLAYLIĞI İÇİNDİR. Nihai pin düzeni, kontak boyutu,
 * pin konumu ve parça numarası HER ZAMAN konektör üreticisinin ilgili
 * veri sayfasından (ve MIL-STD-1560 / ilgili standardın düzen sayfasından)
 * DOĞRULANMALIDIR. Buradaki değerler imalat için tek başına yeterli değildir.
 * ===============================================
 *
 * VERİ GÜVENİLİRLİĞİ
 *   Her kaydın `verified` alanı vardır:
 *     true  -> kabuk boyutu / pin sayısı ilişkisi yaygın olarak yayımlanmış
 *              ve birbirini doğrulayan kaynaklarda aynı; güvenle kullanılabilir.
 *     false -> pin sayısı düzen kodundan türetilmiştir veya kontak boyutu
 *              dağılımı kesin değildir; üretici verisiyle doğrulanmadan
 *              imalata girmemelidir.
 *   Emin olunmayan düzenler tabloya HİÇ eklenmemiştir; tablo bilinçli olarak
 *   eksiktir (uydurma kayıt yerine boşluk tercih edilmiştir).
 *
 * KAYIT ALANLARI
 *   contacts  pin (kontak) sayısı
 *   sizes     { kontakBoyutu: adet }  — bilinmiyorsa null
 *   cavities  { pinEtiketi: kontakBoyutu } — KAVİTE BAZINDA boyut haritası;
 *             yalnızca üretici/standart gösteriminden BİREBİR bilinen düzenlerde
 *             doldurulur, aksi halde alan hiç bulunmaz (bkz. aşağıdaki not)
 *   rows      sıra dağılımı (sıra tabanlı yerleşimlerde), yoksa null
 *   source    kaydın dayandığı kaynak
 *   note      ek açıklama / doğrulama uyarısı
 *   sizesVerified  (isteğe bağlı) pin BOYUTU dağılımı ayrıca doğrulanmış mı?
 *             Yazılmamışsa `verified` alanı geçerlidir.
 *
 * KAVİTE BOYUTU — NE ZAMAN KARAR VERİLİR, NE ZAMAN VERİLMEZ
 *   MIL-DTL-38999 gibi ailelerde tek bir insert düzeninde FARKLI boyutlarda
 *   pinler karışık bulunabilir (ör. 4 adet #16 + 12 adet #22D). Bu tabloda
 *   bir pinin hangi boyutu kabul ettiği ANCAK şu iki durumda bilinir:
 *
 *     1) Düzen TEK BOYUTLUDUR (sizes tek anahtarlı ve adedi pin sayısına
 *        eşittir) -> her pin o boyutu kabul eder. Bu bir çıkarımdır, veri
 *        uydurması değildir: düzende başka boyut yoktur.
 *     2) Kayıtta `cavities` haritası vardır -> o etiketin boyutu haritadan
 *        okunur.
 *
 *   Bunların dışında (karışık boyutlu ama haritası olmayan düzen, sizes null,
 *   doğrulanmamış boyut dağılımı) pin boyutu BİLİNMİYOR sayılır; sorgular
 *   `known: false` ve Türkçe bir gerekçe döndürür. Denetim (core/drc.js) bu
 *   durumda BULGU ÜRETMEZ — eksik veriden karar çıkarılmaz.
 *
 *   `sizes` anahtarı 'özel' olan pinler (kombine-D koaksiyel / güç yuvası)
 *   bir MIL kontak boyutu belirtmez; bu pinler de "bilinmiyor" sayılır.
 */
(function () {
  /* ================= Aileler ================= */

  const FAMILIES = [
    {
      id: '38999', tr: 'MIL-DTL-38999 (MIL-STD-1560 düzenleri)',
      note: 'Seri I, II, III ve IV aynı MIL-STD-1560 insert düzenlerini kullanır; ' +
        'kabuk boyutu kodu D38999 parça numarasında A=9, B=11, C=13, D=15, E=17, ' +
        'F=19, G=21, H=23, J=25 harfleriyle gösterilir.'
    },
    { id: 'microd', tr: 'Micro-D (MIL-DTL-83513)', note: '1.27 mm adım; pin sayısına göre 2, 3 veya 4 sıra. Kesin varyant üretici çiziminden doğrulanmalıdır.' },
    { id: 'nanod', tr: 'Nano-D (MIL-DTL-32139)', note: '0.635 mm adım, 2 sıra.' },
    { id: 'dsub', tr: 'D-Sub (DE/DA/DB/DC/DD, HD ve kombine-D)', note: 'Standart yoğunluk 2-3 sıra.' }
  ];

  /* TABLODA OLMAYAN AİLELER — bu boşluk kasıtlıdır, eksik iş değildir.
   *
   *   MIL-DTL-5015  (MIL-STD-1651 düzenleri)  — 10SL-3, 16-10, 20-27, 24-28 …
   *   MIL-DTL-26482 (MIL-STD-1669 düzenleri)  — 10-6, 14-19, 20-41, 24-61 …
   *
   * Bu iki ailenin düzen kodları da kabuk-düzen çifti biçimindedir ve bazı
   * kodlarda ikinci sayı pin sayısıyla çakışır. Çakışmayı KURAL sanıp tablo
   * doldurmak, D38999'da olduğu gibi (bkz. aşağıdaki NOT) uydurma veridir.
   * Elimde bu ailelerin düzen sayfaları olmadığı için HİÇ kayıt girilmemiştir.
   *
   * Sonuç davranışı bilinçlidir: data/library.js'teki 'm5015-plug' ve
   * 'm26482-plug' kayıtlarında `insertFamily` yazmaz, dolayısıyla familyOf()
   * null döner, forConnector() null döner ve DRC bu konektörler için pin
   * boyutu bulgusu ÜRETMEZ. Veri yoksa denetim susar — yanlış alarm vermez. */

  /* Aile adının serbest yazımlarını tek anahtara indirger. */
  const FAMILY_ALIASES = {
    'D38999': '38999', '38999-I': '38999', '38999-II': '38999', '38999-III': '38999',
    '38999-IV': '38999', 'MIL-DTL-38999': '38999', 'MIL-DTL-38999 I': '38999',
    'MIL-DTL-38999 II': '38999', 'MIL-DTL-38999 III': '38999', 'MIL-DTL-38999 IV': '38999',
    'MIL-STD-1560': '38999',
    'MICRO-D': 'microd', 'MICROD': 'microd', 'M83513': 'microd', 'MIL-DTL-83513': 'microd',
    'NANO-D': 'nanod', 'NANOD': 'nanod', 'M32139': 'nanod', 'MIL-DTL-32139': 'nanod',
    'D-SUB': 'dsub', 'DSUB': 'dsub', 'DSUB3': 'dsub', 'D-SUB HD': 'dsub'
  };

  /* ================= Düzen tabloları ================= */

  /* Kaynak kısaltmaları (kayıtların `source` alanında kullanılır) */
  const S1560 = 'MIL-STD-1560 / D38999 kabuk boyutuna göre azami #22D pin sayısı ' +
    '(Amphenol, ITT Cannon ve Souriau D38999 kataloglarında aynı değerler yayımlanır)';
  const S1560_DERIVED = 'D38999 düzen kodu (pin sayısı düzen numarasından okunur); ' +
    'kontak boyutu dağılımı üretici veri sayfasından doğrulanmalıdır';
  const S83513 = 'MIL-DTL-83513 standart Micro-D pin sayıları; 2 sıra, ' +
    'üst sıra bir fazla pin içerir';
  const S32139 = 'MIL-DTL-32139 standart Nano-D pin sayıları (Micro-D ile aynı ' +
    'pin sayısı ailesi, 0.635 mm adım)';
  const SDSUB = 'D-subminyatür standart kabuk/sıra düzenleri (DE/DA/DB/DC/DD kabukları)';
  const SDSUB_HD = 'D-subminyatür yüksek yoğunluk (HD) düzenleri; 3 sıra, ' +
    'standart kabuklara daha fazla pin sığdırır';
  const SCOMBO = 'Kombine-D (combo-D) gösterimi: W harfinden önceki sayı toplam pin, ' +
    'sonraki sayı özel (güç / koaksiyel) pin adedidir';

  const ARRANGEMENTS = {
    /* ---------------- MIL-DTL-38999 ---------------- */
    '38999': {
      /* -35 ailesi: kabuk boyutunun azami yoğunluklu, tamamı #22D olan düzeni.
       * Bu dokuz değer (6, 13, 22, 37, 55, 66, 79, 100, 128) D38999 kataloglarında
       * kabuk boyutu başına azami kontak sayısı olarak birebir aynı yayımlanır. */
      '9-35': { contacts: 6, sizes: { '22D': 6 }, rows: null, verified: true, source: S1560, note: 'Kabuk 9, azami yoğunluk' },
      '11-35': { contacts: 13, sizes: { '22D': 13 }, rows: null, verified: true, source: S1560, note: 'Kabuk 11, azami yoğunluk' },
      '13-35': { contacts: 22, sizes: { '22D': 22 }, rows: null, verified: true, source: S1560, note: 'Kabuk 13, azami yoğunluk' },
      '15-35': { contacts: 37, sizes: { '22D': 37 }, rows: null, verified: true, source: S1560, note: 'Kabuk 15, azami yoğunluk' },
      '17-35': { contacts: 55, sizes: { '22D': 55 }, rows: null, verified: true, source: S1560, note: 'Kabuk 17, azami yoğunluk' },
      '19-35': { contacts: 66, sizes: { '22D': 66 }, rows: null, verified: true, source: S1560, note: 'Kabuk 19, azami yoğunluk' },
      '21-35': { contacts: 79, sizes: { '22D': 79 }, rows: null, verified: true, source: S1560, note: 'Kabuk 21, azami yoğunluk' },
      '23-35': { contacts: 100, sizes: { '22D': 100 }, rows: null, verified: true, source: S1560, note: 'Kabuk 23, azami yoğunluk' },
      '25-35': { contacts: 128, sizes: { '22D': 128 }, rows: null, verified: true, source: S1560, note: 'Kabuk 25, azami yoğunluk' },

      /* Aşağıdaki düzenlerde -35 ailesinin aksine düzen numarası pin sayısını
       * verir (11-5 -> 5 pin gibi). Kontak boyutu dağılımı sık kullanılan
       * karşılıklarıdır ancak DOĞRULANMALIDIR -> verified: false. */
      '11-2': {
        contacts: 2, sizes: { '16': 2 }, rows: null, verified: false, source: S1560_DERIVED,
        note: 'Güç düzeni; kontak boyutu (#16 / #12) üretici veri sayfasından doğrulanmalıdır'
      },
      '11-5': {
        contacts: 5, sizes: { '16': 5 }, rows: null, verified: false, source: S1560_DERIVED,
        note: 'Yaygın güç düzeni; kontak boyutu doğrulanmalıdır'
      },
      '17-26': {
        contacts: 26, sizes: { '20': 26 }, rows: null, verified: false, source: S1560_DERIVED,
        note: 'Kontak boyutu (#20) doğrulanmalıdır'
      },
      '21-41': {
        contacts: 41, sizes: { '20': 41 }, rows: null, verified: false, source: S1560_DERIVED,
        note: 'Kontak boyutu (#20) doğrulanmalıdır'
      },
      '25-61': {
        contacts: 61, sizes: { '20': 61 }, rows: null, verified: false, source: S1560_DERIVED,
        note: 'Kontak boyutu (#20) doğrulanmalıdır'
      }
      /* NOT: 9-98, 11-98, 13-4, 15-19, 19-32, 23-53 gibi diğer MIL-STD-1560
       * düzenleri, pin sayısı veya kontak boyutu kesin doğrulanamadığı için
       * bilinçli olarak eklenmemiştir. Gerekirse üretici kataloğundan eklenmelidir.
       *
       * BU KARAR GÖZDEN GEÇİRİLDİ VE KORUNDU. Cazip ama YANLIŞ olan akıl yürütme
       * şudur: yukarıdaki 11-5 / 17-26 / 21-41 / 25-61 kayıtlarında düzen kodunun
       * ikinci parçası pin sayısını verdiği için, aynı kuralın 13-4 -> 4 veya
       * 23-53 -> 53 diye her koda uygulanabileceği sanılır. MIL-STD-1560 düzen
       * numaraları bir SIRA NUMARASIDIR, pin sayısı değildir; -35 ailesinin
       * kendisi bunun kanıtıdır (15-35 düzeninde 35 değil 37 pin vardır).
       * Kural bazı kodlarda tutuyor olması bir tesadüftür, tanım değil.
       * Pin haritası uydurmanın bedeli yanlış pine kıvrılmış kontaktır;
       * bu tezgâhta fark edilmez. Yeni D38999 düzeni ancak üreticinin düzen
       * sayfası elde tutularak eklenmelidir. */
    },

    /* ---------------- Micro-D (MIL-DTL-83513) ---------------- */
    /* Pin sayıları standart Micro-D ailesidir; 2 sıra, üst sıra bir fazla. */
    'microd': {
      '9': { contacts: 9, sizes: { '23': 9 }, rows: [5, 4], verified: true, source: S83513, note: '' },
      '15': { contacts: 15, sizes: { '23': 15 }, rows: [8, 7], verified: true, source: S83513, note: '' },
      '21': { contacts: 21, sizes: { '23': 21 }, rows: [11, 10], verified: true, source: S83513, note: '' },
      '25': { contacts: 25, sizes: { '23': 25 }, rows: [13, 12], verified: true, source: S83513, note: '' },
      '31': { contacts: 31, sizes: { '23': 31 }, rows: [16, 15], verified: true, source: S83513, note: '' },
      '37': { contacts: 37, sizes: { '23': 37 }, rows: [19, 18], verified: true, source: S83513, note: '' },
      '51': { contacts: 51, sizes: { '23': 51 }, rows: [18, 17, 16], verified: true, source: 'https://www.glenair.com/micro-d/pdf/micro-d-contact-arrangements.pdf', note: 'Standart üç sıra; özel iki sıralı 51-pin varyantı ayrı çizim gerektirir.' },
      '100': { contacts: 100, sizes: { '23': 100 }, rows: [26, 25, 24, 25], verified: true, source: 'https://www.glenair.com/micro-d/pdf/micro-d-contact-arrangements.pdf', note: 'Dört sıra; Glenair A-16 ön yüz çizimi.' }
    },

    /* ---------------- Nano-D (MIL-DTL-32139) ---------------- */
    /* Pin sayıları Micro-D ile aynı ailedendir; kontak boyutu MIL kontak
     * boyut sistemine göre adlandırılmadığı için sizes bilinçli olarak null. */
    'nanod': {
      '9': { contacts: 9, sizes: null, rows: [5, 4], verified: true, source: S32139, note: 'Kontak AWG 30-32 arası; boyut kodu üreticiye göre değişir' },
      '15': { contacts: 15, sizes: null, rows: [8, 7], verified: true, source: S32139, note: '' },
      '21': { contacts: 21, sizes: null, rows: [11, 10], verified: true, source: S32139, note: '' },
      '25': { contacts: 25, sizes: null, rows: [13, 12], verified: true, source: S32139, note: '' },
      '31': { contacts: 31, sizes: null, rows: [16, 15], verified: true, source: S32139, note: '' },
      '37': { contacts: 37, sizes: null, rows: [19, 18], verified: true, source: S32139, note: '' },
      '51': { contacts: 51, sizes: null, rows: [26, 25], verified: true, source: S32139, note: '' }
    },

    /* ---------------- D-Sub ---------------- */
    'dsub': {
      /* Standart yoğunluk — 2 sıra (DD-50 hariç, o 3 sıradır) */
      'DE-9': { contacts: 9, sizes: { '20': 9 }, rows: [5, 4], verified: true, source: SDSUB, note: 'DE kabuk' },
      'DA-15': { contacts: 15, sizes: { '20': 15 }, rows: [8, 7], verified: true, source: SDSUB, note: 'DA kabuk' },
      'DB-25': { contacts: 25, sizes: { '20': 25 }, rows: [13, 12], verified: true, source: SDSUB, note: 'DB kabuk' },
      'DC-37': { contacts: 37, sizes: { '20': 37 }, rows: [19, 18], verified: true, source: SDSUB, note: 'DC kabuk' },
      'DD-50': { contacts: 50, sizes: { '20': 50 }, rows: [17, 16, 17], verified: true, source: SDSUB, note: 'DD kabuk, 3 sıra' },
      /* Yüksek yoğunluk (HD) — 3 sıra, standart kabuklarda */
      'DE-15HD': { contacts: 15, sizes: { '22': 15 }, rows: [5, 5, 5], verified: true, source: SDSUB_HD, note: 'DE kabuk (VGA)' },
      'DA-26HD': { contacts: 26, sizes: { '22': 26 }, rows: [9, 9, 8], verified: true, source: SDSUB_HD, note: 'DA kabuk' },
      'DB-44HD': { contacts: 44, sizes: { '22': 44 }, rows: [15, 15, 14], verified: true, source: SDSUB_HD, note: 'DB kabuk' },
      'DC-62HD': { contacts: 62, sizes: { '22': 62 }, rows: [21, 21, 20], verified: true, source: SDSUB_HD, note: 'DC kabuk' },
      /* HD ailesinin son üyesi. Pin sayısı (78) ve kabuk (DD) yaygın olarak
       * yayımlanmıştır; HD ailesinin TAMAMI #22 kontak kullandığı için boyut da
       * kesindir. SIRA DAĞILIMI ise doğrulanamadı: diğer HD düzenlerinde sıralar
       * n/3 çevresinde eşitsiz dağılıyor (26 -> 9/9/8) ve 78 için hangi bölünme
       * olduğu kaynaktan okunamadı -> rows: null. Sıra sayısı uydurmak, yüz
       * diyagramını yanlış çizmek demektir; boş bırakmak çizimi kısıtlar ama
       * yanıltmaz. */
      'DD-78HD': { contacts: 78, sizes: { '22': 78 }, rows: [20,19,20,19], verified: true, source: 'https://www.glenair.com/catalogs/hiper-d-connectors-and-accessories.pdf', note: 'DD gövde, dört sıra; eşit 26 kontaklı üç sıra değildir.' },
      /* Kombine (combo-D): sinyal + güç / koaksiyel pinler bir arada */
      'DB-13W3': {
        contacts: 13, sizes: { '20': 10, 'özel': 3 }, rows: null, verified: true, source: SCOMBO,
        /* KAVİTE HARİTASI — kaynak: kombine-D gösteriminin kendisi. 13W3'te
         * sinyal pinleri 1…10 diye NUMARALANIR, özel (koaksiyel/güç)
         * pinleri ise A1, A2, A3 diye HARFLENİR; bu ayrım gösterimin
         * tanımıdır ve tüm üreticilerde aynıdır. Özel pinin kontağı
         * (koaksiyel ya da #8 güç) uygulamaya göre değiştiği için 'özel'
         * bırakılmıştır — o pinlerde boyut kararı VERİLMEZ. */
        cavities: {
          '1': '20', '2': '20', '3': '20', '4': '20', '5': '20',
          '6': '20', '7': '20', '8': '20', '9': '20', '10': '20',
          'A1': 'özel', 'A2': 'özel', 'A3': 'özel'
        },
        note: '10 sinyal + 3 koaksiyel/güç pinsi; DB kabuk. Özel pin kontağı (koaksiyel veya #8 güç) uygulamaya göre seçilir'
      },
      '24W7': {
        contacts: 24, sizes: { '20': 17, 'özel': 7 }, rows: null, verified: false, source: SCOMBO,
        note: '17 sinyal + 7 güç pinsi. Kabuk boyutu ve güç kontağı boyutu üretici kataloğundan doğrulanmalıdır'
      },

      /* --- Diğer kombine-D düzenleri ---
       *
       * NEDEN verified: false — Pin sayısı ve sinyal/özel ayrımı gösterimin
       * TANIMINDAN gelir (nWm -> n toplam, m özel), yani uydurma değildir. Buna
       * karşılık bu düzenlerin hangi D kabuğuna (DE/DA/DB/DC/DD) oturduğunu ve
       * özel pinin ne olduğunu (koaksiyel / #8 / #12 güç) kaynaktan birebir
       * doğrulayamadım. Kabuk yanlışsa yüz diyagramı yanlış çizilir; bu yüzden
       * kod ŞEKİL BELİRTMEDEN (kabuk öneki olmadan) yazıldı — tıpkı yukarıdaki
       * 24W7 gibi.
       *
       * NEDEN yine de tabloda — verified:false olduğu için sorgular known:false
       * döner, DRC bulgu ÜRETMEZ; kayıt yalnızca pin SAYISI ve "burada özel
       * pin var" bilgisini taşır. Bu iki bilgi doğru, geri kalanı susuyor.
       *
       * NEDEN `cavities` haritası yok — 13W3'te harita yazılabildi çünkü orada
       * sinyal 1…10 / özel A1…A3 numaralandırması kaynakta gösteriliyor. Diğer
       * düzenlerde aynı kuralın geçerli olduğunu VARSAYMAK, pin etiketini
       * uydurmak olurdu; harita yoksa sorgu "bilinmiyor" der ve kimse yanlış
       * pine kontak kıvırmaz. */
      '3W3': {
        contacts: 3, sizes: { 'özel': 3 }, rows: null, verified: false, source: SCOMBO,
        note: 'Tamamı özel (koaksiyel / güç) pin; sinyal pinsi yok. Kabuk ve kontak tipi doğrulanmalıdır'
      },
      '5W5': {
        contacts: 5, sizes: { 'özel': 5 }, rows: null, verified: false, source: SCOMBO,
        note: 'Tamamı özel (güç / koaksiyel) pin. Kabuk ve kontak tipi doğrulanmalıdır'
      },
      '7W2': {
        contacts: 7, sizes: { '20': 5, 'özel': 2 }, rows: null, verified: false, source: SCOMBO,
        note: '5 sinyal + 2 özel pin. Kabuk ve özel kontak tipi doğrulanmalıdır'
      },
      '8W8': {
        contacts: 8, sizes: { 'özel': 8 }, rows: null, verified: false, source: SCOMBO,
        note: 'Tamamı özel (güç) pin; sinyal pinsi yok. Kabuk ve kontak tipi doğrulanmalıdır'
      },
      '9W4': {
        contacts: 9, sizes: { '20': 5, 'özel': 4 }, rows: null, verified: false, source: SCOMBO,
        note: '5 sinyal + 4 özel pin. Kabuk ve özel kontak tipi doğrulanmalıdır'
      },
      '11W1': {
        contacts: 11, sizes: { '20': 10, 'özel': 1 }, rows: null, verified: false, source: SCOMBO,
        note: '10 sinyal + 1 özel pin. Kabuk ve özel kontak tipi doğrulanmalıdır'
      },
      '17W2': {
        contacts: 17, sizes: { '20': 15, 'özel': 2 }, rows: null, verified: false, source: SCOMBO,
        note: '15 sinyal + 2 özel pin. Kabuk ve özel kontak tipi doğrulanmalıdır'
      },
      '21W1': {
        contacts: 21, sizes: { '20': 20, 'özel': 1 }, rows: null, verified: false, source: SCOMBO,
        note: '20 sinyal + 1 özel pin. Kabuk ve özel kontak tipi doğrulanmalıdır'
      },
      '25W3': {
        contacts: 25, sizes: { '20': 22, 'özel': 3 }, rows: null, verified: false, source: SCOMBO,
        note: '22 sinyal + 3 özel pin. Kabuk ve özel kontak tipi doğrulanmalıdır'
      },
      '36W4': {
        contacts: 36, sizes: { '20': 32, 'özel': 4 }, rows: null, verified: false, source: SCOMBO,
        note: '32 sinyal + 4 özel pin. Kabuk ve özel kontak tipi doğrulanmalıdır'
      },
      '43W2': {
        contacts: 43, sizes: { '20': 41, 'özel': 2 }, rows: null, verified: false, source: SCOMBO,
        note: '41 sinyal + 2 özel pin. Kabuk ve özel kontak tipi doğrulanmalıdır'
      },
      '47W1': {
        contacts: 47, sizes: { '20': 46, 'özel': 1 }, rows: null, verified: false, source: SCOMBO,
        note: '46 sinyal + 1 özel pin. Kabuk ve özel kontak tipi doğrulanmalıdır'
      }
    }
  };

  /* Aynı düzenin farklı yazımları (kullanıcı "15" yazarsa "DA-15" bulunur). */
  const CODE_ALIASES = {
    'dsub': {
      '9': 'DE-9', '15': 'DA-15', '25': 'DB-25', '37': 'DC-37', '50': 'DD-50',
      '15HD': 'DE-15HD', '26': 'DA-26HD', '26HD': 'DA-26HD', 'HD-26': 'DA-26HD',
      '44': 'DB-44HD', '44HD': 'DB-44HD', 'HD-44': 'DB-44HD',
      '62': 'DC-62HD', '62HD': 'DC-62HD', 'HD-62': 'DC-62HD',
      '78': 'DD-78HD', '78HD': 'DD-78HD', 'HD-78': 'DD-78HD', 'DD78': 'DD-78HD',
      'HD-15': 'DE-15HD', 'DB-9': 'DE-9', 'DB-15': 'DA-15',
      '13W3': 'DB-13W3', 'DB13W3': 'DB-13W3', 'DB-24W7': '24W7'
      /* Kombine düzenlerin (3W3 … 47W1) kabuk önekli takma adları BİLEREK
       * yazılmadı: 'DB-25W3' gibi bir takma ad, doğrulamadığım bir kabuk
       * eşleşmesini tabloya sessizce sokardı. */
    },
    'microd': { 'MD-9': '9', 'MD-15': '15', 'MD-21': '21', 'MD-25': '25', 'MD-31': '31', 'MD-37': '37', 'MD-51': '51', 'MD-100': '100' },
    'nanod': { 'ND-9': '9', 'ND-15': '15', 'ND-21': '21', 'ND-25': '25', 'ND-31': '31', 'ND-37': '37', 'ND-51': '51' },
    '38999': {}
  };

  /* Yüz yerleşimi -> insert ailesi (konektörde kütüphane kaydı yoksa kullanılır) */
  const LAYOUT_FAMILY = { dsub: 'dsub', dsub3: 'dsub', microd: 'microd' };

  /* ================= Normalleştirme ================= */

  function normFamily(family) {
    if (!family) return null;
    const raw = String(family).trim();
    if (ARRANGEMENTS[raw]) return raw;
    const up = raw.toUpperCase();
    if (FAMILY_ALIASES[up]) return FAMILY_ALIASES[up];
    const low = raw.toLowerCase();
    return ARRANGEMENTS[low] ? low : null;
  }

  /* '15 - 35', '15/35', 'D15-35' -> '15-35' */
  function normCode(family, code) {
    if (code == null) return null;
    let c = String(code).trim().toUpperCase().replace(/\s+/g, '').replace(/\//g, '-');
    if (!c) return null;
    const fam = normFamily(family);
    if (!fam) return c;
    const table = ARRANGEMENTS[fam];
    if (table[c]) return c;
    const alias = CODE_ALIASES[fam] || {};
    if (alias[c]) return alias[c];
    /* Küçük harfli anahtarlar (Micro-D / Nano-D sayısal kodları) */
    const keys = Object.keys(table);
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].toUpperCase() === c) return keys[i];
    }
    return c;
  }

  /* ================= Sorgular ================= */

  /* lookup('38999', '15-35') -> { code, family, contacts, sizes, ... } | null */
  function lookup(family, code) {
    const fam = normFamily(family);
    if (!fam) return null;
    const c = normCode(fam, code);
    const rec = c ? ARRANGEMENTS[fam][c] : null;
    if (!rec) return null;
    return Object.assign({ family: fam, code: c }, rec, { sizeGroups: sizeGroups(rec) });
  }

  /* Ailedeki düzen kodları. opts.verifiedOnly -> sadece doğrulanmış kayıtlar. */
  function list(family, opts) {
    const fam = normFamily(family);
    if (!fam) return [];
    const codes = Object.keys(ARRANGEMENTS[fam]);
    if (opts && opts.verifiedOnly) return codes.filter((c) => ARRANGEMENTS[fam][c].verified);
    return codes;
  }

  /* Ailedeki tüm kayıtlar (kod dahil) */
  function entries(family, opts) {
    const fam = normFamily(family);
    if (!fam) return [];
    return list(fam, opts).map((c) => lookup(fam, c));
  }

  function families() {
    return FAMILIES.map((f) => Object.assign({}, f, { count: list(f.id).length }));
  }

  function contactsOf(family, code) {
    const r = lookup(family, code);
    return r ? r.contacts : null;
  }

  /* { '22D': 37 } -> [ { size: '22D', count: 37 } ] */
  function sizeGroups(rec) {
    if (!rec || !rec.sizes) return [];
    return Object.keys(rec.sizes).map((k) => ({ size: k, count: rec.sizes[k] }));
  }

  /* ================= Pin boyutu =================
   *
   * Karar kuralları için dosya başındaki "KAVİTE BOYUTU" notuna bakınız.
   * Buradaki fonksiyonların TAMAMI, bilgi kesin değilse `known: false` döner;
   * hiçbiri eksik veriden boyut TÜRETMEZ.
   */

  /* MIL kontak boyutu belirtmeyen pin (kombine-D koaksiyel / güç yuvası) */
  const SPECIAL_SIZE = 'özel';

  /* '#22D', ' 22d ', 'Size 20' -> '22D' / '20'. Karşılaştırma bunun üstünden. */
  function normSize(v) {
    if (v == null) return '';
    let s = String(v).trim().replace(/^#/, '').replace(/^size\s+/i, '');
    if (!s) return '';
    if (s.toLocaleLowerCase('tr') === SPECIAL_SIZE) return SPECIAL_SIZE;
    return s.toUpperCase();
  }

  /* Pin etiketi karşılaştırması ('a1' ile 'A1' aynı pindir). */
  function normCavityLabel(v) {
    return v == null ? '' : String(v).trim().toUpperCase();
  }

  /* Kayıttaki boyut dağılımına güvenilir mi? sizesVerified yazılmamışsa
   * kaydın genel `verified` değeri geçerlidir. */
  function sizesVerifiedOf(rec) {
    if (!rec) return false;
    return rec.sizesVerified != null ? !!rec.sizesVerified : !!rec.verified;
  }

  /* Düzen tek boyutlu mu? Öyleyse o boyut, değilse null.
   * Tek anahtar VE adedi pin sayısına eşit olmalıdır; aksi halde tabloda
   * sayılmamış başka boyutta pinler olabilir. */
  function uniformSizeOf(rec) {
    if (!rec || !rec.sizes) return null;
    const keys = Object.keys(rec.sizes);
    if (keys.length !== 1) return null;
    if (rec.sizes[keys[0]] !== rec.contacts) return null;
    const s = normSize(keys[0]);
    return s === SPECIAL_SIZE ? null : s;
  }

  /* Bir pinin kabul ettiği kontak boyutu.
   *   { size, known, reason, source }
   * known=false ise `size` null'dır ve `reason` Türkçe gerekçedir. */
  function cavitySizeIn(rec, label) {
    if (!rec) return { size: null, known: false, reason: 'insert düzeni çözülemedi', source: '' };
    if (!rec.sizes) {
      return { size: null, known: false, source: '',
        reason: 'bu düzen için pin boyutu tanımlı değil' };
    }
    if (!sizesVerifiedOf(rec)) {
      return { size: null, known: false, source: '',
        reason: 'düzenin kontak boyutu dağılımı doğrulanmamış (' + rec.code + ')' };
    }
    const lbl = normCavityLabel(label);
    if (rec.cavities && lbl) {
      const keys = Object.keys(rec.cavities);
      for (let i = 0; i < keys.length; i++) {
        if (normCavityLabel(keys[i]) !== lbl) continue;
        const s = normSize(rec.cavities[keys[i]]);
        if (s === SPECIAL_SIZE) {
          return { size: null, known: false, source: 'pin haritası',
            reason: 'özel pin (koaksiyel / güç); kontak boyutu uygulamaya göre seçilir' };
        }
        return { size: s, known: true, reason: '', source: 'pin haritası' };
      }
    }
    const uni = uniformSizeOf(rec);
    if (uni) return { size: uni, known: true, reason: '', source: 'tek boyutlu düzen' };
    if (rec.cavities) {
      return { size: null, known: false, source: '',
        reason: 'pin ' + (label || '?') + ' düzenin pin haritasında yok' };
    }
    return { size: null, known: false, source: '',
      reason: 'karışık boyutlu düzen (' + rec.code + '); pin haritası tanımlı değil' };
  }

  /* Düzen bu kontak boyutunu HİÇ içeriyor mu?  true | false | null(bilinmiyor)
   * Pin bazında karar veremesek bile "bu boyut bu insertte yok" kararı
   * yalnızca `sizes` ile verilebilir. */
  function acceptsSizeIn(rec, size) {
    if (!rec || !rec.sizes || !sizesVerifiedOf(rec)) return null;
    const want = normSize(size);
    if (!want) return null;
    const keys = Object.keys(rec.sizes).map(normSize);
    if (keys.indexOf(want) >= 0) return true;
    /* 'özel' pinin kontağı bilinmiyor; onun boyutu olabilir -> karar yok. */
    if (keys.indexOf(SPECIAL_SIZE) >= 0) return null;
    return false;
  }

  /* Düzende bu boyuttan kaç pin var? Bilinmiyorsa null. */
  function sizeCapacityIn(rec, size) {
    if (!rec || !rec.sizes || !sizesVerifiedOf(rec)) return null;
    const want = normSize(size);
    const keys = Object.keys(rec.sizes);
    for (let i = 0; i < keys.length; i++) {
      if (normSize(keys[i]) === want) return rec.sizes[keys[i]];
    }
    return null;
  }

  /* Aile + düzen kodu ile dışarıya açılan sarmalayıcılar */
  function cavitySize(family, code, label) { return cavitySizeIn(lookup(family, code), label); }
  function acceptsSize(family, code, size) { return acceptsSizeIn(lookup(family, code), size); }
  function sizeCapacity(family, code, size) { return sizeCapacityIn(lookup(family, code), size); }

  /* Konektörün BİR pini için pin boyutu. rec verilmezse forConnector ile
   * çözülür (döngüde her pin için yeniden çözmemek için dışarıdan verilebilir). */
  function pinCavitySize(conn, pin, rec) {
    const r = rec !== undefined ? rec : forConnector(conn);
    const label = (pin && (pin.cavity || pin.num)) || '';
    return cavitySizeIn(r, label);
  }

  /* Konektörün tamamı için pin boyutu raporu — hem denetim (core/drc.js)
   * hem yüz diyagramı (ui/faces.js) bu tek girişi kullanır.
   *
   *   arrangement   çözülen düzen kaydı (yoksa null)
   *   decidable     düzen çözüldü VE boyut dağılımı doğrulanmış mı
   *   reason        decidable=false ise Türkçe gerekçe
   *   pins[]        { pin, num, expected, expectedKnown, expectedReason,
   *                   actual, status }
   *                 status: 'ok' | 'mismatch' | 'not-in-insert' |
   *                         'unknown-cavity' | 'no-contact-size'
   *   capacity[]    { size, have, used }  yalnızca AŞIM olanlar
   */
  function connectorSizeReport(conn) {
    const out = {
      arrangement: null, family: null, code: null,
      decidable: false, reason: 'insert düzeni çözülemedi',
      pins: [], mismatches: [], capacity: []
    };
    if (!conn) return out;

    const rec = forConnector(conn);
    out.arrangement = rec;
    if (rec) {
      out.family = rec.family;
      out.code = rec.code;
      if (!rec.sizes) out.reason = 'bu düzen için pin boyutu tanımlı değil';
      else if (!sizesVerifiedOf(rec)) out.reason = 'düzenin kontak boyutu dağılımı doğrulanmamış';
      else { out.decidable = true; out.reason = ''; }
    }

    const pins = (Array.isArray(conn.pins) ? conn.pins : []).filter((p) => p && !p.isShell);
    const usedBySize = {};

    pins.forEach((p) => {
      const exp = cavitySizeIn(rec, p.cavity || p.num);
      const actual = normSize(p.contactSize);
      let status;
      if (!actual) status = 'no-contact-size';
      else if (exp.known) status = (exp.size === actual) ? 'ok' : 'mismatch';
      else if (acceptsSizeIn(rec, actual) === false) status = 'not-in-insert';
      else status = 'unknown-cavity';

      const row = {
        pin: p, pinId: p.id, num: p.num || '',
        expected: exp.size, expectedKnown: exp.known, expectedReason: exp.reason,
        expectedSource: exp.source, actual: actual || null, status: status
      };
      out.pins.push(row);
      if (status === 'mismatch' || status === 'not-in-insert') out.mismatches.push(row);
      if (actual) usedBySize[actual] = (usedBySize[actual] || 0) + 1;
    });

    /* Kapasite: karışık düzende "bu boyuttan insertte olduğundan fazla pin
     * kullanılmış" durumu, pin haritası olmasa bile yakalanabilir. */
    Object.keys(usedBySize).forEach((size) => {
      const have = sizeCapacityIn(rec, size);
      if (have == null) return;
      if (usedBySize[size] <= have) return;
      out.capacity.push({ size: size, have: have, used: usedBySize[size] });
    });

    return out;
  }

  /* Verilen pin sayısına uyan düzen kodları */
  function byContactCount(family, n) {
    const fam = normFamily(family);
    if (!fam) return [];
    const count = Number(n);
    return Object.keys(ARRANGEMENTS[fam]).filter((c) => ARRANGEMENTS[fam][c].contacts === count);
  }

  /* Konektörün insert ailesi: önce kütüphane kaydı, sonra yüz yerleşimi. */
  function familyOf(conn) {
    if (!conn) return null;
    if (conn.insertFamily) return normFamily(conn.insertFamily);
    if (conn.shell && conn.shell.insertFamily) return normFamily(conn.shell.insertFamily);
    if (conn.libraryId && typeof window !== 'undefined' && window.HLibrary) {
      const e = window.HLibrary.findById(conn.libraryId);
      if (e && e.insertFamily) return normFamily(e.insertFamily);
    }
    return normFamily(LAYOUT_FAMILY[conn.faceLayout] || null);
  }

  /* Konektörde yazılı düzen kodu (varsa). Kabuk boyutu ayrı alanda tutulduğu
   * için '35' gibi kısa kodlar kabuk boyutuyla birleştirilir: '15' + '35'. */
  function codeOf(conn, fam) {
    if (!conn) return null;
    const sh = conn.shell || {};
    let raw = conn.insertCode || sh.insert || sh.arrangement || sh.insertCode || '';
    raw = String(raw).trim();
    if (!raw) return null;
    if (raw.indexOf('-') < 0 && fam === '38999' && sh.size) raw = String(sh.size).trim() + '-' + raw;
    return normCode(fam, raw);
  }

  function pinCountOf(conn) {
    if (!conn || !conn.pins) return 0;
    if (typeof window !== 'undefined' && window.HSchema) return window.HSchema.signalPins(conn).length;
    return conn.pins.filter((p) => !p.isShell).length;
  }

  /* Düzen kodu kabuk boyutuyla başlıyor mu? ('15-35' -> kabuk 15)
   * Yalnızca "<sayı>-<sayı>" biçimli kodlar için anlamlıdır; Micro-D / D-Sub
   * kodları kabuk boyutu taşımaz, onlarda karar verilmez (null). */
  function codeShellSize(code) {
    const m = /^(\d+)-/.exec(String(code || ''));
    return m ? m[1] : null;
  }

  /* Konektöre karşılık gelen düzen kaydı.
   *   1) Konektörde düzen kodu yazılıysa doğrudan onunla,
   *   2) yoksa kabuk boyutu + pin sayısıyla eşleştirerek bulunur.
   * Tek bir aday kalmıyorsa null döner (yanlış eşleşme yerine boş sonuç).
   *
   * KABUK BOYUTU ELEMESİ ADAY SAYISINDAN BAĞIMSIZDIR: eskiden bu süzgeç
   * yalnızca birden çok aday varken uygulanıyordu ve kabuk 13'lük 6 pinli bir
   * D38999, tek aday olduğu için kabuk 9'un '9-35' düzenine eşleşiyordu.
   * Yanlış düzen, yanlış pin boyutu ve yanlış alarm demektir. */
  function forConnector(conn, family) {
    const fam = normFamily(family) || familyOf(conn);
    if (!fam || !conn) return null;

    const shellSize = conn.shell && conn.shell.size ? String(conn.shell.size).trim() : '';

    const code = codeOf(conn, fam);
    if (code) {
      const direct = lookup(fam, code);
      if (direct) return direct;
    }

    const n = pinCountOf(conn);
    if (!n) return null;
    let cands = byContactCount(fam, n);
    if (!cands.length) return null;

    if (shellSize) {
      cands = cands.filter((c) => {
        const cs = codeShellSize(c);
        return cs === null || cs === shellSize;
      });
      if (!cands.length) return null;
    }
    /* Doğrulanmış kayıt varsa onu tercih et */
    if (cands.length > 1) {
      const ver = cands.filter((c) => ARRANGEMENTS[fam][c].verified);
      if (ver.length) cands = ver;
    }
    if (cands.length !== 1) return null;
    return lookup(fam, cands[0]);
  }

  /* '15-35 · 37 pin · 22D×37' */
  function label(family, code) {
    const r = lookup(family, code);
    if (!r) return '';
    const parts = [r.code, r.contacts + ' pin'];
    const g = r.sizeGroups.map((x) => x.size + '×' + x.count).join(' + ');
    if (g) parts.push(g);
    if (!r.verified) parts.push('doğrulanmalı');
    return parts.join('  ·  ');
  }

  window.HInserts = {
    ARRANGEMENTS, FAMILIES, FAMILY_ALIASES, CODE_ALIASES, LAYOUT_FAMILY, SPECIAL_SIZE,
    lookup, list, entries, families, contactsOf, sizeGroups, byContactCount,
    familyOf, codeOf, forConnector, label, normFamily, normCode,
    /* Pin boyutu */
    normSize, uniformSizeOf, sizesVerifiedOf,
    cavitySize, cavitySizeIn, acceptsSize, acceptsSizeIn,
    sizeCapacity, sizeCapacityIn, pinCavitySize, connectorSizeReport
  };
})();

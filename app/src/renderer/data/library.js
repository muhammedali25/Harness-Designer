/* Harness Designer - Konektör / malzeme kütüphanesi
 *
 * Yerleşik kayıtlar + kullanıcının eklediği kayıtlar (localStorage).
 * Bir kayıt seçildiğinde konektöre uygulanan alanlar:
 *   sembol, yüz yerleşimi, cinsiyet, shell bilgileri, varsayılan buşon/backshell,
 *   pin numaralandırma şeması ve tipik pin sayıları.
 */
(function () {
  const LS_KEY = 'harness_connector_library_v2';
  const LS_KEY_V1 = 'harness_connector_library_v1';
  const DOCUMENTED = window.HLibraryDocumented || {};
  const DOCUMENTED_CONNECTORS = (DOCUMENTED.connectors || []).concat(window.HLibraryBenchCatalog || []);

  /* faceLayout (tamamı için bkz. HFace.LAYOUTS):
   *   circular | ring | ring-center | dsub | dsub3 | microd | row | grid
   *   header | rj | usb | usbb | usbc | single | coax
   * symbol (tamamı için bkz. HSymbols.SYMBOLS)
   * numbering.scheme: numeric | alphaMil | alphaFull | rowAlpha | custom  */

  /* ================= KONEKTÖR KATEGORİLERİ ================================
   *
   * NEDEN VAR
   *   Kütüphane 80'i aşan kayda ulaştı ve tek bir düz liste hâlinde artık
   *   taranamıyor: kullanıcı aradığı konektörü bulamayınca YENİDEN ekliyor,
   *   böylece aynı parça iki ayrı kayıtla iki ayrı parça numarası taşıyor.
   *   Gruplama bir süsleme değil, ÇİFT KAYIT ÖNLEYİCİDİR.
   *
   * NEDEN BU EKSENDE AYRILDI — "ARAYAN NASIL ARIYOR"
   *   Kablajcı bir konektörü ÜRETİCİYLE değil GÖVDE BİÇİMİ + BAĞLAMIYLA
   *   hatırlar: "yuvarlak askeri olan", "D şeklinde olan", "kıvırmalı plastik
   *   gövde", "koaksiyel". Kategoriler bu hatırlama biçimini izler. Üreticiye
   *   göre bölmek (Amphenol / TE / Molex) işe yaramazdı: aynı gövde tipini
   *   birden çok üretici yapar ve kullanıcı çoğu zaman üreticiyi bilmez.
   *
   * NEDEN "askeri dairesel" ile "endüstriyel dairesel" AYRI
   *   İkisi aynı biçimde görünür ama BİRBİRİNE TAKILMAZ ve bambaşka
   *   şartnamelere tabidir (kalifikasyon, kabuk boyutu tabloları, kontak
   *   sistemi). Aynı grupta yan yana listelemek, karışma riskini artırır —
   *   bu araçta karışmanın bedeli yanlış sipariş edilmiş bir konektördür.
   *
   * NEDEN PCB MONTAJ KATEGORİLERİ YOK
   *   Bu bir KABLO DEMETİ aracıdır. Referans taksonomideki backplane, kart
   *   kenarı (card edge), FFC/FPC, bellek soketleri, entegre soketleri,
   *   jumper/shunt ve turret board sınıfları kabloya SONLANDIRILMAZ; karta
   *   lehimlenir. Kütüphaneye alınsalardı, konektör seçme listesini demette
   *   hiç kullanılamayacak kayıtlarla şişirir ve yukarıdaki "bulamayınca
   *   yeniden ekler" sorununu büyütürlerdi. Kapsam dışı bırakılmaları
   *   eksiklik değil, bilinçli sınırdır.
   *   Tek istisna 'header': kart üstü header'ın KABLO UCU kıvırmalı karşılığı
   *   (IDC / soket gövde) demetin parçasıdır ve o yüzden kategori var.
   *
   * KİMLİKLER DEĞİŞTİRİLEMEZ
   *   Arayüz (ui/library.js) gruplamayı BU kimliklerle yapar. Bir kimliğin
   *   yeniden adlandırılması hata vermez — sessizce BOŞ bir grup üretir ve o
   *   gruptaki kayıtlar listeden düşer. Kimlik eklenebilir, DEĞİŞTİRİLEMEZ.
   *   tests/libdata-connectors-test.js bu listeyi birebir bekçiliyor. */
  const CATEGORIES = [
    { id: 'circular-mil', tr: 'Dairesel — Askeri / Havacılık', note: 'MIL-DTL-38999, 5015, 26482, 83723, 8STA, Mighty Mouse' },
    { id: 'circular-ind', tr: 'Dairesel — Endüstriyel', note: 'M12, M8, push-pull (LEMO), 7/8"' },
    { id: 'dsub', tr: 'D-Sub ve D-Şekilli', note: 'D-Sub, Micro-D, Nano-D, kombine-D' },
    { id: 'rect-crimp', tr: 'Dikdörtgen — Kıvırmalı Gövde', note: 'Deutsch, Molex, JST, TE, Datamate, Gecko' },
    { id: 'heavy-duty', tr: 'Ağır Hizmet', note: 'Harting Han ve benzeri muhafazalı pano/makine bağlantıları' },
    { id: 'rf-coax', tr: 'Koaksiyel / RF', note: 'BNC, SMA, TNC, N, MCX, twinax' },
    { id: 'power', tr: 'Güç', note: 'Powerpole, bıçak tipi, IEC şebeke, barel, sigorta' },
    { id: 'data', tr: 'Veri / Ağ', note: 'RJ45, RJ11, USB, HDMI, fiber' },
    { id: 'terminal-block', tr: 'Klemens ve Bağlantı Blokları', note: 'Vidalı, yaylı, baryer, fişli klemensler' },
    { id: 'junction', tr: 'Terminal Bağlantı Sistemleri', note: 'MIL junction modülleri (dağıtım / çoğullama)' },
    { id: 'audio', tr: 'Ses / Ölçüm', note: 'XLR, jak, banana fiş, krokodil klips' },
    { id: 'header', tr: 'Kart Üstü Header / IDC', note: 'Kablo ucu kıvırmalı / IDC karşılıkları' },
    /* FİBER OPTİK — sonradan eklendi.
     *
     * Bu kategori ilk listede YOKTU ve dışarıda üretilen 475 kayıtlık
     * kütüphanenin 20 fiber kaydı bu yüzden içe aktarmada reddedildi. Sebep
     * kayıtların yanlışlığı değil, kategori listesinin iki ayrı yerde iki ayrı
     * biçimde yazılmış olmasıydı (bir yerde 'header', ötekinde 'fiber').
     *
     * Fiber optik kablaja GİRER: askerî demetler MIL-PRF-28876, M29504 terminus
     * ve ARINC 801 bağlantılarıyla fiber taşır. Kapsam dışı bırakılan şey PCB
     * montaj konektörleridir, fiber değil. */
    { id: 'fiber', tr: 'Fiber Optik', note: 'MIL-PRF-28876, M29504 terminus, ARINC 801 — demet içinde fiber' }
  ];

  const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

  const BUILTIN = [
    {
      id: 'd38999-3-plug', name: 'MIL-DTL-38999 Seri III Fiş', family: 'MIL-DTL-38999 III', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon / Souriau', partPattern: 'D38999/26W__ __',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      /* insertFamily: pin düzeni tablosunun anahtarı (bkz. data/inserts.js).
       * D38999 Seri I–IV MIL-STD-1560 düzenlerini kullanır; bu, şartnamenin
       * kendi tanımıdır. Diğer dairesel aileler (26482 -> MIL-STD-1669,
       * 5015 -> MIL-STD-1651) BAŞKA düzen tablolarına dayandığı için onlara
       * bilerek yazılmamıştır. */
      insertFamily: '38999',
      shell: { present: true, style: 'MIL-DTL-38999 Seri III', material: 'Alüminyum', finish: 'Zeytin yeşili kadmiyum (W)', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'emi-band',
      commonPinCounts: [3, 6, 8, 10, 13, 19, 26, 37, 55, 66, 128],
      source: 'https://www.amphenol-aerospace.com/resources/literature/download/38999-catalog',
      note: 'Seri III, üç ağızlı dişli bağlantı. Desen sipariş numarası değildir; gövde, düzen, kontak ve anahtarlama kodları tamamlanmalıdır.'
    },
    {
      id: 'd38999-3-recep', name: 'MIL-DTL-38999 Seri III Priz', family: 'MIL-DTL-38999 III', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon / Souriau', partPattern: 'D38999/24W__ __',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      insertFamily: '38999',
      shell: { present: true, style: 'MIL-DTL-38999 Seri III', material: 'Alüminyum', finish: 'Zeytin yeşili kadmiyum (W)', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [3, 6, 8, 10, 13, 19, 26, 37, 55, 66, 128],
      source: 'https://www.amphenol-aerospace.com/resources/literature/download/38999-catalog',
      note: 'D38999/24 panel somunuyla sabitlenen prizdir; kare flanşlı tip D38999/20 ailesidir. Tam sipariş kodu ayrıca belirlenmelidir.'
    },
    {
      id: 'd38999-1-plug', name: 'MIL-DTL-38999 Seri I Fiş', family: 'MIL-DTL-38999 I', category: 'circular-mil',
      manufacturer: 'Amphenol / Glenair', partPattern: 'MS27467__-__P_',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      insertFamily: '38999',
      shell: { present: true, style: 'MIL-DTL-38999 Seri I', material: 'Alüminyum', finish: 'Kadmiyum (W)', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'straight',
      commonPinCounts: [3, 6, 10, 19, 26, 37],
      source: 'https://www.amphenol-aerospace.com/blog/amphenol-connector-reference-guide-volume-2',
      note: 'Seri I bayonet bağlantılı fiş; MS27467. D38999/20, Seri III duvar prizidir ve bu fişin sipariş numarası değildir.'
    },
    {
      id: 'm26482-plug', name: 'MIL-DTL-26482 Seri 2 Fiş', family: 'MIL-DTL-26482', category: 'circular-mil',
      manufacturer: 'Amphenol / Souriau', partPattern: 'MS3476L__-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'MIL-DTL-26482', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'straight',
      commonPinCounts: [3, 6, 10, 14, 19, 26, 37], note: 'Bayonet kilitli'
    },
    {
      id: 'm5015-plug', name: 'MIL-DTL-5015 Fiş', family: 'MIL-DTL-5015', category: 'circular-mil',
      manufacturer: 'Amphenol', partPattern: 'MS3106__-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'MIL-DTL-5015', material: 'Alüminyum', finish: 'Olive Drab', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'angle90', defaultBackshell: 'strain-relief',
      commonPinCounts: [3, 4, 6, 10, 14, 19, 32, 37], note: 'Ağır hizmet, vida kilitli'
    },
    {
      id: 'glenair-mm-plug', name: 'Glenair Serisi 80 Mighty Mouse Fiş', family: 'Mighty Mouse', category: 'circular-mil',
      manufacturer: 'Glenair', partPattern: '801-007-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Mighty Mouse', material: 'Alüminyum', finish: 'Siyah Zn-Ni', keying: 'N', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'emi-shrink',
      commonPinCounts: [2, 3, 4, 6, 7, 9, 12, 19], note: 'Minyatür dairesel, hafif'
    },
    {
      id: 'glenair-mm-recep', name: 'Glenair Serisi 80 Mighty Mouse Priz', family: 'Mighty Mouse', category: 'circular-mil',
      manufacturer: 'Glenair', partPattern: '801-001-__',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      shell: { present: true, style: 'Mighty Mouse', material: 'Alüminyum', finish: 'Siyah Zn-Ni', keying: 'N', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 6, 7, 9, 12, 19], note: ''
    },
    {
      id: 'souriau-8sta', name: 'Souriau 8STA Serisi', family: '8STA', category: 'circular-mil',
      manufacturer: 'Souriau (Eaton)', partPattern: '8STA6__-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: '8STA', material: 'Kompozit', finish: 'Siyah', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'straight',
      commonPinCounts: [3, 6, 10, 19, 26], note: 'Hafif dairesel, kompozit gövde'
    },
    {
      id: 'amphenol-2m', name: 'Amphenol 2M Minyatür Dairesel', family: '2M', category: 'circular-mil',
      manufacturer: 'Amphenol', partPattern: '2M801-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: '2M', material: 'Alüminyum', finish: 'Nikel', keying: 'N', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'straight',
      commonPinCounts: [2, 3, 4, 6, 7, 10, 13, 19], note: ''
    },
    {
      id: 'dsub-9', name: 'D-Sub 9 Pin (DE-9)', family: 'D-Sub', category: 'dsub',
      manufacturer: 'Amphenol / Harwin / Positronic', partPattern: 'DE-9',
      symbol: 'dsub', faceLayout: 'dsub', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'D-Sub metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'straight',
      commonPinCounts: [9], fixedPinCount: 9, note: '2 sıra (5+4)'
    },
    {
      id: 'dsub-15', name: 'D-Sub 15 Pin (DA-15)', family: 'D-Sub', category: 'dsub',
      manufacturer: 'Amphenol / Harwin / Positronic', partPattern: 'DA-15',
      symbol: 'dsub', faceLayout: 'dsub', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'D-Sub metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'straight',
      commonPinCounts: [15], fixedPinCount: 15, note: '2 sıra (8+7)'
    },
    {
      id: 'dsub-25', name: 'D-Sub 25 Pin (DB-25)', family: 'D-Sub', category: 'dsub',
      manufacturer: 'Amphenol / Positronic', partPattern: 'DB-25',
      symbol: 'dsub', faceLayout: 'dsub', gender: 'socket', mountType: 'plug',
      shell: { present: true, style: 'D-Sub metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'straight',
      commonPinCounts: [25], fixedPinCount: 25, note: '2 sıra (13+12)'
    },
    {
      id: 'dsub-37', name: 'D-Sub 37 Pin (DC-37)', family: 'D-Sub', category: 'dsub',
      manufacturer: 'Amphenol / Positronic', partPattern: 'DC-37',
      symbol: 'dsub', faceLayout: 'dsub', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'D-Sub metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'straight',
      commonPinCounts: [37], fixedPinCount: 37, note: '2 sıra (19+18)'
    },
    {
      id: 'dsub-hd15', name: 'D-Sub HD 15 Pin (VGA)', family: 'D-Sub HD', category: 'dsub',
      manufacturer: 'Amphenol', partPattern: 'DE-15HD',
      symbol: 'dsub', faceLayout: 'dsub3', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'D-Sub metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'straight',
      commonPinCounts: [15], fixedPinCount: 15, note: '3 sıra yüksek yoğunluk (5+5+5)'
    },
    {
      id: 'microd-m83513', name: 'Micro-D MIL-DTL-83513', family: 'Micro-D', category: 'dsub',
      manufacturer: 'Glenair / Harwin / Ulti-Mate', partPattern: 'M83513/__-__',
      symbol: 'micro-d', faceLayout: 'microd', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Micro-D metal kabuk', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'heatshrink', defaultBackshell: 'emi-shrink',
      commonPinCounts: [9, 15, 21, 25, 31, 37, 51, 100], note: 'Yüksek yoğunluk, hafif, 1.27 mm adım'
    },
    {
      id: 'harwin-datamate', name: 'Harwin Datamate M80', family: 'Datamate', category: 'rect-crimp',
      manufacturer: 'Harwin', partPattern: 'M80-___',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'pin', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 4, 6, 8, 10, 12, 16, 20, 26, 34], note: '2 mm adım, kilitli'
    },
    {
      id: 'harwin-gecko', name: 'Harwin Gecko G125', family: 'Gecko', category: 'rect-crimp',
      manufacturer: 'Harwin', partPattern: 'G125-___',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'pin', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [6, 10, 12, 16, 20, 26, 34, 50], note: '1.25 mm adım, minyatür'
    },
    {
      id: 'deutsch-dt', name: 'Deutsch DT Serisi', family: 'Deutsch DT', category: 'rect-crimp',
      manufacturer: 'TE Connectivity (Deutsch)', partPattern: 'DT06-__S',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 6, 8, 12], note: 'Sızdırmaz (IP67), arazi aracı'
    },
    {
      id: 'deutsch-dtm', name: 'Deutsch DTM Serisi', family: 'Deutsch DTM', category: 'rect-crimp',
      manufacturer: 'TE Connectivity (Deutsch)', partPattern: 'DTM06-__S',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 6, 8, 12], note: 'Minyatür sızdırmaz'
    },
    {
      id: 'molex-microfit', name: 'Molex Micro-Fit 3.0', family: 'Micro-Fit', category: 'rect-crimp',
      manufacturer: 'Molex', partPattern: '43025-____',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'pin', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 4, 6, 8, 10, 12, 16, 20, 24], note: '3 mm adım'
    },
    {
      id: 'jst-sm', name: 'JST SM Serisi', family: 'JST SM', category: 'rect-crimp',
      manufacturer: 'JST', partPattern: 'SMR-__V-B',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 5, 6, 8, 10], note: '2.5 mm adım'
    },
    {
      id: 'header-2x5', name: 'IDC / Pin Header (2 Sıra)', family: 'Header', category: 'header',
      manufacturer: 'Genel', partPattern: '2.54mm __x__',
      symbol: 'header', faceLayout: 'header', gender: 'pin', mountType: 'header',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'zigzag' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [6, 10, 14, 16, 20, 26, 34, 40], note: '2.54 mm adım, kart üstü'
    },
    {
      id: 'bnc', name: 'BNC Koaksiyel', family: 'Koaksiyel', category: 'rf-coax',
      manufacturer: 'Amphenol / Radiall', partPattern: '31-___',
      symbol: 'bnc', faceLayout: 'coax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'BNC gövde', material: 'Pirinç', finish: 'Nikel', keying: 'bayonet', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      defaultBoot: 'heatshrink', defaultBackshell: 'none',
      commonPinCounts: [1], fixedPinCount: 1, note: '50 Ω / 75 Ω, DC-4 GHz'
    },
    {
      id: 'tnc', name: 'TNC Koaksiyel', family: 'Koaksiyel', category: 'rf-coax',
      manufacturer: 'Amphenol / Huber+Suhner', partPattern: '__-TNC-__',
      symbol: 'sma', faceLayout: 'coax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'TNC gövde', material: 'Pirinç', finish: 'Nikel', keying: 'vidalı', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      defaultBoot: 'heatshrink', defaultBackshell: 'none',
      commonPinCounts: [1], fixedPinCount: 1, note: 'Vidalı, titreşim dayanımlı, DC-11 GHz'
    },
    {
      id: 'sma', name: 'SMA Koaksiyel', family: 'Koaksiyel', category: 'rf-coax',
      manufacturer: 'Radiall / Huber+Suhner', partPattern: 'R125___',
      symbol: 'sma', faceLayout: 'coax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'SMA gövde', material: 'Paslanmaz', finish: 'Pasivasyon', keying: 'vidalı', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      defaultBoot: 'heatshrink', defaultBackshell: 'none',
      commonPinCounts: [1], fixedPinCount: 1, note: 'DC-18 GHz'
    },
    /* ================= SİVİL / TİCARİ UYGULAMALAR =================
     * Endüstriyel otomasyon, bilişim, ses-görüntü ve pano içi bağlantılarda
     * kullanılan konektörler. Parça numarası deseni verilen yerlerde desen
     * geneldir; nihai sipariş numarası üretici kataloğundan doğrulanmalıdır. */

    /* --- USB --- */
    {
      id: 'usb-a', name: 'USB Tip A', family: 'USB', category: 'data',
      manufacturer: 'Genel (Amphenol / Molex / TE)', partPattern: 'USB-A',
      symbol: 'usb-a', faceLayout: 'usb', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'USB metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'yönlü', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [4], fixedPinCount: 4,
      note: 'USB 2.0 Tip A — 1:VBUS, 2:D−, 3:D+, 4:GND'
    },
    {
      id: 'usb-b', name: 'USB Tip B', family: 'USB', category: 'data',
      manufacturer: 'Genel (Amphenol / Molex / TE)', partPattern: 'USB-B',
      symbol: 'usb-b', faceLayout: 'usbb', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'USB metal kabuk', material: 'Çelik', finish: 'Nikel', keying: 'yönlü', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [4], fixedPinCount: 4,
      note: 'Yazıcı / cihaz tarafı kare gövde'
    },
    {
      id: 'usb-micro-b', name: 'USB Micro-B', family: 'USB', category: 'data',
      manufacturer: 'Genel', partPattern: 'USB-MicroB',
      symbol: 'usb-micro', faceLayout: 'usb', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Micro-USB kabuk', material: 'Çelik', finish: 'Nikel', keying: 'yönlü', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [5], fixedPinCount: 5,
      note: '1:VBUS, 2:D−, 3:D+, 4:ID, 5:GND'
    },
    {
      id: 'usb-mini-b', name: 'USB Mini-B', family: 'USB', category: 'data',
      manufacturer: 'Genel', partPattern: 'USB-MiniB',
      symbol: 'usb-mini', faceLayout: 'usb', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Mini-USB kabuk', material: 'Çelik', finish: 'Nikel', keying: 'yönlü', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [5], fixedPinCount: 5, note: ''
    },
    {
      id: 'usb-c', name: 'USB Tip C', family: 'USB', category: 'data',
      manufacturer: 'Genel (Amphenol / JAE / Molex)', partPattern: 'USB-C',
      symbol: 'usb-c', faceLayout: 'usbc', gender: 'herm', mountType: 'plug',
      shell: { present: true, style: 'USB-C kabuk', material: 'Paslanmaz', finish: '—', keying: 'çift yönlü', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['A1','A2','A3','A4','A5','A6','A7','A8','A9','A10','A11','A12','B1','B2','B3','B4','B5','B6','B7','B8','B9','B10','B11','B12'] },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [24], fixedPinCount: 24,
      note: 'Çift yönlü; A ve B sıraları 180° dönüşte eşlenir'
    },

    /* --- Ağ / haberleşme --- */
    {
      id: 'rj45', name: 'RJ45 (8P8C)', family: 'Modüler Jak', category: 'data',
      manufacturer: 'Genel (Panduit / TE / Hirose)', partPattern: '8P8C',
      symbol: 'rj45', faceLayout: 'rj', gender: 'pin', mountType: 'plug',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [8], fixedPinCount: 8,
      note: 'Ethernet / Cat5e-Cat6. Ekranlı (STP) tipte gövde topraklanır'
    },
    {
      id: 'rj45-stp', name: 'RJ45 Ekranlı (STP)', family: 'Modüler Jak', category: 'data',
      manufacturer: 'Genel', partPattern: '8P8C-STP',
      symbol: 'rj45', faceLayout: 'rj', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Metal kaplı jak', material: 'Çinko alaşım', finish: 'Nikel', keying: 'kilit dili', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [8], fixedPinCount: 8, note: ''
    },
    {
      id: 'rj11', name: 'RJ11 / RJ12 (6P4C-6P6C)', family: 'Modüler Jak', category: 'data',
      manufacturer: 'Genel', partPattern: '6P_C',
      symbol: 'rj11', faceLayout: 'rj', gender: 'pin', mountType: 'plug',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [4, 6], note: 'Telefon / seri haberleşme'
    },

    /* --- Klemens (terminal blok) --- */
    {
      id: 'klemens-vidali', name: 'DIN Ray Vidalı Klemens', family: 'Klemens', category: 'terminal-block',
      manufacturer: 'Phoenix Contact / Weidmüller / WAGO', partPattern: 'UT __ / SAK __',
      symbol: 'terminal-block', faceLayout: 'row', gender: 'herm', mountType: 'receptacle',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [1, 2, 4, 8, 12],
      note: 'DIN 35 ray montajlı geçit klemensi; uçlar yüksük (ferrule) ile hazırlanır'
    },
    {
      id: 'klemens-yayli', name: 'Yaylı / Geçmeli (Push-in) Klemens', family: 'Klemens', category: 'terminal-block',
      manufacturer: 'Phoenix Contact / WAGO / Weidmüller', partPattern: 'PT __ / 221-__',
      symbol: 'terminal-block-spring', faceLayout: 'row', gender: 'herm', mountType: 'receptacle',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [1, 2, 3, 4, 5, 8],
      note: 'Vidasız yaylı bağlantı; tek telde doğrudan, çok telli telde yüksük gerekir'
    },
    {
      id: 'klemens-topraklama', name: 'Topraklama Klemensi (DIN Ray)', family: 'Klemens', category: 'terminal-block',
      manufacturer: 'Phoenix Contact / Weidmüller', partPattern: 'USLKG __',
      symbol: 'terminal-block', faceLayout: 'row', gender: 'herm', mountType: 'receptacle',
      shell: { present: true, style: 'Ray üzerinden topraklama', material: 'Çelik', finish: '—', keying: '—', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [1, 2], note: 'Sarı/yeşil gövde; DIN rayı üzerinden şaseye bağlanır'
    },
    {
      id: 'klemens-pcb', name: 'PCB Vidalı Klemens (5.08 mm)', family: 'Klemens', category: 'terminal-block',
      manufacturer: 'Phoenix Contact / Degson', partPattern: 'MKDS __ / 5.08',
      symbol: 'terminal-block', faceLayout: 'row', gender: 'herm', mountType: 'header',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 5, 6, 8, 10, 12], note: 'Kart üstü vidalı terminal'
    },
    {
      id: 'klemens-fisli', name: 'Fişli Klemens (Pluggable / Combicon)', family: 'Klemens', category: 'terminal-block',
      manufacturer: 'Phoenix Contact / Weidmüller', partPattern: 'MC 1,5/__-ST-3,5',
      symbol: 'terminal-block-plug', faceLayout: 'row', gender: 'socket', mountType: 'plug',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 5, 6, 8, 10, 12],
      note: 'Sökülebilir fiş + kart üstü priz; saha kablolaması fiş tarafında yapılır'
    },
    {
      id: 'klemens-baryer', name: 'Baryer Tipi Klemens (Barrier Strip)', family: 'Klemens', category: 'terminal-block',
      manufacturer: 'Genel', partPattern: 'Barrier __P',
      symbol: 'barrier-strip', faceLayout: 'row', gender: 'herm', mountType: 'receptacle',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 6, 8, 12],
      note: 'Halka veya çatal uç (ring / spade) ile vidalanır'
    },

    /* --- Endüstriyel sensör / aktüatör --- */
    {
      id: 'm12-a', name: 'M12 A-Kodlu Sensör Konektörü', family: 'M12', category: 'circular-ind',
      manufacturer: 'Phoenix Contact / Turck / Binder', partPattern: 'M12-A-__P',
      symbol: 'm12', faceLayout: 'ring-center', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'M12 vidalı kabuk', material: 'Pirinç', finish: 'Nikel', keying: 'A', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [3, 4, 5, 8], note: 'Sensör / aktüatör; IP67 vidalı kilit'
    },
    {
      id: 'm12-d', name: 'M12 D-Kodlu (Endüstriyel Ethernet)', family: 'M12', category: 'circular-ind',
      manufacturer: 'Phoenix Contact / Turck', partPattern: 'M12-D-4P',
      symbol: 'm12', faceLayout: 'ring', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'M12 vidalı kabuk', material: 'Pirinç', finish: 'Nikel', keying: 'D', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [4], fixedPinCount: 4, note: '100 Mbit/s endüstriyel Ethernet'
    },
    {
      id: 'm8', name: 'M8 Sensör Konektörü', family: 'M8', category: 'circular-ind',
      manufacturer: 'Binder / Phoenix Contact', partPattern: 'M8-__P',
      symbol: 'm12', faceLayout: 'ring-center', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'M8 vidalı kabuk', material: 'Pirinç', finish: 'Nikel', keying: 'A', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [3, 4], note: 'Dar alan sensör bağlantısı'
    },
    {
      id: 'harting-han', name: 'Harting Han Modüler (Ağır Hizmet)', family: 'Han', category: 'heavy-duty',
      manufacturer: 'Harting', partPattern: 'Han __E',
      symbol: 'heavy-duty', faceLayout: 'grid', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Han metal muhafaza', material: 'Alüminyum döküm', finish: 'Toz boya', keying: 'muhafaza kilidi', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'strain-relief',
      commonPinCounts: [6, 10, 16, 24, 32], note: 'Pano / makine arası ağır hizmet bağlantısı'
    },

    /* --- Şebeke gücü ve ses --- */
    {
      id: 'iec-c13', name: 'IEC 60320 C13 / C14 Şebeke', family: 'IEC Güç', category: 'power',
      manufacturer: 'Schurter / Bulgin', partPattern: 'C13 / C14',
      symbol: 'iec-power', faceLayout: 'row', gender: 'socket', mountType: 'plug',
      shell: { present: true, style: 'Topraklı gövde', material: 'Termoplastik', finish: '—', keying: 'yönlü', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['L', 'N', 'PE'] },
      defaultBoot: 'molded', defaultBackshell: 'none',
      commonPinCounts: [3], fixedPinCount: 3, note: 'Cihaz giriş soketi (10 A / 250 V)'
    },
    {
      id: 'xlr3', name: 'XLR 3 Pin', family: 'XLR', category: 'audio',
      manufacturer: 'Neutrik / Amphenol', partPattern: 'NC3M__ / NC3F__',
      symbol: 'xlr', faceLayout: 'ring', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'XLR metal kabuk', material: 'Çinko alaşım', finish: 'Nikel', keying: 'kilit mandalı', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'molded', defaultBackshell: 'strain-relief',
      commonPinCounts: [3], fixedPinCount: 3, note: '1:ekran, 2:sıcak(+), 3:soğuk(−)'
    },
    {
      id: 'xlr-multi', name: 'XLR 4 / 5 Pin', family: 'XLR', category: 'audio',
      manufacturer: 'Neutrik / Amphenol', partPattern: 'NC__M__',
      symbol: 'xlr', faceLayout: 'ring', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'XLR metal kabuk', material: 'Çinko alaşım', finish: 'Nikel', keying: 'kilit mandalı', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'molded', defaultBackshell: 'strain-relief',
      commonPinCounts: [4, 5], note: 'Aydınlatma (DMX) ve interkom uygulamaları'
    },
    {
      id: 'jack-trs', name: 'Jak 6.35 mm / 3.5 mm (TRS)', family: 'Jak', category: 'audio',
      manufacturer: 'Neutrik / Switchcraft', partPattern: 'NP__ / TRS',
      symbol: 'jack-trs', faceLayout: 'row', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Metal gövde', material: 'Pirinç', finish: 'Nikel', keying: '—', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['T', 'R', 'S'] },
      defaultBoot: 'molded', defaultBackshell: 'strain-relief',
      commonPinCounts: [2, 3], note: 'T:uç, R:halka, S:gövde'
    },

    /* --- Güç dağıtımı --- */
    {
      id: 'anderson-pp', name: 'Anderson Powerpole', family: 'Powerpole', category: 'power',
      manufacturer: 'Anderson Power Products', partPattern: 'PP15 / PP30 / PP45',
      symbol: 'powerpole', faceLayout: 'row', gender: 'herm', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'custom', customLabels: ['+', '−'] },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2], fixedPinCount: 2,
      note: 'Hermafrodit güç konektörü; kutuplar renkle ayrılır (kırmızı/siyah)'
    },
    {
      id: 'blade-fuse-holder', name: 'Bıçak Sigorta Yuvası (ATO / ATC)', family: 'Sigorta', category: 'power',
      manufacturer: 'Littelfuse / Bussmann', partPattern: 'ATO / ATC',
      symbol: 'fuse-holder', faceLayout: 'row', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2], fixedPinCount: 2, note: 'Hat üstü sigorta yuvası'
    },

    /* ================= MIL-DTL-38999 — EKSİK SERİLER =========================
     *
     * NEDEN BURADA: Seri I ve III dosyada zaten vardı; Seri II ve IV yoktu ve
     * Seri I'in PRİZ karşılığı da eksikti (karşılık üretimi ters cinsiyetli
     * kayıt bulamayınca "doğrulanmamış" tarife düşüyordu).
     *
     * NEDEN insertFamily YAZILDI: Dört serinin DE aynı MIL-STD-1560 insert
     * düzenlerini kullandığı şartnamenin kendi tanımıdır; data/inserts.js
     * FAMILIES kaydı bunu açıkça söyler. Çıkarım değil, alıntıdır.
     *
     * NEDEN PARÇA NUMARASI DESENİ GENEL BIRAKILDI: D38999 parça numarasında
     * SERİYİ ve GÖVDE STİLİNİ (fiş / duvar prizi / panel somunlu priz / kutu
     * prizi) belirleyen şey slash-sheet numarasıdır. Hangi slash numarasının
     * hangi seri+stil çiftine karşılık geldiğini kesin bilmediğimiz için o
     * hane UYDURULMADI; desen boş bırakıldı ve doğrulama notta istendi.
     * Yanlış bir slash numarası, doğru görünen ama hiç eşleşmeyen bir konektör
     * sipariş ettirir — boşluk bundan iyidir. */
    {
      id: 'd38999-1-recep', name: 'MIL-DTL-38999 Seri I Priz', family: 'MIL-DTL-38999 I', category: 'circular-mil',
      manufacturer: 'Amphenol / Glenair', partPattern: 'MS27466__-__S_',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      insertFamily: '38999',
      shell: { present: true, style: 'MIL-DTL-38999 Seri I', material: 'Alüminyum', finish: 'Kadmiyum (W)', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [3, 6, 10, 19, 26, 37],
      note: 'Seri I fişin panel montaj karşılığı. Slash-sheet numarası (gövde stili) ve ' +
        'kontak cinsiyeti parça numarasından DOĞRULANMALIDIR.'
    },
    {
      id: 'd38999-2-plug', name: 'MIL-DTL-38999 Seri II Fiş', family: 'MIL-DTL-38999 II', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon / Glenair', partPattern: 'D38999/__ __',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      insertFamily: '38999',
      shell: { present: true, style: 'MIL-DTL-38999 Seri II', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'straight',
      commonPinCounts: [3, 6, 10, 19, 26, 37],
      note: 'Bayonet kilitli, ALÇAK PROFİL seri (Seri I\'in kısa flanşlı türevi). ' +
        'Slash-sheet numarası ve kontak cinsiyeti üretici kataloğundan DOĞRULANMALIDIR.'
    },
    {
      id: 'd38999-2-recep', name: 'MIL-DTL-38999 Seri II Priz', family: 'MIL-DTL-38999 II', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon / Glenair', partPattern: 'D38999/__ __',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      insertFamily: '38999',
      shell: { present: true, style: 'MIL-DTL-38999 Seri II', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [3, 6, 10, 19, 26, 37],
      note: 'Alçak profil panel prizi. Slash-sheet numarası ve kontak cinsiyeti DOĞRULANMALIDIR.'
    },
    {
      id: 'd38999-4-plug', name: 'MIL-DTL-38999 Seri IV Fiş', family: 'MIL-DTL-38999 IV', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon', partPattern: 'D38999/__ __',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      insertFamily: '38999',
      shell: { present: true, style: 'MIL-DTL-38999 Seri IV', material: 'Alüminyum', finish: 'Kadmiyum/Nikel', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'emi-band',
      commonPinCounts: [3, 6, 10, 19, 26, 37],
      note: 'Breech-lock (çeyrek tur mandal) kilitli seri — dar alanda hızlı takma/çıkarma. ' +
        'Slash-sheet numarası ve kontak cinsiyeti DOĞRULANMALIDIR.'
    },
    {
      id: 'd38999-4-recep', name: 'MIL-DTL-38999 Seri IV Priz', family: 'MIL-DTL-38999 IV', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon', partPattern: 'D38999/__ __',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      insertFamily: '38999',
      shell: { present: true, style: 'MIL-DTL-38999 Seri IV', material: 'Alüminyum', finish: 'Kadmiyum/Nikel', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [3, 6, 10, 19, 26, 37],
      note: 'Breech-lock panel prizi. Slash-sheet numarası ve kontak cinsiyeti DOĞRULANMALIDIR.'
    },

    /* ================= MIL-DTL-5015 — GÖVDE STİLLERİ =========================
     *
     * MIL-DTL-5015 (eski MIL-C-5015) ağır hizmet dairesel konektör şartnamesidir.
     * Aynı insert düzeni FARKLI GÖVDE STİLLERİYLE sipariş edilir ve stil MS
     * numarasında saklıdır. Dosyada yalnızca düz fiş (MS3106) vardı; priz
     * tarafı hiç yoktu, dolayısıyla karşılık üretimi çalışmıyordu.
     *
     * Gövde stilleri (yaygın olarak yayımlanmış eşleme):
     *   MS3100 duvar montaj priz · MS3101 kablo bağlantı prizi
     *   MS3102 kutu montaj priz  · MS3106 düz fiş · MS3108 90° açılı fiş
     *
     * NEDEN insertFamily YOK: 5015 pin düzenleri MIL-STD-1651'e dayanır,
     * data/inserts.js'teki tablolara DEĞİL. Yanlış tabloya bağlamak pin
     * boyutu denetimini sessizce yanlış çalıştırırdı (bkz. dosya başındaki
     * 38999 yorumu — bu karar bilinçlidir).
     *
     * NEDEN gender BİR VARSAYIM: 5015'te kontak cinsiyeti parça numarasının
     * SONUNDAKİ P (pim) / S (soket) harfiyle seçilir; gövde stili belirlemez.
     * Kayıttaki değer yaygın kullanımdır, kural değildir — notta yazılıdır. */
    {
      id: 'm5015-ms3100', name: 'MIL-DTL-5015 MS3100 Duvar Montaj Priz', family: 'MIL-DTL-5015', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon', partPattern: 'MS3100__-__-__',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      shell: { present: true, style: 'MIL-DTL-5015 MS3100', material: 'Alüminyum', finish: 'Olive Drab', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [3, 4, 6, 10, 14, 19, 32, 37],
      note: 'Duvar/panel montaj prizi. Kontak cinsiyeti P/S harfiyle seçilir — kayıttaki ' +
        'soket varsayımdır. Kabuk boyutu ve insert düzeni MIL-STD-1651\'den DOĞRULANMALIDIR.'
    },
    {
      id: 'm5015-ms3101', name: 'MIL-DTL-5015 MS3101 Kablo Bağlantı Prizi', family: 'MIL-DTL-5015', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon', partPattern: 'MS3101__-__-__',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'inline',
      shell: { present: true, style: 'MIL-DTL-5015 MS3101', material: 'Alüminyum', finish: 'Olive Drab', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'straight', defaultBackshell: 'strain-relief',
      commonPinCounts: [3, 4, 6, 10, 14, 19, 32, 37],
      note: 'Kablo ucuna monte edilen (hat üstü) priz. Kontak cinsiyeti P/S harfiyle seçilir. ' +
        'Kabuk boyutu ve insert düzeni DOĞRULANMALIDIR.'
    },
    {
      id: 'm5015-ms3102', name: 'MIL-DTL-5015 MS3102 Kutu Montaj Priz', family: 'MIL-DTL-5015', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon', partPattern: 'MS3102__-__-__',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      shell: { present: true, style: 'MIL-DTL-5015 MS3102', material: 'Alüminyum', finish: 'Olive Drab', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [3, 4, 6, 10, 14, 19, 32, 37],
      note: 'Kutu/şasi montaj prizi (MS3106 düz fişin en yaygın karşılığı). Kontak cinsiyeti ' +
        'P/S harfiyle seçilir. Kabuk boyutu ve insert düzeni DOĞRULANMALIDIR.'
    },
    {
      id: 'm5015-ms3108', name: 'MIL-DTL-5015 MS3108 90° Açılı Fiş', family: 'MIL-DTL-5015', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon', partPattern: 'MS3108__-__-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'MIL-DTL-5015 MS3108', material: 'Alüminyum', finish: 'Olive Drab', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'angle90', defaultBackshell: 'strain-relief',
      commonPinCounts: [3, 4, 6, 10, 14, 19, 32, 37],
      note: 'Dik açılı gövdeli fiş — kablo çıkışı 90°. Kontak cinsiyeti P/S harfiyle seçilir. ' +
        'Kabuk boyutu ve insert düzeni DOĞRULANMALIDIR.'
    },

    /* ================= MIL-DTL-26482 — SERİ 1 ve SERİ 2 PRİZ =================
     *
     * MIL-DTL-26482 bayonet kilitli, çevresel korumalı minyatür dairesel
     * ailedir. İKİ SERİSİ birbirinin yerine geçmez:
     *   Seri 1 — lehimli (MS3110 grubu) veya kıvırmalı (MS3120 grubu) kontak
     *   Seri 2 — yalnızca çıkarılabilir kıvırmalı kontak (MS3470 grubu)
     * Dosyada yalnızca Seri 2 FİŞ vardı. Seriler AYRI `family` altında tutulur;
     * aksi halde karşılık üretimi Seri 1 fişe Seri 2 priz önerebilirdi.
     *
     * NEDEN insertFamily YOK: 26482 düzenleri MIL-STD-1669'a dayanır (bkz.
     * dosya başındaki gerekçe).
     *
     * PARÇA NUMARASI UYARISI: slash numarası GÖVDE STİLİNİ belirler ve montaj
     * tipine göre değişir; buradaki numaralar EN YAYGIN stil varsayımıdır ve
     * notta açıkça doğrulanması istenmiştir. */
    {
      id: 'm26482-recep', name: 'MIL-DTL-26482 Seri 2 Priz', family: 'MIL-DTL-26482', category: 'circular-mil',
      manufacturer: 'Amphenol / Souriau', partPattern: 'MS3470L__-__',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      shell: { present: true, style: 'MIL-DTL-26482 Seri 2', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [3, 6, 10, 14, 19, 26, 37],
      note: 'Seri 2 fişin (MS3476) panel karşılığı. Gövde stili MS3470 / MS3474 / MS3475 ' +
        'arasında montaj tipine göre değişir — slash numarası DOĞRULANMALIDIR.'
    },
    {
      id: 'm26482-1-plug', name: 'MIL-DTL-26482 Seri 1 Fiş', family: 'MIL-DTL-26482 Seri 1', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon', partPattern: 'MS3126__-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'MIL-DTL-26482 Seri 1', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'straight',
      commonPinCounts: [3, 6, 10, 14, 19, 26, 37],
      note: 'Seri 1, KIVIRMALI kontak (MS3120 grubu). Lehimli karşılığı MS3110 grubudur. ' +
        'Buradaki 3126 düz fiş varsayımıdır; gövde stili slash numarası DOĞRULANMALIDIR.'
    },
    {
      id: 'm26482-1-recep', name: 'MIL-DTL-26482 Seri 1 Priz', family: 'MIL-DTL-26482 Seri 1', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon', partPattern: 'MS3122__-__',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      shell: { present: true, style: 'MIL-DTL-26482 Seri 1', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [3, 6, 10, 14, 19, 26, 37],
      note: 'Seri 1, kıvırmalı kontaklı priz. Gövde stili slash numarası (MS3120…MS3126 ' +
        'arasında montaj tipine göre) DOĞRULANMALIDIR.'
    },

    /* ================= MIL-DTL-83723 Seri III ===============================
     * Vidalı kilitli, çevresel korumalı askeri dairesel aile. 38999 Seri III
     * ile aynı kullanım alanını paylaşır ama AYRI bir şartnamedir ve pin
     * düzenleri farklıdır — bu yüzden insertFamily YAZILMAMIŞTIR.
     * Seri I ve II bu dosyaya EKLENMEDİ: aralarındaki gövde/kilit farkı
     * hakkında güvenilir bilgi olmadan kayıt üretmek yanlış sipariş doğurur. */
    {
      id: 'm83723-3-plug', name: 'MIL-DTL-83723 Seri III Fiş', family: 'MIL-DTL-83723 III', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon / Glenair', partPattern: 'M83723/__-__',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'MIL-DTL-83723 Seri III', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-cw' },
      defaultBoot: 'straight', defaultBackshell: 'emi-band',
      commonPinCounts: [3, 6, 10, 19, 26, 37],
      note: 'Vidalı kilit, çevresel koruma. Slash-sheet numarası (gövde stili), kabuk boyutu ' +
        've insert düzeni üretici kataloğundan DOĞRULANMALIDIR. Pin düzeni 38999 ile ' +
        'AYNI DEĞİLDİR; insert tablosuna bilerek bağlanmamıştır.'
    },
    {
      id: 'm83723-3-recep', name: 'MIL-DTL-83723 Seri III Priz', family: 'MIL-DTL-83723 III', category: 'circular-mil',
      manufacturer: 'Amphenol / ITT Cannon / Glenair', partPattern: 'M83723/__-__',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      shell: { present: true, style: 'MIL-DTL-83723 Seri III', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [3, 6, 10, 19, 26, 37],
      note: 'Panel montaj priz. Slash-sheet numarası, kabuk boyutu ve insert düzeni DOĞRULANMALIDIR.'
    },

    /* ================= SOURIAU 8STA — PRİZ KARŞILIĞI ========================
     * Dosyada yalnızca fiş (8STA6) vardı; karşılık üretimi ters cinsiyetli
     * kayıt bulamıyordu. Gövde stili hanesi montaj tipine göre değişir. */
    {
      id: 'souriau-8sta-recep', name: 'Souriau 8STA Serisi Priz', family: '8STA', category: 'circular-mil',
      manufacturer: 'Souriau (Eaton)', partPattern: '8STA0__-__',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      shell: { present: true, style: '8STA', material: 'Kompozit', finish: 'Siyah', keying: 'N', groundable: true },
      numbering: { scheme: 'alphaMil', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [3, 6, 10, 19, 26],
      note: 'Fişin (8STA6) panel karşılığı. Gövde stili hanesi montaj tipine göre değişir — ' +
        'tam parça numarası üretici kataloğundan DOĞRULANMALIDIR.'
    },

    /* ================= ASKERİ DİKDÖRTGEN / YÜKSEK YOĞUNLUK ==================
     *
     * MIL-DTL-24308  — askeri D-subminyatür (DE/DA/DB/DC/DD kabuk boyutları)
     * MIL-DTL-83513  — Micro-D, 1.27 mm adım
     * MIL-DTL-32139  — Nano-D, 0.635 mm adım
     *
     * NEDEN insertFamily YAZILDI: bu üç ailenin pin düzenleri data/inserts.js
     * içinde 'dsub', 'microd' ve 'nanod' anahtarlarıyla ZATEN tutuluyor
     * (bkz. inserts.js FAMILIES). Yani başka bir standardın tablosuna
     * bağlanmıyor, kendi tablosuna bağlanıyor. */
    {
      id: 'm24308-plug', name: 'MIL-DTL-24308 D-Sub (Erkek)', family: 'MIL-DTL-24308', category: 'dsub',
      manufacturer: 'Amphenol / Glenair / Positronic', partPattern: 'M24308/__-__',
      symbol: 'dsub', faceLayout: 'dsub', gender: 'pin', mountType: 'plug',
      insertFamily: 'dsub',
      shell: { present: true, style: 'D-Sub askeri kabuk', material: 'Çelik', finish: 'Kadmiyum/Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'heatshrink', defaultBackshell: 'emi-shrink',
      commonPinCounts: [9, 15, 25, 37, 50],
      note: 'Ticari D-Sub\'ın askeri şartnameli karşılığı. Slash-sheet numarası kabuk boyutunu, ' +
        'kontak cinsiyetini ve sonlandırma tipini birlikte belirler — DOĞRULANMALIDIR.'
    },
    {
      id: 'm24308-recep', name: 'MIL-DTL-24308 D-Sub (Dişi)', family: 'MIL-DTL-24308', category: 'dsub',
      manufacturer: 'Amphenol / Glenair / Positronic', partPattern: 'M24308/__-__',
      symbol: 'dsub', faceLayout: 'dsub', gender: 'socket', mountType: 'receptacle',
      insertFamily: 'dsub',
      shell: { present: true, style: 'D-Sub askeri kabuk', material: 'Çelik', finish: 'Kadmiyum/Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'heatshrink', defaultBackshell: 'emi-shrink',
      commonPinCounts: [9, 15, 25, 37, 50],
      note: 'Erkek kaydın karşılığı. Slash-sheet numarası DOĞRULANMALIDIR.'
    },
    {
      id: 'microd-m83513-socket', name: 'Micro-D MIL-DTL-83513 (Dişi)', family: 'Micro-D', category: 'dsub',
      manufacturer: 'Glenair / Harwin / Ulti-Mate', partPattern: 'M83513/__-__',
      symbol: 'micro-d', faceLayout: 'microd', gender: 'socket', mountType: 'receptacle',
      insertFamily: 'microd',
      shell: { present: true, style: 'Micro-D metal kabuk', material: 'Alüminyum', finish: 'Kadmiyum', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'heatshrink', defaultBackshell: 'emi-shrink',
      commonPinCounts: [9, 15, 21, 25, 31, 37, 51, 100],
      note: 'Mevcut erkek Micro-D kaydının karşılığı. Slash-sheet numarası kontak cinsiyetini ' +
        've sonlandırma tipini (tel çıkışlı / PCB) belirler — DOĞRULANMALIDIR.'
    },
    {
      id: 'nanod-m32139-plug', name: 'Nano-D MIL-DTL-32139 (Erkek)', family: 'Nano-D', category: 'dsub',
      manufacturer: 'Glenair / Omnetics / Harwin', partPattern: 'M32139/__-__',
      symbol: 'micro-d', faceLayout: 'microd', gender: 'pin', mountType: 'plug',
      insertFamily: 'nanod',
      shell: { present: true, style: 'Nano-D metal kabuk', material: 'Alüminyum', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'heatshrink', defaultBackshell: 'emi-shrink',
      commonPinCounts: [9, 15, 21, 25, 31, 37, 51],
      note: '0.635 mm adım, 2 sıra — Micro-D\'nin yarısı boyutta. ÇİZİM UYARISI: yüz düzeni ' +
        'olarak Micro-D (microd) kullanılıyor; adım farkı ölçekli çizimde temsili kalır. ' +
        'Slash-sheet numarası DOĞRULANMALIDIR.'
    },
    {
      id: 'nanod-m32139-recep', name: 'Nano-D MIL-DTL-32139 (Dişi)', family: 'Nano-D', category: 'dsub',
      manufacturer: 'Glenair / Omnetics / Harwin', partPattern: 'M32139/__-__',
      symbol: 'micro-d', faceLayout: 'microd', gender: 'socket', mountType: 'receptacle',
      insertFamily: 'nanod',
      shell: { present: true, style: 'Nano-D metal kabuk', material: 'Alüminyum', finish: 'Nikel', keying: 'D-shape', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'heatshrink', defaultBackshell: 'emi-shrink',
      commonPinCounts: [9, 15, 21, 25, 31, 37, 51],
      note: 'Erkek Nano-D kaydının karşılığı. Slash-sheet numarası DOĞRULANMALIDIR.'
    },

    /* ================= LEMO PUSH-PULL (B SERİSİ) ============================
     * Kilit bilezikli (push-pull) dairesel konektör. Kod sistemi üreticinin
     * kendi şemasıdır: ilk üç harf gövde tipini verir — FGG düz fiş,
     * EGG panel prizi. Ardından seri (0B/1B/2B…), kontak sayısı ve kontak
     * düzeni gelir. Bu haneler kayıtta BOŞ bırakıldı. */
    {
      id: 'lemo-b-fgg', name: 'LEMO B Serisi Push-Pull Fiş (FGG)', family: 'LEMO B', category: 'circular-ind',
      manufacturer: 'LEMO', partPattern: 'FGG.__.___.___',
      symbol: 'circular-plug', faceLayout: 'circular', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'LEMO B push-pull', material: 'Pirinç', finish: 'Krom', keying: 'kırmızı hizalama noktası', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-cw' },
      defaultBoot: 'molded', defaultBackshell: 'strain-relief',
      commonPinCounts: [2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16],
      note: 'Push-pull kilit; el aleti gerektirmez. Seri (0B/1B/2B), kontak sayısı ve kontak ' +
        'düzeni kodu üretici kataloğundan DOĞRULANMALIDIR. Akım/gerilim değerleri kontak ' +
        'çapına göre değişir ve burada VERİLMEMİŞTİR.'
    },
    {
      id: 'lemo-b-egg', name: 'LEMO B Serisi Push-Pull Priz (EGG)', family: 'LEMO B', category: 'circular-ind',
      manufacturer: 'LEMO', partPattern: 'EGG.__.___.___',
      symbol: 'circular-receptacle', faceLayout: 'circular', gender: 'socket', mountType: 'receptacle',
      shell: { present: true, style: 'LEMO B push-pull', material: 'Pirinç', finish: 'Krom', keying: 'kırmızı hizalama noktası', groundable: true },
      numbering: { scheme: 'numeric', order: 'ring-ccw' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16],
      note: 'FGG fişin panel karşılığı. Seri ve kontak düzeni kodu DOĞRULANMALIDIR.'
    },

    /* ================= DEUTSCH DT AİLESİ — KARŞILIKLAR ve DTP ===============
     *
     * DT kod sistemi: DT04 = PRİZ (receptacle) gövdesi, DT06 = FİŞ (plug)
     * gövdesi; sondaki P kıvırmalı PİM, S kıvırmalı SOKET kontak demektir.
     * Dosyada yalnızca fiş (…06-__S) kayıtları vardı; priz karşılıkları
     * eksikti. DTP, DT'nin büyük kontaklı (yüksek akım) türevidir.
     *
     * Akım değerleri BİLEREK yazılmamıştır: DT/DTM/DTP akım kapasitesi kontak
     * boyutuna ve kablo kesitine göre değişir, gövdenin özelliği değildir. */
    /* DT (Deutsch DT06 fişinin DT04 PRİZ karşılığı) BİLEREK EKLENMEDİ — BEKLEYEN KARAR
     *
     *   Örnek proje (core/demo.js) J3 konektörünü 'deutsch-dt' kaydına bağlar ve
     *   bu kaydı, "kütüphanede karşılığı TANIMLI OLMAYAN aile" örneği olarak
     *   kullanır: karşılık üretimi confirmed=false döner, malzeme listesine
     *   "doğrulanmalı" uyarısı düşer ve tests/teststd-test.js bu davranışı
     *   iki ayrı testte bekçiler.
     *
     *   DT04-__P kaydını eklemek teknik olarak DOĞRUDUR (DT04 gerçekten DT06'nın
     *   priz karşılığıdır) ama örnek projenin ANLAMINI sessizce değiştirir:
     *   J3'ün BOM satırı "doğrulanmalı" uyarısını kaybeder. Bu, veri kararı
     *   değil ÜRÜN kararıdır ve bu dosyanın tek başına vereceği bir karar
     *   değildir. Kayıt, örnek projenin hangi konektörü "karşılığı yok" örneği
     *   olarak kullanacağına karar verildikten sonra eklenmelidir.
     *
     *   DTM ve DTP prizleri örnek projede kullanılmadığı için eklenmiştir. */
    {
      id: 'deutsch-dtm-recep', name: 'Deutsch DTM Serisi Priz', family: 'Deutsch DTM', category: 'rect-crimp',
      manufacturer: 'TE Connectivity (Deutsch)', partPattern: 'DTM04-__P',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'pin', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 6, 8, 12],
      note: 'DTM06 fişin karşılığı. Kama kilidi ayrı parça numarasıdır ve malzeme listesine ' +
        'elle GİRİLMELİDİR. Kontak parça numarası DOĞRULANMALIDIR.'
    },
    {
      id: 'deutsch-dtp-plug', name: 'Deutsch DTP Serisi Fiş', family: 'Deutsch DTP', category: 'rect-crimp',
      manufacturer: 'TE Connectivity (Deutsch)', partPattern: 'DTP06-__S',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 4],
      note: 'DT ailesinin BÜYÜK kontaklı türevi — yüksek akım hatları için. Akım kapasitesi ' +
        'kontak ve kablo kesitine bağlıdır, burada VERİLMEMİŞTİR; kıvırma çizelgesi için ' +
        'kontak parça numarası ayrıca girilmelidir.'
    },
    {
      id: 'deutsch-dtp-recep', name: 'Deutsch DTP Serisi Priz', family: 'Deutsch DTP', category: 'rect-crimp',
      manufacturer: 'TE Connectivity (Deutsch)', partPattern: 'DTP04-__P',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'pin', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 4],
      note: 'DTP06 fişin karşılığı. Kama kilidi ayrı parça numarasıdır ve malzeme listesine ' +
        'elle GİRİLMELİDİR. Akım kapasitesi kontak ve kablo kesitine bağlıdır, burada ' +
        'VERİLMEMİŞTİR.'
    },

    /* ================= TİCARİ KART/KABLO KONEKTÖRLERİ =======================
     * Adım (pitch) ölçüleri üreticinin yayımladığı KESİN değerlerdir ve
     * yazılmıştır. Akım/gerilim değerleri kontak ve kablo kesitine bağlı
     * olduğu için YAZILMAMIŞTIR. */
    {
      id: 'molex-minifit-jr', name: 'Molex Mini-Fit Jr. (4.2 mm)', family: 'Mini-Fit Jr.', category: 'rect-crimp',
      manufacturer: 'Molex', partPattern: '39-01-____',
      symbol: 'rect-housing', faceLayout: 'grid', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24],
      note: '4.2 mm adım, çift sıra güç konektörü. Gövde parça numarası yol sayısına göre ' +
        'değişir; kontaklar (kıvırma terminalleri) AYRI sipariş edilir ve akım kapasitesini ' +
        'onlar belirler — DOĞRULANMALIDIR.'
    },
    {
      id: 'jst-xh', name: 'JST XH Serisi (2.5 mm)', family: 'JST XH', category: 'rect-crimp',
      manufacturer: 'JST', partPattern: 'XHP-__',
      symbol: 'rect-housing', faceLayout: 'row', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 20],
      source: 'https://www.jst-mfg.com/product/pdf/eng/eXH.pdf', sourceCheckedAt: '2026-11-20',
      checkedFields: ['commonPinCounts'], note: '2.5 mm adım, tek sıra. Kontak (SXH-001T-P0.6 vb.) ve kart üstü header ayrı ' +
        'parça numaralarıdır; kesin numaralar üretici kataloğundan DOĞRULANMALIDIR.'
    },
    {
      id: 'jst-ph', name: 'JST PH Serisi (2.0 mm)', family: 'JST PH', category: 'rect-crimp',
      manufacturer: 'JST', partPattern: 'PHR-__',
      symbol: 'rect-housing', faceLayout: 'row', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
      source: 'https://www.jst-mfg.com/product/pdf/eng/ePH.pdf', sourceCheckedAt: '2026-11-20',
      checkedFields: ['commonPinCounts'], note: '2.0 mm adım, tek sıra. Kontak ve header parça numaraları ayrıdır — DOĞRULANMALIDIR.'
    },
    {
      id: 'jst-vh', name: 'JST VH Serisi (3.96 mm)', family: 'JST VH', category: 'rect-crimp',
      manufacturer: 'JST', partPattern: 'VHR-__N',
      symbol: 'rect-housing', faceLayout: 'row', gender: 'socket', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      source: 'https://www.jst-mfg.com/product/pdf/eng/eVH.pdf', sourceCheckedAt: '2026-11-20',
      checkedFields: ['commonPinCounts'], note: '3.96 mm adım — JST\'nin güç serisi. Akım kapasitesi kontak ve kablo kesitine ' +
        'bağlıdır, burada VERİLMEMİŞTİR.'
    },

    /* ================= EKSİK KONEKTÖR TİPLERİ ===============================
     *
     * NEDEN BU KAYITLAR — "AİLE" DEĞİL "TİP" BOŞLUĞU
     *   Aşağıdakiler yeni bir marka ya da aynı ailenin bir varyantı değildir;
     *   her biri kütüphanede HİÇ KARŞILIĞI OLMAYAN bir konektör TİPİNİ açar.
     *   Ölçüt şuydu: kategori kategori tarandığında o tipte tek bir kayıt bile
     *   yoksa boşluktur; aynı tipin altıncı markasını eklemek boşluk kapatmaz,
     *   yalnızca listeyi uzatır (bkz. CATEGORIES yorumundaki "bulamayınca
     *   yeniden ekler" sorunu — uzun liste o sorunu BÜYÜTÜR).
     *
     * NEDEN BAZILARI EKLENMEDİ
     *   HDMI / DVI / DisplayPort ve kombine-D (karma kontaklı D-Sub) da eksik
     *   TİPLERDİR, ama ikisi de kendi GÖVDE BİÇİMİNİ gerektirir ve o sembol
     *   HSymbols.SYMBOLS içinde yok. Var olan bir sembole bağlamak, çizimde
     *   ve imalat belgesinde BAŞKA bir parça göstermek demektir. Sembol
     *   eklemek bu dosyanın işi değildir; kayıtlar sembol açılınca eklenir.
     *
     * PARÇA NUMARALARI: hepsi desendir. Bu tiplerin sipariş numarası kabuk
     * boyutu, kontak düzeni ve montaj biçiminin ÇARPIMIDIR; tek bir tam
     * numara yazmak kullanıcıyı yanlış parçaya götürür. */

    /* --- Terminal bağlantı sistemi (hiç kaydı yoktu: 'junction' boştu) --- */
    {
      id: 'm81714-junction-module', name: 'MIL-DTL-81714 Terminal Bağlantı Modülü',
      family: 'MIL-DTL-81714', category: 'junction',
      manufacturer: 'Amphenol / Glenair / TE (Deutsch)', partPattern: 'M81714/__-__',
      symbol: 'terminal-block', faceLayout: 'row', gender: 'socket', mountType: 'receptacle',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [2, 3, 4, 6, 8, 12, 16],
      note: 'Demet içinde bir hattı çoğaltmak / dağıtmak için kullanılan, ÇIKARILABİLİR ' +
        'kıvırmalı kontak taşıyan bağlantı modülü — klemensin askeri, titreşim dayanımlı ' +
        'karşılığıdır. Modülün İKİ YÜZÜ de kablo ucuna kıvrılmış kontak kabul eder; ' +
        'kayıttaki cinsiyet yaygın kullanımdır, kural değildir ve DOĞRULANMALIDIR. ' +
        'Slash-sheet numarası pin sayısını, kontak boyutunu ve raya oturma biçimini ' +
        'birlikte belirler. Modülün oturduğu ray / bağlantı kutusu AYRI parça numarasıdır ' +
        've malzeme listesine elle GİRİLMELİDİR.'
    },

    /* --- Twinax / triax (koaksiyelde yalnız TEK iletkenli tipler vardı) ---
     * Sembol ve yüz düzeni (HSymbols 'twinax'/'triax', HFace 'twinax') çizim
     * katmanında ZATEN hazırdı; kütüphanede karşılığı olmadığı için hiç
     * kullanılamıyordu. */
    {
      id: 'twinax-databus', name: 'Twinaks (Twinax) Veri Yolu Konektörü',
      family: 'Twinax', category: 'rf-coax',
      manufacturer: 'Amphenol / Trompeter / Glenair', partPattern: '__-TWINAX-__',
      symbol: 'twinax', faceLayout: 'twinax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Twinax gövde', material: 'Pirinç', finish: 'Nikel', keying: 'bayonet / vidalı', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['A', 'B'] },
      defaultBoot: 'heatshrink', defaultBackshell: 'none',
      commonPinCounts: [2], fixedPinCount: 2,
      note: 'İki iletkenli ekranlı (dengeli çift) koaksiyel konektör — MIL-STD-1553 veri ' +
        'yolu ve benzeri diferansiyel hatlarda kullanılır. Ekran KABUK üzerinden ' +
        'sonlandırılır, ayrı pin tüketmez. Empedans sınıfı ve kilit biçimi (bayonet / ' +
        'vidalı) seriye göre değişir ve burada VERİLMEMİŞTİR. Karşılık ve tam parça ' +
        'numarası üretici kataloğundan DOĞRULANMALIDIR.'
    },
    {
      id: 'triax-instrument', name: 'Triaks (Triax) Konektör',
      family: 'Triax', category: 'rf-coax',
      manufacturer: 'Amphenol / Trompeter / LEMO', partPattern: '__-TRIAX-__',
      symbol: 'triax', faceLayout: 'twinax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Triax gövde', material: 'Pirinç', finish: 'Nikel', keying: 'bayonet / vidalı', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C', 'IS'] },
      defaultBoot: 'heatshrink', defaultBackshell: 'none',
      commonPinCounts: [2], fixedPinCount: 2,
      note: 'Merkez iletken + İÇ EKRAN + dış ekrandan oluşan üç katmanlı koaksiyel konektör; ' +
        'iç ekran sinyal dönüşü, dış ekran gövde/şase koruması olarak AYRI tutulur — ' +
        'gürültüye duyarlı ölçüm ve enstrümantasyon hatlarında bu ayrım işin özüdür. ' +
        'Kayıtta iki pin tanımlıdır: merkez (C) ve iç ekran (IS); dış ekran kabuk ' +
        'üzerinden sonlandırılır. ÇİZİM UYARISI: yüz düzeni olarak twinax kullanılıyor — ' +
        'iki kontak eş merkezli değil YAN YANA çizilir, ölçekli çizimde temsili kalır. ' +
        'Empedans ve tam parça numarası üretici kataloğundan DOĞRULANMALIDIR.'
    },
    {
      id: 'rf-adapter-between-series', name: 'Seri Arası RF Adaptörü (Between Series)',
      family: 'RF Adaptör', category: 'rf-coax',
      manufacturer: 'Amphenol / Radiall / Huber+Suhner', partPattern: '__ - __ seri arası adaptör',
      symbol: 'coax', faceLayout: 'coax', gender: 'socket', mountType: 'inline',
      shell: { present: true, style: 'RF adaptör gövdesi', material: 'Pirinç', finish: 'Nikel', keying: '—', groundable: true },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      defaultBoot: 'none', defaultBackshell: 'none',
      commonPinCounts: [1], fixedPinCount: 1,
      note: 'İki FARKLI RF serisini (ör. BNC ile SMA) birbirine bağlayan, kabloya ' +
        'sonlandırılmayan geçiş parçası; demette panel geçişi ve ölçüm noktalarında ' +
        'kullanılır. MODEL UYARISI: parçanın iki ucu ayrı seri ve çoğu zaman ayrı ' +
        'cinsiyettedir; bu şemada tek bir cinsiyet alanı olduğu için kayıttaki değer ' +
        'YALNIZCA bir ucu temsil eder — her iki ucun serisi ve cinsiyeti malzeme ' +
        'listesine elle GİRİLMELİDİR. Empedans (50 Ω / 75 Ω) iki uçta da AYNI olmalıdır ' +
        've DOĞRULANMALIDIR; karışık empedans hattı sessizce bozar.'
    },

    /* --- Güç: barel ve bıçak tipi (yalnız Powerpole / IEC / sigorta vardı) --- */
    {
      id: 'barrel-dc', name: 'Barel Tipi DC Güç Konektörü',
      family: 'Barel Güç', category: 'power',
      manufacturer: 'Switchcraft / CUI / Kycon', partPattern: 'Barel __ x __ mm',
      symbol: 'coax', faceLayout: 'coax', gender: 'pin', mountType: 'plug',
      shell: { present: true, style: 'Dış bilezik (dönüş yolu)', material: 'Pirinç', finish: 'Nikel', keying: '—', groundable: false },
      numbering: { scheme: 'custom', customLabels: ['C'] },
      defaultBoot: 'molded', defaultBackshell: 'strain-relief',
      commonPinCounts: [1], fixedPinCount: 1,
      note: 'Merkez pim + dış bilezikten oluşan DC güç fişi. Ölçüsü dış çap x iç çap ' +
        '(ör. 5,5 x 2,1 mm) çiftiyle anılır ve bu çift DOĞRULANMALIDIR: yakın ölçüler ' +
        'birbirine gevşek oturur, bağlantı ilk anda çalışır ve sahada titreşimle kesilir. ' +
        'KUTUPLULUK VERİLMEMİŞTİR — merkezin artı olması yaygındır ama kural değildir, ' +
        'cihaz etiketinden doğrulanmalıdır. Dış bilezik akım taşıyan DÖNÜŞ yoludur, EMI ' +
        'ekranı değildir; kayıtta groundable bu yüzden false\'tur.'
    },
    {
      id: 'anderson-sb', name: 'Bıçak Tipi Güç Konektörü (Anderson SB)',
      family: 'Anderson SB', category: 'power',
      manufacturer: 'Anderson Power Products', partPattern: 'SB__',
      symbol: 'powerpole', faceLayout: 'row', gender: 'herm', mountType: 'inline',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'custom', customLabels: ['+', '−'] },
      defaultBoot: 'none', defaultBackshell: 'strain-relief',
      commonPinCounts: [2], fixedPinCount: 2,
      note: 'Yüksek akımlı BIÇAK kontaklı, cinsiyetsiz (hermafrodit) güç konektörü — akü, ' +
        'çekiş gücü ve jeneratör hatlarında kullanılır; Powerpole\'un büyük akım sınıfındaki ' +
        'karşılığıdır. SB\'den sonraki sayı akım sınıfını gösterir ve kablo kesitiyle ' +
        'BİRLİKTE seçilir — DOĞRULANMALIDIR. Gövde RENGİ bir anahtarlamadır: farklı renkli ' +
        'gövdeler mekanik olarak birbirine takılmaz ve gerilim ayrımı bu yolla yapılır; ' +
        'renk projeye göre GİRİLMELİDİR. Kontaklar (bıçaklar) AYRI parça numarasıdır ve ' +
        'akım kapasitesini gövde değil onlar belirler.'
    },

    /* --- Veri: fiber optik (elektriksel veri tipleri vardı, fiber yoktu) --- */
    {
      id: 'fiber-optic-term', name: 'Fiber Optik Konektör (ST / SC / LC)',
      family: 'Fiber Optik', category: 'data',
      manufacturer: 'Amphenol / Glenair / Radiall', partPattern: 'Fiber __-__',
      symbol: 'coax', faceLayout: 'single', gender: 'pin', mountType: 'plug',
      shell: { present: false, groundable: false },
      numbering: { scheme: 'custom', customLabels: ['F1'] },
      defaultBoot: 'molded', defaultBackshell: 'strain-relief',
      commonPinCounts: [1], fixedPinCount: 1,
      note: 'Tek damarlı fiber sonlandırma (ST / SC / LC / MT ferrül aileleri). Demet fiber ' +
        'taşıyabildiği için tip kütüphaneye alınmıştır. ÇİZİM UYARISI: fibere özgü SEMBOL ' +
        'YOKTUR; kayıt koaksiyel gövde sembolüne bağlanmıştır ve çizimde temsili kalır. ' +
        'Fiber tipi (tek modlu / çok modlu), çekirdek çapı, uç cilası (PC / UPC / APC) ve ' +
        'ekleme kaybı parçadan parçaya değişir ve burada VERİLMEMİŞTİR. Askeri demette ' +
        'fiber çoğunlukla dairesel gövde içine yerleştirilen TERMİNİ olarak taşınır — o ' +
        'durumda gövde kaydı ayrıca seçilmeli, bu kayıt tek başına kullanılmamalıdır. ' +
        'Tam parça numarası üretici kataloğundan DOĞRULANMALIDIR.'
    },

    /* --- Raf & panel modüler (dikdörtgen ailede hiç yoktu) ---
     * HFace 'rack-panel' düzeni ve HSymbols 'rack-panel' sembolü de bu kayıt
     * açılana kadar kütüphaneden erişilemiyordu. */
    {
      id: 'arinc600-rack-panel', name: 'ARINC 600 Raf & Panel Modüler Konektör',
      family: 'ARINC 600', category: 'rect-crimp',
      manufacturer: 'Amphenol / ITT Cannon / Radiall', partPattern: 'ARINC 600 __-__',
      symbol: 'rack-panel', faceLayout: 'rack-panel', gender: 'socket', mountType: 'plug',
      shell: { present: true, style: 'ARINC 600 dikdörtgen kabuk', material: 'Alüminyum', finish: 'Nikel', keying: 'kılavuz pim', groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'none', defaultBackshell: 'strain-relief',
      commonPinCounts: [],
      note: 'Aviyonik kutusu (LRU) ile demet arasındaki dikdörtgen, kılavuz pimli modüler ' +
        'konektör; kabuk boyutu 1 / 2 / 3 olarak anılır ve içine takılan MODÜLLER (sinyal, ' +
        'güç, koaksiyel, fiber) ayrı ayrı seçilir. TİPİK KAVİTE SAYISI VERİLMEMİŞTİR: sayı ' +
        'gövdenin değil, seçilen modül düzeninin özelliğidir ve şartnameden ' +
        'DOĞRULANMALIDIR. Modüller ve kontaklar AYRI parça numaralarıdır, malzeme listesine ' +
        'elle GİRİLMELİDİR. Aynı sınıfın Avrupa askeri karşılığı EN 4165\'tir; modül ' +
        'düzeni farklı olduğu için AYRI kayıt olarak eklenmemiştir.'
    }
  ];

  /* EHSİM STOK NUMARASI — YERLEŞİK KAYITLARDA HER ZAMAN BOŞ
   *
   * NEDEN ALAN VAR: `applyToConnector` bu değeri doğrudan konektöre taşır ve
   * oradan core/derive.js malzeme listesine "EHSİM Stok No" sütunu olarak
   * yazar. Bir kez kütüphaneye girilen stok numarası böylece her projede
   * kendiliğinden çıkar; parça numarası parçanın özelliğidir, projenin değil.
   *
   * NEDEN DEĞERİ null: EHSİM'in İÇ stok numaraları bu dosyadan bilinemez.
   * core/schema.js'in yazılı duruşu aynıdır: "Varsayılanı BOŞTUR — numara
   * uydurulmaz." Yer tutucu bir numara, malzeme listesine gerçek gibi girer
   * ve yanlış parça sipariş ettirir.
   *
   * NEDEN TEK TEK KAYITLARA YAZILMADI, DÖNGÜYLE VERİLDİ: alanın 80+ kaydın
   * her birinde elle tekrarlanması, yeni kayıt eklerken UNUTULABİLİR olması
   * demektir. Unutulan alan `undefined` olur ve arayüzdeki giriş kutusu
   * sessizce görünmez hale gelir. Döngü, alanın VARLIĞINI garanti eder. */
  BUILTIN.forEach((e) => { if (!('ehsimStockNo' in e)) e.ehsimStockNo = null; });


  /* ================= TERMİNAL KATALOĞU =================
   *
   * Buradaki kayıtlar KONEKTÖR değil, kablo ucuna kıvrılan / geçirilen
   * TERMİNAL parçalarıdır. Terminalin ÇİZİM TİPİ `HSchema.TERMINAL_TYPES`
   * içinde tanımlıdır (sembol + ad); üretici parça numarası ve teknik
   * değerler ise parça kataloğu katmanı olan bu dosyada tutulur.
   * `terminalType` alanı ikisini birbirine bağlar.
   *
   * UYDURMA DEĞER YOK — üreticinin ürün sayfasında yazmayan her alan `null`
   * bırakılır; kaydın notunda doğrulanması gerektiği belirtilir. */
  const TERMINAL_LIBRARY = [
    {
      id: 'hatko-sf1d-63',
      terminalType: 'faston-f-sf1d',
      name: 'SF1D (6.3) — Düz Tip Dişi Faston (Geçmeli) Terminal',
      family: 'Faston / Geçmeli Terminal',
      manufacturer: 'Hatko',
      partNumber: '04006',
      symbol: 'faston-female',
      bladeSize: '6,3 mm',
      /* Üretici ürün sayfasında VERİLMEYEN alanlar — doğrulanana kadar null */
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: null, ratedCurrentA: null, ratedVoltageV: null,
      standard: null, crimpTool: null,
      source: 'https://www.hatko.com/tr/04006',
      note: '6,3 mm bıçak için düz tip dişi (geçmeli) faston terminal. Kablo kesiti (mm²/AWG), ' +
        'malzeme, kaplama, yalıtım durumu, akım/gerilim değerleri ve standart referansı üretici ' +
        'ürün sayfasında verilmemiştir; değerler üretici veri sayfasından doğrulanmalıdır.'
    },

    /* ================= HALKA (RING) TERMİNALLER ==============================
     *
     * MIL-T-7928, kıvırmalı bakır terminal ve eklerin ana şartnamesidir;
     * MS25036 (yalıtımlı) ve MS20659 (yalıtımsız) halka uçlar bu şartnamenin
     * altındaki sayfa numaralarıdır.
     *
     * NEDEN partNumber null: MS numarasının ARDINDAKİ tire numarası kablo
     * kesiti + saplama (stud) çapı çiftini kodlar. O çifti bilmeden yazılacak
     * her tam numara, üretimde YANLIŞ terminal kıvrılması demektir. Standart
     * referansı `standard` alanında verilir, tam numara kullanıcıya bırakılır. */
    {
      id: 'ms25036-ring-ins',
      terminalType: 'ring',
      name: 'MS25036 — Yalıtımlı Kıvırmalı Halka Uç',
      family: 'Halka Terminal (Ring Tongue)',
      manufacturer: null,
      partNumber: null,
      symbol: 'ring-terminal',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: 'Yalıtımlı',
      ratedCurrentA: null, ratedVoltageV: null,
      standard: 'MS25036 (MIL-T-7928)',
      crimpTool: null,
      source: null,
      note: 'Yalıtımlı bakır halka uç. TAM PARÇA NUMARASI YOK: MS25036\'nın tire numarası ' +
        'kablo kesiti ve saplama çapı çiftini kodlar ve standardın tablosundan seçilmelidir. ' +
        'Malzeme, kaplama, akım/gerilim değerleri ve kıvırma aleti (M22520 serisi) ' +
        'doğrulanmalıdır.'
    },
    {
      id: 'ms20659-ring-unins',
      terminalType: 'ring',
      name: 'MS20659 — Yalıtımsız Kıvırmalı Halka Uç',
      family: 'Halka Terminal (Ring Tongue)',
      manufacturer: null,
      partNumber: null,
      symbol: 'ring-terminal',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: 'Yalıtımsız',
      ratedCurrentA: null, ratedVoltageV: null,
      standard: 'MS20659 (MIL-T-7928)',
      crimpTool: null,
      source: null,
      note: 'Yalıtımsız bakır halka uç; kıvırma sonrası ayrıca yalıtım (makaron / ısıyla ' +
        'daralan) gerekir. Tire numarası kablo kesiti + saplama çapı çiftinden seçilir. ' +
        'Malzeme, kaplama ve kıvırma aleti doğrulanmalıdır.'
    },

    /* ================= EK (SPLICE) ELEMANLARI ================================
     * Ek elemanı iki kablo ucunu birleştirir; demet üzerindeki "ek noktası"
     * (HSchema NODE_TYPES -> splice) ile karıştırılmamalıdır — burada tutulan
     * FİZİKSEL PARÇADIR. */
    {
      id: 'm7928-butt-splice',
      terminalType: 'butt',
      name: 'MIL-T-7928 — Kıvırmalı Ek Manşonu (Butt Splice)',
      family: 'Ek Elemanı (Splice)',
      manufacturer: null,
      partNumber: null,
      symbol: 'butt-splice',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: null,
      ratedCurrentA: null, ratedVoltageV: null,
      standard: 'MIL-T-7928',
      crimpTool: null,
      source: null,
      note: 'Kıvırmalı bakır ek manşonu. Yalıtımlı / yalıtımsız türü, kablo kesiti aralığı ' +
        've kıvırma aleti seçilen sayfa numarasına göre değişir — DOĞRULANMALIDIR. ' +
        'Askeri demetlerde ek sayısı ve konumu genellikle çizim notlarıyla sınırlandırılır.'
    },
    {
      id: 'm83519-solder-sleeve',
      terminalType: 'shield-term',
      name: 'MIL-S-83519 — Ekran Sonlandırma Manşonu',
      family: 'Ekran Sonlandırıcı (Shield Terminator)',
      manufacturer: null,
      partNumber: null,
      symbol: 'shield-terminator',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: 'Isıyla daralan, çevresel sızdırmaz',
      ratedCurrentA: null, ratedVoltageV: null,
      standard: 'MIL-S-83519',
      crimpTool: null,
      source: 'https://www.te.com/en/products/wire-protection-and-management/interconnect-devices/soldersleeve-shield-terminators.html',
      note: 'Lehim halkalı ekran sonlandırma manşonu. Boyut, sıcaklık sınıfı ve uygulama koşulları ' +
        'seçilen ürünün üretici veri sayfasından doğrulanır.'
    },
    {
      id: 'env-butt-splice-heatshrink',
      terminalType: 'butt',
      name: 'Isı Büzüşmeli Çevresel Sızdırmaz Ek Manşonu',
      family: 'Ek Elemanı (Splice)',
      manufacturer: null,
      partNumber: null,
      symbol: 'butt-splice',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: 'Isıyla daralan, yapıştırıcı astarlı',
      ratedCurrentA: null, ratedVoltageV: null,
      standard: null,
      crimpTool: null,
      source: null,
      note: 'İç yüzeyi yapıştırıcı astarlı, kıvırma sonrası büzüştürülen sızdırmaz ek. ' +
        'STANDART REFERANSI YOK: bu ürünler çoğunlukla üreticinin kendi serisiyle ' +
        'anılır. Üretici, seri adı, kablo kesiti aralığı ve sıcaklık sınıfı GİRİLMELİDİR.'
    },

    /* ================= YÜKSÜK (FERRULE) =====================================
     * DIN 46228, yüksüklerin ölçü ve renk kodu standardıdır:
     *   Bölüm 1 — yalıtımsız yüksük
     *   Bölüm 4 — yalıtımlı plastik bilezikli yüksük
     * Renk kodu (kesite göre) üreticiden üreticiye DEĞİŞEBİLİR; bu yüzden
     * renk buraya yazılmamıştır. */
    {
      id: 'din46228-4-ferrule-ins',
      terminalType: 'ferrule',
      name: 'DIN 46228-4 — Yalıtımlı Yüksük (Bilezikli)',
      family: 'Yüksük (Ferrule)',
      manufacturer: null,
      partNumber: null,
      symbol: 'ferrule',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: 'Yalıtımlı (plastik bilezik)',
      ratedCurrentA: null, ratedVoltageV: null,
      standard: 'DIN 46228-4',
      crimpTool: null,
      source: null,
      note: 'Çok telli kabloyu klemense bağlamadan önce sonlandırmak için. Kesit (mm²), ' +
        'yüksük boyu, bilezik rengi ve kıvırma aleti profili (kare / altıgen / yamuk) ' +
        'üretici kataloğundan DOĞRULANMALIDIR. Renk kodu üreticiye göre değişebilir.'
    },
    {
      id: 'din46228-1-ferrule-unins',
      terminalType: 'ferrule',
      name: 'DIN 46228-1 — Yalıtımsız Yüksük',
      family: 'Yüksük (Ferrule)',
      manufacturer: null,
      partNumber: null,
      symbol: 'ferrule',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: 'Yalıtımsız',
      ratedCurrentA: null, ratedVoltageV: null,
      standard: 'DIN 46228-1',
      crimpTool: null,
      source: null,
      note: 'Bileziksiz yüksük. Kesit, boy ve kıvırma aleti profili DOĞRULANMALIDIR.'
    },

    /* ================= FASTON / BIÇAK TERMİNALLER ============================
     * Bu kayıtlarda KESİN olarak bilinen tek şey BIÇAK GENİŞLİĞİDİR (6,3 /
     * 4,8 / 2,8 mm) — parçanın adında geçer ve eşleşmeyi o belirler. Geri
     * kalan her değer üreticiye göre değiştiği için null bırakılmıştır. */
    {
      id: 'faston-f-48',
      terminalType: 'faston-f',
      name: 'Dişi Faston Terminal — 4,8 mm Bıçak',
      family: 'Faston / Geçmeli Terminal',
      manufacturer: null,
      partNumber: null,
      symbol: 'faston-female',
      bladeSize: '4,8 mm',
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: null,
      ratedCurrentA: null, ratedVoltageV: null,
      standard: null, crimpTool: null, source: null,
      note: '4,8 mm bıçak genişliği için dişi geçmeli terminal. Yalıtım durumu, kablo kesiti, ' +
        'malzeme/kaplama ve akım değeri üretici veri sayfasından GİRİLMELİDİR.'
    },
    {
      id: 'faston-f-28',
      terminalType: 'faston-f',
      name: 'Dişi Faston Terminal — 2,8 mm Bıçak',
      family: 'Faston / Geçmeli Terminal',
      manufacturer: null,
      partNumber: null,
      symbol: 'faston-female',
      bladeSize: '2,8 mm',
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: null,
      ratedCurrentA: null, ratedVoltageV: null,
      standard: null, crimpTool: null, source: null,
      note: '2,8 mm bıçak genişliği için dişi geçmeli terminal. Diğer tüm değerler üretici ' +
        'veri sayfasından GİRİLMELİDİR.'
    },
    {
      id: 'faston-m-63',
      terminalType: 'faston-m',
      name: 'Erkek Faston (Bıçak) Terminal — 6,3 mm',
      family: 'Faston / Geçmeli Terminal',
      manufacturer: null,
      partNumber: null,
      symbol: 'faston-male',
      bladeSize: '6,3 mm',
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: null,
      ratedCurrentA: null, ratedVoltageV: null,
      standard: null, crimpTool: null, source: null,
      note: '6,3 mm bıçak. Karşılığı aynı bıçak genişliğinde DİŞİ faston olmalıdır — farklı ' +
        'genişlikler geçmez. Diğer değerler üretici veri sayfasından GİRİLMELİDİR.'
    },
    {
      id: 'faston-m-48',
      terminalType: 'faston-m',
      name: 'Erkek Faston (Bıçak) Terminal — 4,8 mm',
      family: 'Faston / Geçmeli Terminal',
      manufacturer: null,
      partNumber: null,
      symbol: 'faston-male',
      bladeSize: '4,8 mm',
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: null,
      ratedCurrentA: null, ratedVoltageV: null,
      standard: null, crimpTool: null, source: null,
      note: '4,8 mm bıçak. Karşılığı aynı genişlikte dişi faston olmalıdır. Diğer değerler ' +
        'üretici veri sayfasından GİRİLMELİDİR.'
    },

    /* ================= ÇATAL / PİM / KAPAK ==================================
     * Bu üç kayıt GENEL ÜRÜN SINIFIDIR; belirli bir standardı veya üreticisi
     * yoktur. Amaçları, ilgili terminal tipine bir katalog kancası açmak ve
     * kullanıcının kendi parça numarasını (ehsimStockNo dahil) girebileceği
     * bir kayıt sunmaktır. Uydurma değer taşımazlar. */
    {
      id: 'spade-terminal-ins',
      terminalType: 'spade',
      name: 'Yalıtımlı Çatal (Spade / Fork) Uç',
      family: 'Çatal Terminal (Spade)',
      manufacturer: null,
      partNumber: null,
      symbol: 'spade-terminal',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: 'Yalıtımlı',
      ratedCurrentA: null, ratedVoltageV: null,
      standard: null, crimpTool: null, source: null,
      note: 'Vidayı tam sökmeden takılabilen açık ağızlı uç; baryer klemens ve vidalı ' +
        'bağlantılarda kullanılır. STANDART REFERANSI GİRİLMEMİŞTİR — bu sınıf için tek bir ' +
        'askeri sayfa numarası doğrulanamadı. Saplama çapı, kablo kesiti, malzeme ve akım ' +
        'değeri üretici veri sayfasından GİRİLMELİDİR.'
    },
    {
      id: 'pin-terminal-ins',
      terminalType: 'pin-term',
      name: 'Yalıtımlı Pim (Pin) Uç',
      family: 'Pim Terminal',
      manufacturer: null,
      partNumber: null,
      symbol: 'pin-terminal',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: 'Yalıtımlı',
      ratedCurrentA: null, ratedVoltageV: null,
      standard: null, crimpTool: null, source: null,
      note: 'Yuvarlak/yassı pim uç; vidalı klemens ve bazı bağlantı bloklarında kullanılır. ' +
        'Kablo kesiti, pim çapı, malzeme ve akım değeri üretici veri sayfasından GİRİLMELİDİR.'
    },
    {
      id: 'heatshrink-end-cap',
      terminalType: 'cap',
      name: 'Isıyla Daralan Yalıtım Kapağı (Uç Kapatma)',
      family: 'Uç Kapatma',
      manufacturer: null,
      partNumber: null,
      symbol: 'heatshrink-cap',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: 'Isıyla daralan, yapıştırıcı astarlı',
      ratedCurrentA: null, ratedVoltageV: null,
      standard: null, crimpTool: null, source: null,
      note: 'Kullanılmayan damar ucunu yalıtmak ve neme kapatmak için. Askeri demetlerde ' +
        'yedek damarların kapatılması genellikle çizim notuyla zorunlu tutulur. Kablo çapı ' +
        'aralığı, daralma oranı ve sıcaklık sınıfı üretici veri sayfasından GİRİLMELİDİR.'
    },

    /* ================= BANANA FİŞ / KROKODİL KLİPS =========================
     *
     * NEDEN KONEKTÖR DEĞİL TERMİNAL KATMANINDA
     *   Referans taksonomide "Banana and Tip" ayrı bir konektör sınıfıdır, ama
     *   BU PROGRAMDA banana fiş ve krokodil klips ZATEN terminal olarak modellenmiş:
     *   HSchema.TERMINAL_TYPES içinde 'banana' ve 'alligator' tipleri ve
     *   HSymbols içinde sembolleri var. Eksik olan tek şey KATALOG kaydıydı —
     *   tip tanımlıydı, seçilebilecek bir parça yoktu.
     *   Aynı parçayı bir de konektör olarak eklemek, kullanıcıya AYNI ŞEYİN
     *   İKİ AYRI KAYDINI gösterirdi ve hangisinin malzeme listesine düştüğü
     *   parçanın nereden seçildiğine bağlı kalırdı. Tek yer, tek kayıt.
     *
     * İKİSİ DE TEK DAMAR SONLANDIRMASIDIR: pinsi, kabuğu, karşılık kaydı
     * yoktur — konektör şemasına zorlamak alanların çoğunu boş bırakırdı. */
    {
      id: 'banana-plug-4mm',
      terminalType: 'banana',
      name: '4 mm Banana Fiş',
      family: 'Ölçüm Ucu',
      manufacturer: null,
      partNumber: null,
      symbol: 'banana-plug',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: null,
      ratedCurrentA: null, ratedVoltageV: null,
      standard: null, crimpTool: null, source: null,
      note: '4 mm pim çaplı ölçüm / test ucu; laboratuvar ve devreye alma kablolarında ' +
        'kullanılır. EMNİYETLİ (dokunma korumalı) tür ile AÇIK pimli tür birbirinin yerine ' +
        'KULLANILMAZ — hangisinin gerektiği kullanım gerilimine göre DOĞRULANMALIDIR. ' +
        'Sonlandırma biçimi (vidalı / lehimli / kıvırmalı), yalıtım durumu, akım ve gerilim ' +
        'değerleri, malzeme ve kaplama üreticiye göre değişir; hiçbiri burada ' +
        'VERİLMEMİŞTİR, üretici veri sayfasından GİRİLMELİDİR.'
    },
    {
      id: 'alligator-clip-test',
      terminalType: 'alligator',
      name: 'Krokodil Klips',
      family: 'Ölçüm Ucu',
      manufacturer: null,
      partNumber: null,
      symbol: 'alligator-clip',
      bladeSize: null,
      awgRange: null, crossSectionMm2: null, material: null, plating: null,
      insulation: null,
      ratedCurrentA: null, ratedVoltageV: null,
      standard: null, crimpTool: null, source: null,
      note: 'Yaylı ağızlı geçici bağlantı ucu; ölçüm, deneme ve devreye alma kablolarında ' +
        'kullanılır. KALICI DEMET BAĞLANTISI DEĞİLDİR — imalat çizimine geçecek bir demette ' +
        'kullanılacaksa gerekçesi çizim notuna yazılmalı ve titreşim dayanımı ' +
        'DOĞRULANMALIDIR. Ağız açıklığı, akım / gerilim değeri, yalıtım kılıfı ve ' +
        'sonlandırma biçimi üreticiye göre değişir ve burada VERİLMEMİŞTİR; üretici veri ' +
        'sayfasından GİRİLMELİDİR.'
    }
  ];

  /* Terminal kayıtlarında da EHSİM stok numarası alanı GARANTİ EDİLİR;
   * gerekçesi BUILTIN döngüsündeki yorumda. Değer HER ZAMAN null: EHSİM'in
   * iç numarasını bu dosya bilemez, uydurulmaz. */
  TERMINAL_LIBRARY.push(...(DOCUMENTED.terminals || []));
  TERMINAL_LIBRARY.forEach((e) => { if (!('ehsimStockNo' in e)) e.ehsimStockNo = null; });

  function findTerminal(id) {
    return effectiveEntries('terminal', TERMINAL_LIBRARY).find((e) => e.id === id) || null;
  }

  /* Bir terminal tipine bağlı katalog kayıtları */
  function terminalsForType(type) {
    return effectiveEntries('terminal', TERMINAL_LIBRARY).filter((e) => e.terminalType === type);
  }

  const TERMINAL_FIELDS = {
    partNumber: '', manufacturer: '', awgRange: '', insulation: '', crimpTool: '',
    studSize: '', ehsimStockNo: '', massG: null, stripLengthMm: null
  };

  function terminalFields(entry) {
    const values = {};
    for (const [key, empty] of Object.entries(TERMINAL_FIELDS)) {
      if (!isFilled(entry[key])) continue;
      if (empty === '') {
        values[key] = String(entry[key]).trim();
      } else {
        const value = Number(entry[key]);
        if (Number.isFinite(value) && value >= 0) values[key] = value;
      }
    }
    return values;
  }

  function applyTerminalFields(term, values) {
    const previous = term.catalogId && findTerminal(term.catalogId);
    const legacy = previous ? terminalFields(previous) : term.catalogId ? null : {};
    const uncertain = [];
    term.catalogFields = HContacts.mergeCatalogFields(term, TERMINAL_FIELDS, values, term.catalogFields, legacy, uncertain);
    return uncertain;
  }

  function applyToTerminal(term, entry, onUncertain) {
    if (!term || !entry) return term;
    const uncertain = applyTerminalFields(term, terminalFields({ ...entry, ehsimStockNo: currentStock(entry) }));
    term.catalogId = entry.id;
    term.libraryUnverified = isUnverified(entry);
    if (isFilled(entry.terminalType)) term.type = entry.terminalType;
    if (uncertain.length) onUncertain?.(uncertain);
    return term;
  }

  function setCatalogPartNumber(item, value) {
    const number = String(value ?? '').trim();
    if (number === String(item.partNumber ?? '').trim()) return false;
    if (item.catalogId) item.catalogReferenceId = item.catalogId;
    delete item.catalogId;
    delete item.catalogFields;
    item.partNumber = number;
    item.libraryUnverified = Boolean(number);
    return true;
  }

  function setTerminalField(term, field, value, onUncertain) {
    if (field !== 'partNumber') {
      HContacts.setManualField(term, field, value, 'catalogFields', !!term.catalogId);
      return true;
    }
    if (String(value ?? '').trim() === String(term.partNumber ?? '').trim()) return false;
    const uncertain = term.catalogId ? applyTerminalFields(term, {}) : [];
    setCatalogPartNumber(term, value);
    if (uncertain.length) onUncertain?.(uncertain);
    return true;
  }

  function catalogPartNumber(entry, kind) {
    if (!entry) return '';
    const pattern = String(entry.partPattern || '').trim();
    const number = String(entry.partNumber || (kind === 'accessory' ? pattern
      : kind === 'cable' && !entry.template && (pattern.startsWith('M17/') || entry.manufacturerExamples?.length === 1)
        ? pattern : '') || '').trim();
    return /_{2,}/.test(number) ? '' : number;
  }

  function accessoryType(entry, kind) {
    if (!entry || !['boot', 'backshell', 'cover'].includes(kind)) return '';
    if (kind === 'cover') return entry.bodyType === 'cover' || (!entry.bodyType && entry.role === 'cover') ? 'cover' : '';
    const parts = String(entry.bodyType || '').split(':');
    const id = entry.bodyType ? (parts.length === 2 && parts[0] === kind ? parts[1] : '')
      : entry.role === kind ? entry.type : '';
    const options = kind === 'boot' ? HSchema.BOOT_TYPES : HSchema.BACKSHELL_TYPES;
    return id !== 'none' && options.some(item => item.id === id) ? id : '';
  }

  function accessoryFit(connector, entry) {
    const normalize = value => {
      const text = String(value ?? '').trim().toUpperCase();
      return /^\d+$/.test(text) ? text.replace(/^0+(?=\d)/, '') : text;
    };
    const shell = normalize(connector?.shell?.size);
    const sizes = Array.isArray(entry?.shellSizes) ? entry.shellSizes
      : String(entry?.shellSize ?? '').split(/[,;/]/);
    const supported = sizes.map(normalize).filter(Boolean);
    if (!shell || !supported.length) return 'unknown';
    return supported.includes(shell) ? 'fit' : 'mismatch';
  }

  function accessoryEntries(kind) {
    const builtIn = window.HBackshells ? HBackshells.CATALOG : [];
    return effectiveEntries('backshell', builtIn).filter(entry => accessoryType(entry, kind));
  }

  function applyToAccessory(accessory, kind, entry, connector) {
    const type = accessoryType(entry, kind);
    if (!accessory || !type || accessoryFit(connector, entry) === 'mismatch') return false;
    accessory.catalogId = entry.id;
    accessory.libraryUnverified = isUnverified(entry);
    if (kind === 'cover') accessory.present = true;
    else accessory.type = type;

    /* Bir ölçü deseni sipariş numarası olarak kullanılamaz. */
    const number = [entry.partNumber, entry.partPattern].find(value => isFilled(value) && !/_{2,}/.test(value));
    if (number) accessory.partNumber = String(number).trim();
    const stock = currentStock(entry);
    if (stock) accessory.ehsimStockNo = stock;
    if ((entry.custom || entry.verified) && isFilled(entry.manufacturer)) accessory.manufacturer = String(entry.manufacturer).trim();
    const mass = Number(entry.massG);
    if (isFilled(entry.massG) && Number.isFinite(mass) && mass >= 0) accessory.massG = mass;
    if (kind === 'backshell') {
      if (typeof entry.emiBand === 'boolean') accessory.emiBand = entry.emiBand;
      if (typeof entry.strainRelief === 'boolean') accessory.strainRelief = entry.strainRelief;
    }
    if (kind === 'cover' && typeof entry.lanyard === 'boolean') accessory.lanyard = entry.lanyard;
    return true;
  }

  /* ================= Karşılık (mating) konektör eşleşmeleri =================
   * Tedarik aşamasında bir konektörün karşılığının da sipariş edilmesi gerekir.
   * Burada kütüphane kayıtları arasındaki eşleşmeler tanımlanır. Eşleşmesi
   * tanımlı olmayan aileler için karşılık, aynı aileden TERS CİNSİYETLİ kayıt
   * olarak türetilir; bulunamazsa yalnızca tarif üretilir ve parça numarasının
   * üretici kataloğundan doğrulanması istenir. */
  /* NEDEN HER AİLE BURAYA YAZILMADI
   *   Harita BİRE BİR olmak zorundadır (a->b ise b->a). MIL-DTL-5015 gibi bir
   *   fişin ÜÇ ayrı priz gövde stiliyle (MS3100 / MS3101 / MS3102) eşit ölçüde
   *   eşleştiği ailelerde birini "asıl karşılık" ilan etmek keyfî olurdu ve
   *   sipariş listesine yanlış gövde stili yazdırırdı. O aileler bilerek
   *   dışarıda bırakıldı: `oppositeInFamily` zaten aynı aileden ters cinsiyetli
   *   kaydı bulup confirmed=true döndürüyor. Buraya YALNIZCA karşılığı tek olan
   *   çiftler yazılır. */
  const MATING_PAIRS = {
    'd38999-3-plug': 'd38999-3-recep',
    'd38999-3-recep': 'd38999-3-plug',
    'glenair-mm-plug': 'glenair-mm-recep',
    'glenair-mm-recep': 'glenair-mm-plug',

    /* 38999 — her seri kendi içinde eşleşir; seriler BİRBİRİNE TAKILMAZ
     * (kilit mekanizmaları farklıdır: bayonet / vidalı / breech). */
    'd38999-1-plug': 'd38999-1-recep',
    'd38999-1-recep': 'd38999-1-plug',
    'd38999-2-plug': 'd38999-2-recep',
    'd38999-2-recep': 'd38999-2-plug',
    'd38999-4-plug': 'd38999-4-recep',
    'd38999-4-recep': 'd38999-4-plug',

    /* 26482 — Seri 1 ve Seri 2 AYRI tutulur; kontak sistemleri farklıdır. */
    'm26482-plug': 'm26482-recep',
    'm26482-recep': 'm26482-plug',
    'm26482-1-plug': 'm26482-1-recep',
    'm26482-1-recep': 'm26482-1-plug',

    'm83723-3-plug': 'm83723-3-recep',
    'm83723-3-recep': 'm83723-3-plug',

    'souriau-8sta': 'souriau-8sta-recep',
    'souriau-8sta-recep': 'souriau-8sta',

    'm24308-plug': 'm24308-recep',
    'm24308-recep': 'm24308-plug',
    'microd-m83513': 'microd-m83513-socket',
    'microd-m83513-socket': 'microd-m83513',
    'nanod-m32139-plug': 'nanod-m32139-recep',
    'nanod-m32139-recep': 'nanod-m32139-plug',

    'lemo-b-fgg': 'lemo-b-egg',
    'lemo-b-egg': 'lemo-b-fgg',

    /* Deutsch: 06 fiş <-> 04 priz (aynı yol sayısında).
     * DT (düz) çifti yok — gerekçesi BUILTIN içindeki "bekleyen karar" notunda. */
    'deutsch-dtm': 'deutsch-dtm-recep',
    'deutsch-dtm-recep': 'deutsch-dtm',
    'deutsch-dtp-plug': 'deutsch-dtp-recep',
    'deutsch-dtp-recep': 'deutsch-dtp-plug',
    ...DOCUMENTED.matingPairs
  };

  /* Aynı aileden ters cinsiyetli kaydı arar. */
  function oppositeInFamily(entry) {
    if (!entry || !entry.family) return null;
    const want = entry.gender === 'socket' ? 'pin' : (entry.gender === 'pin' ? 'socket' : null);
    if (!want) return null;
    return all().find((e) => e.id !== entry.id && e.family === entry.family && e.gender === want) || null;
  }

  /* Yer tutucular yalnız kütüphanenin şablon alanında yorumlanır. */
  function partNumberTemplate(entry) {
    const pattern = String(entry && entry.partPattern || '').trim();
    return /_{2,}/.test(pattern) ? pattern : '';
  }

  function candidateMate(entry, note) {
    const partPattern = entry.partPattern || '';
    const exact = String(entry.partNumber || '').trim();
    const value = exact || String(partPattern).trim();
    const kind = !value ? 'missing' : !exact && partNumberTemplate(entry) ? 'template' : 'candidate';
    return {
      libraryId: entry.id, name: entry.name, partPattern,
      gender: entry.gender, confirmed: false, pnHint: { kind, value }, note
    };
  }

  /* Aşağıdaki aile eşleşmeleri satın alma onayı vermez. */
  function matingFor(entry) {
    if (!entry) return null;

    const pairId = MATING_PAIRS[entry.id];
    if (pairId) {
      const m = findById(pairId);
      if (m) {
        return candidateMate(m, 'Tanımlı aile karşılığıdır; tam P/N, gövde, pin düzeni ve anahtarlama uyumu doğrulanmalıdır.');
      }
    }

    const opp = oppositeInFamily(entry);
    if (opp) {
      return candidateMate(opp, 'Aynı aileden adaydır; pin düzeni, gövde ve anahtarlama uyumu doğrulanmadı.');
    }

    /* Hermafrodit konektörler kendileriyle eşleşir. */
    if (entry.gender === 'herm') {
      return candidateMate(entry, 'Aynı tipte eşleşme adayı; boyut, renk/anahtar ve kontak düzeni doğrulanmalıdır.');
    }

    const wantTr = entry.gender === 'socket' ? 'erkek (pim)' : 'dişi (soket)';
    return {
      libraryId: null,
      name: entry.family + ' — ' + wantTr + ' karşılık',
      partPattern: "",
      gender: entry.gender === 'socket' ? 'pin' : 'socket',
      confirmed: false,
      note: 'Kütüphanede eşleşme kaydı yok; parça numarası üretici kataloğundan doğrulanmalıdır.'
    };
  }

  /* Bir KONEKTÖR nesnesi (state içindeki) için karşılık bilgisi. */
  function matingForConnector(conn) {
    if (!conn) return null;
    const entry = conn.libraryId ? findById(conn.libraryId) : null;
    if (entry) return matingFor(entry);
    /* Kütüphane kaydı yoksa yalnızca cinsiyetten tarif üretilir. */
    const wantTr = conn.gender === 'socket' ? 'erkek (pim)' : 'dişi (soket)';
    return {
      libraryId: null,
      name: (conn.family || conn.name || conn.refDes) + ' — ' + wantTr + ' karşılık',
      partPattern: "",
      gender: conn.gender === 'socket' ? 'pin' : 'socket',
      confirmed: false,
      note: 'Konektör kütüphane kaydına bağlı değil; karşılık parça numarası elle girilmelidir.'
    };
  }

  /* ---- Kullanıcı kayıtları ---- */
  /* Sunucu kipi açık mı? core/sunucu.js açılışta bir kez tespit eder.
   *
   * SUNUCU VARSA KÜTÜPHANE ORTAKTIR: kullanıcı kayıtları localStorage'dan
   * DEĞİL sunucudan gelir, dolayısıyla bir kullanıcının eklediği kaydı
   * herkes görür. Sunucu yoksa hiçbir şey değişmez — Electron'da ve
   * dosyadan açılışta bugünkü davranış aynen sürer. */
  function sunucuAcik() {
    return !!(typeof window !== 'undefined' && window.HSunucu && window.HSunucu.acik());
  }

  const XML_STORE = 'harness_library_xml_v1';
  function xmlRecords() {
    try { const rows=JSON.parse(localStorage.getItem(XML_STORE)||'[]'); return Array.isArray(rows)?rows:[]; }
    catch(e) { return []; }
  }
  function mergeEntries(base,extra) {
    const map=new Map(); (base||[]).concat(extra||[]).forEach(e=>{if(e&&e.id) map.set(e.id,e);});
    return Array.from(map.values());
  }
  function xmlEntries(kind) {
    return xmlRecords().filter(r=>r.kind===kind).map(r=>Object.assign({},r.data,{id:r.id,custom:true,xmlManaged:true,verified:false}));
  }
  function effectiveEntries(kind,base) {
    const custom = kind === 'connector' ? getCustomRaw() : getCustomPartsRaw(kind);
    return applyStockOverrides(mergeEntries(base, custom));
  }
  function importRecords(records,mode,expected) {
    if(sunucuAcik()) return HSunucu.kutuphaneAktar(records,mode,expected);
    try {
      const plan=HLibraryXML.plan(records,HLibraryXML.collect(),{mode,canWrite:(r,old)=>
        expected&&Object.prototype.hasOwnProperty.call(expected,r.kind+':'+r.id)&&(!old||HLibraryXML.signature(old.data)!==expected[r.kind+':'+r.id])?'Kayıt önizlemeden sonra değişti.':''});
      if(!plan.ok) return Promise.resolve({ok:false,plan});
      const saved=new Map(xmlRecords().map(r=>[r.kind+':'+r.id,r]));
      plan.rows.filter(r=>r.status==='add'||r.status==='update').forEach(r=>saved.set(r.record.kind+':'+r.record.id,r.record));
      // Tek anahtara yazılır: kota hatası mevcut kütüphanenin yarısını değiştiremez.
      if ((plan.counts.add + plan.counts.update) && !persistLocal(XML_STORE, Array.from(saved.values()))) {
        return Promise.resolve({ok:false, code:'storage', draftRecords:records});
      }
      return Promise.resolve({ok:true,plan});
    } catch(e) { return Promise.resolve({ok:false,sebep:e.message}); }
  }

  function getCustom() {
    return applyStockOverrides(getCustomRaw());
  }

  function getCustomRaw() {
    if (sunucuAcik()) {
      return window.HSunucu.kayitlar().filter(k => !k.recordType || k.recordType === 'connector')
        .map(k => ({ ...k, custom: true }));
    }
    try {
      const v2 = localStorage.getItem(LS_KEY);
      if (v2) return mergeEntries(JSON.parse(v2),xmlEntries('connector'));
      /* v1 kayıtlarını bir kez taşı */
      const v1 = localStorage.getItem(LS_KEY_V1);
      if (v1) {
        const migrated = JSON.parse(v1).map(upgradeV1Entry);
        persistLocal(LS_KEY, migrated);
        return mergeEntries(migrated,xmlEntries('connector'));
      }
      return xmlEntries('connector');
    } catch (e) { return xmlEntries('connector'); }
  }

  function upgradeV1Entry(e) {
    return {
      id: e.id, name: e.name, family: e.name, manufacturer: e.manufacturer,
      partPattern: e.partPattern, symbol: e.symbol || 'circular-plug',
      faceLayout: (window.HMigrate ? HMigrate.guessFaceLayout(e.symbol) : 'circular'),
      gender: e.gender === 'Disi (Socket)' || e.gender === 'Dişi (Soket)' ? 'socket' : 'pin',
      mountType: 'plug',
      shell: { present: true, groundable: true },
      numbering: { scheme: 'numeric', order: 'row' },
      defaultBoot: 'straight', defaultBackshell: 'none',
      commonPinCounts: [], note: e.note || '', custom: true
    };
  }

  function persistLocal(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function saveCustom(list) {
    return persistLocal(LS_KEY, list);
  }

  /* Boşluktan ibaret metin DOLU sayılmaz: "   " yazılmış bir ad, listede boş
   * satır olarak görünür ve aranamaz. */
  function isFilled(v) {
    return typeof v === 'string' ? v.trim().length > 0 : (v != null && v !== '');
  }

  /* Ad alanı ZORUNLUDUR ve doğrulama BURADA yapılır, çağıran arayüzde değil.
   *
   * Gerekçe: adsız bir kayıt sessizce kaybolur — kütüphane listesinde boş
   * satır olur, aramada bulunmaz, denetçideki "Kütüphane Kaydı" açılır
   * listesinde seçilemez hale gelir. Kullanıcı kaydı "eklediğini" sanır ama
   * ona bir daha ulaşamaz. Kabul edip sonra kaybetmektense ekleme ANINDA
   * reddedilir; çağıran null dönüşünü görüp gerekçeyi bildirir.
   *
   * Doğrulamanın arayüzde değil burada olmasının nedeni: kayıt eklemenin
   * artık İKİ yolu var (kütüphane yöneticisi formu ve denetçideki "Bu
   * konektörü kütüphaneye ekle" düğmesi). Kural tek yerde durmazsa
   * yollardan biri kuralsız kalır. */
  function addCustom(entry, onFailure) {
    if (!entry || typeof entry !== 'object') return null;
    if (!isFilled(entry.name)) return null;
    const list = getCustomRaw().filter(e => !e.xmlManaged);
    entry = {...entry, id: entry.id || ('user_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8))};
    entry.custom = true;
    /* EHSİM stok numarası KULLANICI kayıtlarının asıl kullanım yeridir:
     * yerleşik kayıtlarda değer bilinmediği için null'dır, kullanıcı kendi
     * numarasını burada girer. Alan normalize edilir — boş metin ("" ya da
     * yalnızca boşluk) null'a çevrilir ki "girilmiş ama boş" ile "hiç
     * girilmemiş" arasında iki ayrı durum oluşmasın; applyToConnector'ın
     * "boşsa mevcut değeri silme" kuralı ikisini de aynı saymalıdır. */
    entry.ehsimStockNo = isFilled(entry.ehsimStockNo) ? String(entry.ehsimStockNo).trim() : null;
    list.push(entry);
    if (saveCustom(list)) return entry;
    onFailure?.({kind:'connector', id:entry.id, data:entry});
    return null;
  }

  function removeCustom(id) {
    localStorage.setItem(XML_STORE,JSON.stringify(xmlRecords().filter(r=>r.kind!=='connector'||r.id!==id)));
    saveCustom(getCustomRaw().filter(e => e.id !== id && !e.xmlManaged));
  }

  /* ================= ÖZEL (KULLANICI) PARÇA KAYITLARI =======================
   *
   * NE İŞE YARAR
   *   Kütüphane yöneticisi (ui/library.js) yalnızca konektörleri değil
   *   terminal, kablo, kontak ve backshell/buşon kayıtlarını da gösterir ve
   *   hepsinde "yeni bileşen ekle" ister. Yerleşik kataloglar ayrı dosyalarda
   *   (data/cables.js, data/contacts.js, TERMINAL_LIBRARY…) ve SALT OKUNURDUR;
   *   kullanıcının eklediği kayıtlar bu katmanda tutulur.
   *
   * NEDEN KATEGORİ KİMLİĞİYLE ÇALIŞAN TEK BİR KATMAN
   *   Her kategoriye ayrı get/add/remove üçlüsü yazmak aynı kodu dört kez
   *   doğururdu ve dördü zamanla birbirinden ayrışırdı (birinde doğrulama
   *   olur, ötekinde olmaz). Depolama deseni TEK; kategoriler arasındaki fark
   *   yalnızca zorunlu alan listesidir.
   *
   * NEDEN TEK ANAHTAR ALTINDA HARİTA, KATEGORİ BAŞINA AYRI ANAHTAR DEĞİL
   *   Tek okuma/yazma yolu, tek göç noktası ve bozuk JSON için tek kurtarma
   *   noktası demek. localStorage kotası zaten köken (origin) başınadır;
   *   anahtarı bölmenin ölçülebilir bir kazancı yok.
   *
   * NEDEN KONEKTÖRLER BU HARİTAYA TAŞINMADI
   *   Kullanıcıların tarayıcı deposunda ZATEN 'harness_connector_library_v2'
   *   anahtarında konektör kayıtları var. Onları buraya taşımak, taşıma kodu
   *   hatasız çalışsa bile geri dönüşü olmayan bir veri hareketidir ve tek
   *   kazancı simetridir. Eski anahtar yerinde bırakıldı; asimetri bilinçlidir
   *   ve yeni kategoriler yeni anahtara yazar.
   *
   * NEDEN KAYIT ŞEMASI SERBEST
   *   Kategorilerin alanları birbirine hiç benzemiyor (kontakta AWG aralığı ve
   *   alet, kabloda damar sayısı ve ekran). Ortak bir şema dayatmak alanların
   *   çoğunu boş bırakırdı. Zorunlu olan tek ortak alan `name`; gerisi
   *   kategoriye özgüdür ve formu ui/library.js tanımlar.
   */
  const LS_KEY_PARTS = 'harness_part_library_v1';

  const PART_CATEGORIES = [
    { id: 'terminal', tr: 'Terminaller', required: ['name'] },
    { id: 'cable', tr: 'Kablolar', required: ['name'] },
    { id: 'contact', tr: 'Kontaklar / Pinler', required: ['name'] },
    /* Backshell ve buşon için YERLEŞİK katalog yoktur (bkz. ui/library.js
     * başlığı: HSchema.BACKSHELL_TYPES bir ÇİZİM TİPİ listesidir, parça
     * kataloğu değil). Bu kategori tamamen kullanıcı kayıtlarından oluşur. */
    { id: 'backshell', tr: 'Backshell / Buşon', required: ['name'] }
  ];

  function partCategories() {
    return PART_CATEGORIES.map((c) => ({ id: c.id, tr: c.tr, required: c.required.slice() }));
  }

  function partCategory(cat) {
    return PART_CATEGORIES.find((c) => c.id === String(cat)) || null;
  }

  /* Tüm kategorileri içeren harita. Bozuk / eksik JSON sessizce boş haritaya
   * düşer: kütüphane yöneticisinin açılmaması, bir kaydın kaybolmasından daha
   * kötü bir arızadır. */
  function readPartStore() {
    try {
      const raw = localStorage.getItem(LS_KEY_PARTS);
      const obj = raw ? JSON.parse(raw) : {};
      return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
    } catch (e) { return {}; }
  }

  function writePartStore(store) {
    return persistLocal(LS_KEY_PARTS, store);
  }

  function getCustomParts(cat) {
    return applyStockOverrides(getCustomPartsRaw(cat));
  }

  function getCustomPartsRaw(cat) {
    if (!partCategory(cat)) return [];
    if (sunucuAcik()) {
      return HSunucu.kayitlar().filter(k => k.recordType === cat).map(k => ({ ...k, custom: true }));
    }
    const list = readPartStore()[String(cat)];
    return mergeEntries(Array.isArray(list)?list:[],xmlEntries(cat)).map((e) => Object.assign({ custom: true }, e));
  }

  function saveCustomParts(cat, list) {
    if (!partCategory(cat)) return false;
    const store = readPartStore();
    store[String(cat)] = Array.isArray(list) ? list : [];
    return writePartStore(store);
  }

  /* Kaydı ekler; kategori tanınmıyorsa ya da zorunlu alanlardan biri boşsa
   * null döner (bkz. addCustom gerekçesi — kural tek yerde durur). */
  function addCustomPart(cat, entry, onFailure) {
    const def = partCategory(cat);
    if (!def || !entry || typeof entry !== 'object') return null;
    if (!def.required.every((k) => isFilled(entry[k]))) return null;
    const list = getCustomPartsRaw(cat).filter(e => !e.xmlManaged);
    entry = {...entry, id: entry.id || ('user_' + cat + '_' + Date.now().toString(36) +
      Math.random().toString(36).slice(2, 6))};
    entry.custom = true;
    /* EHSİM stok numarası TÜM kategorilerde geçerlidir (terminal, kablo,
     * kontak, backshell/buşon) — hepsi malzeme listesinde ayrı sipariş
     * kalemidir ve core/derive.js her biri için "EHSİM Stok No" sütununu
     * doldurur. Normalizasyon gerekçesi addCustom ile aynıdır. */
    entry.ehsimStockNo = isFilled(entry.ehsimStockNo) ? String(entry.ehsimStockNo).trim() : null;
    list.push(entry);
    if (saveCustomParts(cat, list)) return entry;
    onFailure?.({kind:cat, id:entry.id, data:entry});
    return null;
  }

  function removeCustomPart(cat, id) {
    if (!partCategory(cat)) return;
    localStorage.setItem(XML_STORE,JSON.stringify(xmlRecords().filter(r=>r.kind!==cat||r.id!==id)));
    saveCustomParts(cat, getCustomPartsRaw(cat).filter(e => e.id !== id && !e.xmlManaged));
  }

  /* Kuruma özgü değerler kayıt kimliğine göre çözülür. Kaynak kataloglar
   * değişmez. Bu nedenle başka bir sekme üstyazımı sildiğinde eski değer
   * bellekten geri gelmez. */
  const LS_STOCK = 'harness_stockno_v1';

  function readStockOverrides() {
    try {
      const records = JSON.parse(localStorage.getItem(LS_STOCK) || '{}');
      if (records && typeof records === 'object' && !Array.isArray(records)) {
        return Object.assign(Object.create(null), records);
      }
    } catch (_) { /* Boş depo ile devam et. */ }
    return Object.create(null);
  }

  function normalizeStock(value) {
    return value == null ? null : String(value).trim() || null;
  }

  function stockValue(entry, overrides) {
    if (overrides === null) {
      const stock = window.HSunucu.stok(entry.id);
      return normalizeStock(stock ? stock.deger : entry.ehsimStockNo);
    }
    /* XML güncellemesi kaydın stok alanını da günceller. */
    return normalizeStock(!entry.xmlManaged && Object.hasOwn(overrides, entry.id)
      ? overrides[entry.id] : entry.ehsimStockNo);
  }

  function applyStockOverrides(entries) {
    const overrides = sunucuAcik() ? null : readStockOverrides();
    return entries.map(entry => {
      const stock = stockValue(entry, overrides);
      return stock === normalizeStock(entry.ehsimStockNo) ? entry : { ...entry, ehsimStockNo: stock };
    });
  }

  function stockSource(id) {
    const custom = getCustomRaw().find(entry => entry.id === id);
    if (custom) return custom;
    for (const cat of PART_CATEGORIES) {
      const part = getCustomPartsRaw(cat.id).find(entry => entry.id === id);
      if (part) return part;
    }
    const lists = [BUILTIN, importedList(), window.HLibraryExpanded, DOCUMENTED_CONNECTORS, TERMINAL_LIBRARY,
      window.HCables?.CATALOG, window.HBackshells?.CATALOG];
    return lists.flatMap(entries => entries || []).find(entry => entry.id === id);
  }

  function getStockNo(id) {
    const overrides = sunucuAcik() ? null : readStockOverrides();
    return stockValue(stockSource(id) || { id }, overrides);
  }

  /* Seçici açıkken başka bir sekme değeri değiştirmiş olabilir. Uygulama
   * anında güncel stok okunur. Yalnızca katalog dışı kayıt nesneleri kendi
   * değerini kullanır. */
  function currentStock(entry) {
    const overrides = sunucuAcik() ? null : readStockOverrides();
    const source = stockSource(entry.id) || entry;
    return stockValue(source, overrides);
  }

  function setStockNo(id, value) {
    if (!id) return false;
    const stock = normalizeStock(value);
    const xml = xmlRecords();
    const xmlRecord = xml.find(record => record.id === id);
    if (xmlRecord) {
      xmlRecord.data.ehsimStockNo = stock;
      try {
        localStorage.setItem(XML_STORE, JSON.stringify(xml));
        return true;
      } catch (_) { return false; }
    }
    const overrides = readStockOverrides();
    /* Bir özel kaydın kendi stok bilgisi varsa silme de üstyazımdır. */
    if (stock !== null || stockSource(id)?.ehsimStockNo) overrides[id] = stock;
    else delete overrides[id];
    try {
      localStorage.setItem(LS_STOCK, JSON.stringify(overrides));
    } catch (_) {
      return false;
    }

    /* Önceki sürümlerin özel konektör verisini okuyabilmesi için kendi
     * deposundaki alan da güncellenir. Okuma üstyazımdan yapılır. */
    const custom = getCustomRaw();
    const connector = custom.find(entry => entry.id === id && !entry.xmlManaged);
    if (connector) {
      connector.ehsimStockNo = stock;
      saveCustom(custom.filter(entry => !entry.xmlManaged));
    }
    return true;
  }

  /* ================= SUNUCU KİPİNDE YAZMA =================
   *
   * Yazmalar eşzamansızdır — okumaların aksine. Gerekçe core/sunucu.js
   * başlığında: yazma, kullanıcının düğmeye bastığı ve sayıca az olan yerdir;
   * oraya `await` koymak kimseyi rahatsız etmez. Okumaya koymak arayüzün
   * tamamını değiştirirdi.
   *
   * Sunucu KAPALIYSA aynı işi eşzamanlı yapan eski yola düşülür ve sonuç
   * yine bir Promise olarak sarılır: çağıran taraf tek bir yol görsün,
   * "sunucu var mı" sorusunu her çağrı yerinde sormak zorunda kalmasın. */

  /* -> Promise<{ ok, kayit, durum, sebep }> */
  function addCustomAsync(entry, kind = 'connector') {
    if (!entry || typeof entry !== 'object' || !isFilled(entry.name)) {
      return Promise.resolve({ ok: false, sebep: 'ad-yok' });
    }
    if (!sunucuAcik()) {
      let draft;
      const capture = value => { draft = value; };
      const added = kind === 'connector' ? addCustom(entry, capture) : addCustomPart(kind, entry, capture);
      return Promise.resolve(added ? { ok: true, kayit: added, durum: 'yerel', sebep: '' }
        : { ok: false, sebep: draft ? 'storage' : 'ad-yok', draft });
    }
    return window.HSunucu.kutuphaneyeEkle({...entry, recordType: kind}).then(function (y) {
      return { ok: true, kayit: {...entry, id:y.id}, durum: y.durum, sebep: y.sebep || '' };
    }, function (e) {
      return { ok: false, sebep: e.message };
    });
  }

  /* -> Promise<{ ok, sebep }> */
  function setStockNoAsync(id, value) {
    if (!id) return Promise.resolve({ ok: false, sebep: 'kimlik yok' });
    if (!sunucuAcik()) {
      return Promise.resolve({ ok: setStockNo(id, value), sebep: '' });
    }
    return window.HSunucu.stokYaz(id, value == null ? '' : String(value).trim())
      .then(function (y) { return { ok: true, sebep: (y && y.sebep) || '' }; },
        function (e) { return { ok: false, sebep: e.message }; });
  }

  /* Bu stok numarası ŞU AN yazılabilir mi, değilse neden?
   * Yalnızca ARAYÜZ içindir — alanı kilitli gösterip sebebini yazmak için.
   * Güvenlik kararı sunucudadır ve her hâlükârda orada uygulanır. */
  function stockNoWritable(id) {
    if (!sunucuAcik()) return { izin: true, sebep: '' };
    return window.HSunucu.stokYazilabilir(id);
  }

  /* Sunucudaki kaydın doğrulama durumu: 'dogrulanmis' | 'dogrulanmamis' | null
   * null = yerleşik kayıt ya da sunucu kapalı; doğrulama sorusu geçersizdir. */
  function serverStatus(id) {
    if (!sunucuAcik()) return null;
    const k = window.HSunucu.kayitlar().find(function (x) { return x.id === id; });
    return k ? (k.sunucuDurum || null) : null;
  }

  function isUnverified(entry) {
    if (!entry) return false;
    if (entry.sunucuDurum) return entry.sunucuDurum !== 'dogrulanmis';
    return entry.verified !== true;
  }

  /* ================= İÇE AKTARILMIŞ KATALOG =================
   *
   * data/library-imported.js dışarıda üretilip `tools/import-library.js`
   * doğrulamasından geçmiş kayıtları taşır. Ayrı dosyada durmasının gerekçesi
   * orada yazılı; burada yalnız BİRLEŞTİRME yapılır.
   *
   * KİMLİK ÇAKIŞMASINDA ELLE YAZILAN KAZANIR. Sebep köken: BUILTIN kayıtları
   * gerekçesiyle birlikte elle konmuştur ve testler onların kimliklerine
   * dayanır; içe aktarılan katalog ise yeniden üretilebilir bir türevdir.
   * Türetilmiş verinin elle verilmiş kararı ezmesi, kararı görünmez kılar.
   * (İçe aktarma betiği zaten çakışanı reddediyor; buradaki süzgeç ikinci
   * kapıdır — dosya elle düzenlenirse de koruma sürsün.)
   *
   * Katalog yüklenmemişse (betik etiketi eksikse) uygulama ÇALIŞMAYA DEVAM
   * eder, yalnız kütüphane küçük kalır. */
  function importedList() {
    const list = (typeof window !== 'undefined' && window.HLibraryImported) || [];
    if (!Array.isArray(list) || !list.length) return [];
    const own = {};
    BUILTIN.forEach((e) => { own[e.id] = true; });
    return list.filter((e) => e && e.id && !own[e.id]);
  }

  function all() {
    return effectiveEntries('connector', BUILTIN.concat(importedList(), window.HLibraryExpanded || [], DOCUMENTED_CONNECTORS));
  }

  function findById(id) {
    return all().find((e) => e.id === id) || null;
  }

  /* Kategori kimliği TANINIYOR MU
   *
   * NEDEN AYRI BİR YOKLAMA: kayda yazılmış ama CATEGORIES'te olmayan bir
   * kimlik (yazım hatası, silinmiş kategori) hata vermez — kayıt hiçbir grubun
   * içine düşmez ve listeden SESSİZCE kaybolur. Burada "tanınmıyorsa
   * kategorisiz say" denerek kayıt en azından "Kategorisiz" grubunda görünür;
   * kaybolmaktansa yanlış grupta görünmesi yeğdir. Yazım hatasının kendisini
   * testler yakalar. */
  function isKnownCategory(id) {
    return CATEGORY_IDS.indexOf(String(id)) >= 0;
  }

  /* Bir kategorideki kayıtlar.
   *
   * Kullanıcı kayıtlarında (addCustom) kategori alanı OLMAYABİLİR — form onu
   * zorunlu tutmaz. Bu kayıtlar `uncategorized()` altında toplanır; ekleme
   * yolunu kategori girmeye zorlamak, "hızlıca bir kayıt aç" akışını bozardı.
   *
   * `byCategory` + `uncategorized` birlikte `all()`'ın TAMAMINI kapsar ve
   * kesişmezler: gruplayan arayüz hiçbir kaydı düşürmez, hiçbirini iki kez
   * göstermez. Bu bölüntü özelliği testte bekçileniyor. */
  function byCategory(id) {
    if (!isKnownCategory(id)) return [];
    return all().filter((e) => e.category === id);
  }

  /* Kategorisi olmayan ya da tanınmayan kayıtlar. Arayüz bunları
   * "Kategorisiz" başlığı altında gösterir — sayısı sıfırdan büyükse
   * kütüphanede kapatılmamış bir boşluk var demektir. */
  function uncategorized() {
    return all().filter((e) => !isKnownCategory(e.category));
  }

  function families() {
    const set = [];
    all().forEach((e) => { if (e.family && set.indexOf(e.family) < 0) set.push(e.family); });
    return set;
  }

  /* Kütüphane kaydını mevcut bir konektöre uygular. */
  function applyToConnector(conn, entry) {
    if (!entry) { conn.libraryId = ''; return conn; }
    conn.libraryId = entry.id;
    conn.libraryUnverified = isUnverified(entry);
    if (isFilled(entry.family)) conn.family = entry.family;
    conn.symbol = entry.symbol || conn.symbol;
    conn.faceLayout = entry.faceLayout || conn.faceLayout;
    conn.mountType = entry.mountType || conn.mountType;
    if (entry.manufacturer) conn.manufacturer = entry.manufacturer;
    if (entry.partPattern && !conn.partNumber) conn.partNumber = entry.partPattern;
    if (entry.partNumber && !conn.partNumber) conn.partNumber = entry.partNumber;
    if (entry.gender) {
      conn.gender = entry.gender;
      conn.pins.forEach((p) => { if (!p.isShell) p.contactType = entry.gender === 'socket' ? 'socket' : 'pin'; });
    }
    if (entry.shell) {
      Object.assign(conn.shell, Object.fromEntries(Object.entries(entry.shell).filter(([, value]) => isFilled(value))));
      if (conn.shell.present) HSchema.attachShellPin(conn); else HSchema.detachShellPin(conn);
    }
    if (entry.defaultBoot) conn.accessories.boot.type = entry.defaultBoot;
    if (entry.defaultBackshell) conn.accessories.backshell.type = entry.defaultBackshell;
    /* PİN SAYISI BURADA DEĞİŞTİRİLMEZ — kasıtlı olarak kaldırıldı.
     *
     * Eskiden burada `HSchema.resizeConnectorPins(conn, entry.fixedPinCount)`
     * vardı ve VERİ KAYBI KAPISINI ATLIYORDU: 25 pinli, kabloları çizilmiş bir
     * konektöre sabit 9 pinli bir kayıt uygulandığında 16 pin ve o pinlere bağlı
     * kablolar hiçbir şey sorulmadan siliniyordu. Kullanıcı yalnız "kütüphane
     * kaydı uyguladım" sanıyordu.
     *
     * Pin sayısı değişimi artık TEK kapıdan geçer: `HSchema.setPinCount`, ve
     * kararı `HConnectorFit.applyPlan` verir (kablolu pin silinecekse onay
     * ister, çok seçenekli kayıtta karar vermez). Çağıran taraf bu ikisini
     * `HInspector.applyLibraryToConnector` üzerinden kullanır.
     *
     * Bu fonksiyon artık pin sayısına HİÇ dokunmaz. Dokunmamalı da: burası saf
     * veri katmanı, kullanıcıya soru soramaz — ve soramayan bir katmanın veri
     * silmesi tam da yukarıdaki kusurun tarifidir. */

    /* KÜTLE KÜTÜPHANEDEN GELİR.
     *
     * Bir konektörün kütlesi parça numarasının özelliğidir; projeden projeye
     * değişmez. Her projede elle yeniden girilmesi hem zaman kaybı hem de
     * tutarsızlık kaynağıdır (aynı parça iki projede iki ayrı ağırlıkla
     * görünür). Kayıtta değer varsa konektöre yazılır ve Malzeme Listesi'ndeki
     * kütle dökümü kendiliğinden dolar.
     *
     * Kayıtta kütle YOKSA konektördeki değer SİLİNMEZ. Gerekçe: kullanıcı
     * değeri elle girmiş olabilir; bilinmeyen bir kaydın onu null'a çekmesi
     * bilgi kaybıdır. Bunun bedeli, kayıt değiştirildiğinde eski kütlenin
     * kalabilmesidir — bilinçli tercih: yanlış olabilecek bir değer, kesin
     * kaybolan bir değerden yeğdir ve alan denetçide görünür durumdadır. */
    if (entry.massG != null && entry.massG !== '' && isFinite(Number(entry.massG))) {
      conn.massG = Number(entry.massG);
    }

    /* EHSİM STOK NUMARASI DA KÜTÜPHANEDEN GELİR.
     *
     * `ehsimStockNo` alanı BİLEREK konektördeki alanla AYNI ADI taşır: değer
     * buradan doğrudan konektöre yazılır, core/derive.js de onu malzeme
     * listesindeki "EHSİM Stok No" sütununa kendiliğinden koyar. Aradaki
     * dönüşüm katmanı ne kadar azsa, alan adının biri değişip diğeri kalınca
     * oluşacak sessiz kopukluk riski de o kadar azdır.
     *
     * DİKKAT — PROJE DÜZEYİNDEKİ `meta.ehsimPartNumber` İLE KARIŞTIRILMAZ:
     * o, çizimin/antetin numarasıdır ve TEK bir belgeye aittir. Buradaki ise
     * PARÇANIN numarasıdır ve her projede aynıdır.
     *
     * Kayıtta değer YOKSA konektördeki mevcut değer SİLİNMEZ — massG'de
     * uygulanan desenin aynısı ve aynı gerekçeyle: kullanıcı numarayı elle
     * girmiş olabilir, bilinmeyen bir kaydın onu boşaltması bilgi kaybıdır ve
     * malzeme listesinden sessizce bir sütun düşürür. */
    const stock = currentStock(entry);
    if (stock) conn.ehsimStockNo = stock;

    /* Numaralandırma şeması ailelere göre değişir (D38999 harf, D-Sub sayı...);
     * şema uygulandıktan sonra pin etiketleri yeniden üretilir. */
    if (entry.numbering) {
      Object.assign(conn.numbering, Object.fromEntries(Object.entries(entry.numbering).filter(([, value]) =>
        isFilled(value) && (!Array.isArray(value) || value.length > 0))));
      if (window.HNumbering) HNumbering.applyToConnector(conn);
    }
    return conn;
  }

  window.HLibrary = {
    effectiveEntries, importRecords, XML_STORE, isUnverified,
    BUILTIN, MATING_PAIRS, TERMINAL_LIBRARY, PART_CATEGORIES,
    /* Konektör kategorileri — arayüz gruplaması BU kimliklere bağlıdır */
    CATEGORIES, byCategory, uncategorized, isKnownCategory,
    all, findById, families, getCustom, addCustom, removeCustom, saveCustom,
    applyToConnector, matingFor, matingForConnector, partNumberTemplate,
    findTerminal, terminalsForType, applyToTerminal, setTerminalField, setCatalogPartNumber,
    accessoryEntries, accessoryType, accessoryFit, applyToAccessory, catalogPartNumber,
    /* Konektör dışı kategorilerin kullanıcı kayıtları */
    partCategories, getCustomParts, addCustomPart, removeCustomPart, saveCustomParts,
    /* EHSİM stok numarası — YERLEŞİK kayıtlara da yazılabilir (üstyazım katmanı) */
    setStockNo, getStockNo, currentStock, applyStockOverrides, LS_STOCK,
    /* Sunucu kipi: ortak kütüphane yazma yolu (bkz. addCustomAsync başlığı) */
    addCustomAsync, setStockNoAsync, stockNoWritable, serverStatus, sunucuAcik
  };
})();

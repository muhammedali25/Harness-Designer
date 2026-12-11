/* Harness Designer - Hazır çok damarlı kablo kataloğu
 *
 * ============================ UYARI ============================
 * Bu katalog tasarım kolaylığı için sunulan bir REFERANSTIR. Nihai damar
 * sayısı, renk düzeni, dış çap, empedans, sıcaklık ve gerilim değerleri her
 * zaman kablo üreticisinin veri sayfasından ve ilgili standarttan
 * DOĞRULANMALIDIR. Buradaki değerler tek başına imalat verisi değildir.
 * ===============================================================
 *
 * NE İŞE YARAR
 *   Kullanıcı "Cat6", "USB 2.0", "M27500 3 damar ekranlı" gibi hazır bir kayıt
 *   seçtiğinde kablonun damarları, renkleri, işlevleri, ekranı, empedansı ve
 *   dış çapı hazır gelir; damarları tek tek tanımlamak gerekmez.
 *
 * RENK DÜZENİ KAYNAKLARI
 *   - Cat5e / Cat6 : ANSI/TIA-568 T568B. Dört çift: mavi, turuncu, yeşil,
 *       kahverengi. Her çiftin bir teli düz renk, eşi beyaz üzerine aynı
 *       rengin şeridi (WH/OG, WH/GN, WH/BU, WH/BN).
 *   - USB 2.0      : USB 2.0 şartnamesi — VBUS kırmızı, D− beyaz, D+ yeşil,
 *       GND siyah.
 *   - USB 3.x      : SuperSpeed çiftlerinin renkleri şartnamede ZORUNLU
 *       DEĞİLDİR; burada yaygın uygulama verilmiştir, üreticiye göre değişir.
 *   - PROFIBUS DP  : Tip A — yeşil = A, kırmızı = B, mor (violet) kılıf.
 *   - CAN          : SAE J1939-11 — sarı = CAN_H, yeşil = CAN_L.
 *   - Şebeke gücü  : IEC 60446 / EN 60445 (HD 308 S2) — kahverengi faz,
 *       mavi nötr, yeşil-sarı koruma toprağı; çok fazlıda L1 kahverengi,
 *       L2 siyah, L3 gri.
 *   - RS-485 / RS-422 / DMX512 için ZORUNLU damar rengi düzeni YOKTUR;
 *       yaygın kullanılan renkler verilmiş, kaydın note alanında belirtilmiştir.
 *   - MIL-DTL-27500 damar renkleri şartnamenin renk tablosuna göre siparişte
 *       belirlenir; burada yaygın beyaz/mavi/turuncu/yeşil sırası verilmiştir
 *       ve bu sıra DOĞRULANMALIDIR.
 *
 * EMİN OLUNMAYAN DEĞERLER (uydurulmamış, null bırakılmıştır)
 *   - pairs[].twistPerMeter : bükümlü çiftlerin metre başına büküm sayısı
 *       üreticiye özgüdür ve standartlarda verilmez -> TÜM kayıtlarda null.
 *   - odMm : yapıya/kesite göre değişen kablolarda null (USB 3.x, CAN, DMX,
 *       RS-422/485, şebeke gücü, motor kablosu, M27500 ekransız türevler).
 *       M27500 ekranlı türevlerinde HWireSpec üzerinden HESAPLANIR.
 *   - temperatureC / voltageV : şartnamede sabit olmayan kayıtlarda null.
 *
 * BAĞIMLILIK: HColors (renk kodu çözümleme), HSchema (kablo üretimi),
 *   HWireSpec (isteğe bağlı — M27500 dış çap hesabı). HColors yoksa basit bir
 *   yedek çözümleyici kullanılır, dosya yine de yüklenir.
 */
(function () {
  const DISCLAIMER =
    'Bu kablo kataloğu tasarım kolaylığı için referanstır; nihai değerler ' +
    'üretici veri sayfasından ve ilgili standarttan doğrulanmalıdır.';

  /* ================= Sabit listeler ================= */

  const CATEGORIES = [
    { id: 'flat', tr: 'Şerit / Flat Kablo (konektörsüz)' },
    { id: 'data', tr: 'Ağ / Veri' },
    { id: 'mil', tr: 'Havacılık / Askeri' },
    { id: 'power', tr: 'Güç / Endüstriyel' }
  ];

  const SHIELD_TYPES = [
    { id: 'foil', tr: 'Folyo (alüminyum-poliester) + drenaj teli' },
    { id: 'braid', tr: 'Örgü (kalaylı / gümüş kaplı bakır)' },
    { id: 'both', tr: 'Folyo + Örgü (ikisi birden)' }
  ];

  /* HColors yüklenmemişse de çalışsın diye yedekli renk çözümleme. */
  function parseColor(code) {
    if (window.HColors && HColors.parse) return HColors.parse(code);
    const p = String(code == null ? '' : code).split('/');
    return { base: (p[0] || '').trim().toUpperCase(), stripe: (p[1] || '').trim().toUpperCase() };
  }

  /* Damar kısayolu: cd(numara, renk kodu, işlev, çift kimliği, awg) */
  function cd(num, color, fn, pairId, awg) {
    return {
      num: String(num),
      color: color,
      fn: fn || '',
      pair: pairId || null,
      awg: awg || null            /* null -> kaydın genel awg değeri kullanılır */
    };
  }

  /* Bükümlü çift kısayolu. twistPerMeter üreticiye özgüdür -> null. */
  function pr(id, tr, a, b, fn) {
    return {
      id: id,
      tr: tr,
      conductors: [String(a), String(b)],
      fn: fn || '',
      twistPerMeter: null
    };
  }

  /* ================= 1) AĞ / VERİ ================= */

  /* T568B damar dizilimi (RJ45 pin numarası = damar numarası).
   * Çiftler: 1 = mavi (4-5), 2 = turuncu (1-2), 3 = yeşil (3-6), 4 = kahve (7-8).
   * "+" ucu beyaz zeminli tel, "−" ucu düz renkli teldir. */
  function t568bConductors() {
    return [
      cd(1, parseColor('WH/OG'), 'BI_DA+ (10/100: TX+)', 'P2'),
      cd(2, parseColor('OG'), 'BI_DA− (10/100: TX−)', 'P2'),
      cd(3, parseColor('WH/GN'), 'BI_DB+ (10/100: RX+)', 'P3'),
      cd(4, parseColor('BU'), 'BI_DC−', 'P1'),
      cd(5, parseColor('WH/BU'), 'BI_DC+', 'P1'),
      cd(6, parseColor('GN'), 'BI_DB− (10/100: RX−)', 'P3'),
      cd(7, parseColor('WH/BN'), 'BI_DD+', 'P4'),
      cd(8, parseColor('BN'), 'BI_DD−', 'P4')
    ];
  }

  function t568bPairs() {
    return [
      pr('P1', 'Çift 1 — Mavi', 5, 4, 'BI_DC (1000BASE-T)'),
      pr('P2', 'Çift 2 — Turuncu', 1, 2, 'BI_DA (10/100: TX)'),
      pr('P3', 'Çift 3 — Yeşil', 3, 6, 'BI_DB (10/100: RX)'),
      pr('P4', 'Çift 4 — Kahverengi', 7, 8, 'BI_DD (1000BASE-T)')
    ];
  }

  const RAW_DATA = [
    {
      id: 'cat5e-utp',
      name: 'Cat5e U/UTP — 4 Bükümlü Çift (T568B)',
      category: 'data',
      standard: 'ANSI/TIA-568 Kategori 5e (U/UTP), ISO/IEC 11801 Sınıf D',
      manufacturerExamples: ['Belden 1583A', 'CommScope', 'Nexans', 'Draka'],
      partPattern: 'CAT5E-U/UTP-4P-24AWG',
      conductorCount: 8,
      conductors: t568bConductors(),
      pairs: t568bPairs(),
      twisted: true,
      shielded: false,
      shieldType: null,
      impedanceOhm: 100,
      odMm: 5.0,
      awg: '24',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'GY',
      jacketMaterial: 'PVC (CM/CMR) veya LSZH',
      schemaType: 'multicore',
      note: 'Renk düzeni T568B. Kılıf rengi siparişe göre değişir (gri/mavi/sarı). ' +
        'Dış çap 5,0 mm tipik nominal değerdir; masif/örgü ve kılıf sınıfına göre ' +
        '4,8–5,6 mm arasında değişir. Çalışma sıcaklığı ve gerilim sınıfı kılıf ' +
        'malzemesine bağlı olduğundan null bırakıldı.'
    },
    {
      id: 'cat6-utp',
      name: 'Cat6 U/UTP — 4 Bükümlü Çift (T568B)',
      category: 'data',
      standard: 'ANSI/TIA-568 Kategori 6 (U/UTP), ISO/IEC 11801 Sınıf E',
      manufacturerExamples: ['Belden 2412', 'CommScope', 'Nexans', 'Draka'],
      partPattern: 'CAT6-U/UTP-4P-23AWG',
      conductorCount: 8,
      conductors: t568bConductors(),
      pairs: t568bPairs(),
      twisted: true,
      shielded: false,
      shieldType: null,
      impedanceOhm: 100,
      odMm: 6.2,
      awg: '24',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'GY',
      jacketMaterial: 'PVC (CM/CMR) veya LSZH',
      schemaType: 'multicore',
      note: 'Masif Cat6 yatay kablo TİPİK OLARAK 23 AWG damar kullanır; 23 AWG ' +
        'uygulamanın AWG tablosunda (HWireSpec) bulunmadığı için burada en yakın ' +
        'tablo değeri olan 24 AWG verilmiştir — kesit hesabı yaparken bunu dikkate ' +
        'alın. Çekirdekte çiftleri ayıran plastik ayırıcı (spline) bulunur, bu ' +
        'nedenle dış çap Cat5e\'den büyüktür.'
    },
    {
      id: 'cat6-ftp',
      name: 'Cat6 F/UTP — 4 Bükümlü Çift + Folyo Ekran (T568B)',
      category: 'data',
      standard: 'ANSI/TIA-568 Kategori 6 (F/UTP), ISO/IEC 11801 Sınıf E',
      manufacturerExamples: ['Belden', 'CommScope', 'Nexans', 'Draka'],
      partPattern: 'CAT6-F/UTP-4P-23AWG',
      conductorCount: 8,
      conductors: t568bConductors(),
      pairs: t568bPairs(),
      twisted: true,
      shielded: true,
      shieldType: 'foil',
      impedanceOhm: 100,
      odMm: 7.0,
      awg: '24',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'GY',
      jacketMaterial: 'PVC (CM/CMR) veya LSZH',
      schemaType: 'shielded-multicore',
      note: 'F/UTP: çiftlerin tamamını saran tek kat alüminyum-poliester folyo ve ' +
        'folyoya temas eden drenaj teli. Ekran, konektörde 360° sonlandırılmalıdır. ' +
        'AWG için cat6-utp kaydındaki 23/24 AWG notu geçerlidir.'
    },
    {
      id: 'usb2',
      name: 'USB 2.0 — VBUS / D− / D+ / GND + Ekran',
      category: 'data',
      standard: 'USB 2.0 Specification (Rev. 2.0)',
      manufacturerExamples: ['Belden', 'Molex', 'Amphenol', 'L-com'],
      partPattern: 'USB2-28AWG/1P+24AWG/2C',
      conductorCount: 4,
      conductors: [
        cd(1, parseColor('RD'), 'VBUS (+5 V)', null, '24'),
        cd(2, parseColor('WH'), 'D−', 'P1', '28'),
        cd(3, parseColor('GN'), 'D+', 'P1', '28'),
        cd(4, parseColor('BK'), 'GND', null, '24')
      ],
      pairs: [pr('P1', 'Veri Çifti (D−/D+)', 2, 3, 'USB 2.0 diferansiyel veri')],
      twisted: true,
      shielded: true,
      shieldType: 'both',
      impedanceOhm: 90,
      odMm: 4.5,
      awg: '28',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'BK',
      jacketMaterial: 'PVC',
      schemaType: 'shielded-multicore',
      note: 'Yaygın yapı: 28 AWG bükümlü veri çifti + 24 AWG güç damarları ' +
        '(şartname güç damarı için 20–28 AWG aralığına izin verir). Empedans ' +
        '90 Ω ± %15 diferansiyeldir (yüksek hız). Ekran: alüminyum folyo + ' +
        'kalaylı bakır örgü + drenaj teli. Dış çap 4,5 mm tipiktir, yapıya göre ' +
        '4,0–5,0 mm arasında değişir.'
    },
    {
      id: 'usb3',
      name: 'USB 3.2 Gen 1 (USB 3.0) — SuperSpeed, 9 Damar',
      category: 'data',
      standard: 'USB 3.2 Specification (eski adıyla USB 3.0), Standard-A/B kablo',
      manufacturerExamples: ['Belden', 'Molex', 'Amphenol', 'L-com'],
      partPattern: 'USB3-SS-9C',
      conductorCount: 9,
      conductors: [
        cd(1, parseColor('RD'), 'VBUS (+5 V)', null, '24'),
        cd(2, parseColor('WH'), 'D−', 'P1', '28'),
        cd(3, parseColor('GN'), 'D+', 'P1', '28'),
        cd(4, parseColor('BK'), 'GND', null, '24'),
        cd(5, parseColor('BU'), 'SSRX− (StdA_SSRX−)', 'P2', '28'),
        cd(6, parseColor('YE'), 'SSRX+ (StdA_SSRX+)', 'P2', '28'),
        cd(7, parseColor('SR'), 'GND_DRAIN (SDP drenaj)', null, '28'),
        cd(8, parseColor('VT'), 'SSTX− (StdA_SSTX−)', 'P3', '28'),
        cd(9, parseColor('OG'), 'SSTX+ (StdA_SSTX+)', 'P3', '28')
      ],
      pairs: [
        pr('P1', 'USB 2.0 Veri Çifti', 2, 3, 'D−/D+ (geri uyumluluk)'),
        pr('P2', 'SuperSpeed Alım Çifti', 5, 6, 'SSRX− / SSRX+'),
        pr('P3', 'SuperSpeed Gönderim Çifti', 8, 9, 'SSTX− / SSTX+')
      ],
      twisted: true,
      shielded: true,
      shieldType: 'both',
      impedanceOhm: 90,
      odMm: null,
      awg: '28',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'BK',
      jacketMaterial: 'PVC',
      schemaType: 'shielded-multicore',
      note: 'SuperSpeed çiftleri (SSTX/SSRX) ayrı ayrı ekranlı diferansiyel ' +
        'çiftlerdir (SDP), 90 Ω diferansiyel. SS çiftlerinin DAMAR RENKLERİ ' +
        'şartnamede zorunlu değildir; burada yaygın uygulama (mavi/sarı = SSRX, ' +
        'mor/turuncu = SSTX) verilmiştir, üreticiye göre değişebilir. SS damar ' +
        'kesiti için şartname 26–30 AWG aralığını önerir. Dış çap yapıya göre ' +
        'çok değiştiğinden null bırakıldı.'
    },
    {
      id: 'rs485-stp',
      name: 'RS-485 — Ekranlı Bükümlü Çift (120 Ω)',
      category: 'data',
      standard: 'TIA/EIA-485-A (kablo yapısı şartname kapsamı dışındadır)',
      manufacturerExamples: ['Belden 9841', 'Lapp UNITRONIC', 'Helukabel'],
      partPattern: 'RS485-1P-24AWG-SH',
      conductorCount: 2,
      conductors: [
        cd(1, parseColor('WH'), 'A (TR−)', 'P1'),
        cd(2, parseColor('BK'), 'B (TR+)', 'P1')
      ],
      pairs: [pr('P1', 'Veri Çifti', 1, 2, 'RS-485 diferansiyel hat')],
      twisted: true,
      shielded: true,
      shieldType: 'foil',
      impedanceOhm: 120,
      odMm: null,
      awg: '24',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'GY',
      jacketMaterial: 'PVC',
      schemaType: 'stp',
      note: 'RS-485 için ZORUNLU damar rengi düzeni yoktur; burada yaygın ' +
        'siyah/beyaz çift (Belden 9841 tipi) verilmiştir. A/B adlandırması ' +
        'üreticiler arasında tutarsızdır — A hattının eksi (invert) uç olduğu ' +
        'varsayılmıştır, cihaz veri sayfasından DOĞRULAYIN. Ekran folyo + ' +
        'drenaj telidir; dış çap üreticiye göre değiştiğinden null bırakıldı.'
    },
    {
      id: 'profibus-dp-a',
      name: 'PROFIBUS DP Tip A — Ekranlı Bükümlü Çift (Mor Kılıf)',
      category: 'data',
      standard: 'IEC 61158 / IEC 61784, PROFIBUS DP kablo Tip A',
      manufacturerExamples: ['Siemens 6XV1830-0EH10', 'Belden 3079A', 'Lapp UNITRONIC BUS PB'],
      partPattern: 'PROFIBUS-A-1P-22AWG-SH',
      conductorCount: 2,
      conductors: [
        cd(1, parseColor('GN'), 'A (RxD/TxD-N)', 'P1'),
        cd(2, parseColor('RD'), 'B (RxD/TxD-P)', 'P1')
      ],
      pairs: [pr('P1', 'Veri Çifti', 1, 2, 'PROFIBUS RS-485 hattı')],
      twisted: true,
      shielded: true,
      shieldType: 'both',
      impedanceOhm: 150,
      odMm: 8.0,
      awg: '22',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'VT',
      jacketMaterial: 'PVC (mor)',
      schemaType: 'stp',
      note: 'Tip A kablo: karakteristik empedans 3–20 MHz aralığında 135–165 Ω ' +
        '(burada nominal 150 Ω verilmiştir), damar kesiti 0,34 mm² (≈22 AWG), ' +
        'ekran folyo + kalaylı bakır örgü. Yeşil = A, kırmızı = B damarıdır. ' +
        'Dış çap 8,0 mm yaygın DP kablosu (ör. 6XV1830-0EH10) değeridir; ' +
        'siparişe göre değişir.'
    },
    {
      id: 'can-j1939',
      name: 'CAN Bus — SAE J1939-11 Ekranlı Bükümlü Çift (120 Ω)',
      category: 'data',
      standard: 'ISO 11898-2 / SAE J1939-11 (ekranlı bükümlü çift)',
      manufacturerExamples: ['Belden', 'Lapp UNITRONIC BUS CAN', 'Helukabel'],
      partPattern: 'CAN-1P-18AWG-SH',
      conductorCount: 2,
      conductors: [
        cd(1, parseColor('YE'), 'CAN_H', 'P1'),
        cd(2, parseColor('GN'), 'CAN_L', 'P1')
      ],
      pairs: [pr('P1', 'CAN Veri Çifti', 1, 2, 'CAN_H / CAN_L')],
      twisted: true,
      shielded: true,
      shieldType: 'foil',
      impedanceOhm: 120,
      odMm: null,
      awg: '18',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'BK',
      jacketMaterial: 'PVC / PUR',
      schemaType: 'stp',
      note: 'Hat empedansı 120 Ω, her iki uçta 120 Ω sonlandırma direnci gerekir. ' +
        'Renkler SAE J1939 düzenidir (sarı = CAN_H, yeşil = CAN_L). DeviceNet ' +
        'farklı düzen kullanır (beyaz = CAN_H, mavi = CAN_L). Ekran folyo + ' +
        'drenaj telidir ve TEK noktadan topraklanır. Kılıf rengi ve dış çap ' +
        'üreticiye göre değiştiğinden dış çap null bırakıldı.'
    },
    {
      id: 'dmx512',
      name: 'DMX512 — 2 Çift + Ekran (120 Ω)',
      category: 'data',
      standard: 'ANSI E1.11 (DMX512-A), EIA-485 tabanlı',
      manufacturerExamples: ['Belden 9729', 'Belden 1583A (alternatif)', 'Cordial'],
      partPattern: 'DMX512-2P-24AWG-SH',
      conductorCount: 4,
      conductors: [
        cd(1, parseColor('WH'), 'Veri 1+ (XLR-5 pin 3)', 'P1'),
        cd(2, parseColor('BK'), 'Veri 1− (XLR-5 pin 2)', 'P1'),
        cd(3, parseColor('RD'), 'Veri 2+ (XLR-5 pin 5)', 'P2'),
        cd(4, parseColor('GN'), 'Veri 2− (XLR-5 pin 4)', 'P2')
      ],
      pairs: [
        pr('P1', 'Birincil Veri Çifti', 1, 2, 'Data Link 1'),
        pr('P2', 'İkincil Veri Çifti', 3, 4, 'Data Link 2 (isteğe bağlı)')
      ],
      twisted: true,
      shielded: true,
      shieldType: 'foil',
      impedanceOhm: 120,
      odMm: null,
      awg: '24',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'BK',
      jacketMaterial: 'PVC',
      schemaType: 'shielded-multicore',
      note: 'ANSI E1.11 düşük kapasiteli, 85–150 Ω arası empedanslı kablo ister; ' +
        'yaygın uygulama 120 Ω\'dur. 5 uçlu XLR: pin 1 = ekran/ortak, pin 2/3 = ' +
        'birincil çift, pin 4/5 = ikincil çift. DAMAR RENKLERİ STANDART DEĞİLDİR; ' +
        'burada yaygın bir düzen verilmiştir, kullanılan kablonun veri sayfasından ' +
        'doğrulayın. Mikrofon kablosu (yüksek kapasiteli) DMX için uygun değildir.'
    },
    {
      id: 'rs422-2pair',
      name: 'RS-422 — 2 Çift + Ekran (TX/RX, 120 Ω)',
      category: 'data',
      standard: 'TIA/EIA-422-B (kablo yapısı şartname kapsamı dışındadır)',
      manufacturerExamples: ['Belden 9729', 'Lapp UNITRONIC', 'Alpha Wire'],
      partPattern: 'RS422-2P-24AWG-SH',
      conductorCount: 4,
      conductors: [
        cd(1, parseColor('WH'), 'TX+ (A)', 'P1'),
        cd(2, parseColor('BK'), 'TX− (B)', 'P1'),
        cd(3, parseColor('RD'), 'RX+ (A)', 'P2'),
        cd(4, parseColor('GN'), 'RX− (B)', 'P2')
      ],
      pairs: [
        pr('P1', 'Gönderim Çifti', 1, 2, 'TX+ / TX−'),
        pr('P2', 'Alım Çifti', 3, 4, 'RX+ / RX−')
      ],
      twisted: true,
      shielded: true,
      shieldType: 'foil',
      impedanceOhm: 120,
      odMm: null,
      awg: '24',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'GY',
      jacketMaterial: 'PVC',
      schemaType: 'shielded-multicore',
      note: 'Tam çift yönlü (full-duplex) nokta-nokta bağlantı: bir çift gönderim, ' +
        'bir çift alım. DAMAR RENKLERİ STANDART DEĞİLDİR; burada yaygın bir düzen ' +
        'verilmiştir. Ekran folyo + drenaj telidir ve tek noktadan topraklanır.'
    }
  ];

  /* ================= 2) HAVACILIK / ASKERİ — MIL-DTL-27500 =================
   * Gösterim: M27500-<AWG><temel kablo kodu><damar sayısı><ekran kodu><kılıf kodu>
   *   örn. M27500-22TG2T14 : 22 AWG, TG temel kablo (kalaylı bakır/ETFE),
   *        2 damar, T = kalaylı bakır örgü ekran, 14 = ETFE kılıf.
   * Ekransız türevlerde ekran/kılıf kodu şartnamenin ek tablosundan seçilir;
   * o kodu DOĞRULAYAMADIĞIMIZ için ekransız kayıtlarda partPattern eksik
   * bırakılmış ve notta belirtilmiştir.
   *
   * Damar renkleri: şartname ek tablosuna göre siparişte belirlenir. Burada
   * yaygın beyaz / mavi / turuncu / yeşil sırası verilmiştir -> DOĞRULAYIN.
   */
  /* DAMAR RENK SIRASI — İLK DÖRDÜ NEDEN DOKUNULMADAN KALDI, SONRASI NEREDEN GELDİ
   *
   * İlk dört renk (beyaz / mavi / turuncu / yeşil) bu dosyada zaten vardı ve
   * baştan beri "DOĞRULANMALIDIR" diye işaretliydi; mevcut projelerde bu sırayla
   * üretilmiş kablolar bulunduğu için DEĞİŞTİRİLMEDİ.
   *
   * 5–10. renkler MIL-STD-681'in sayısal renk sırasından alındı (0 siyah,
   * 1 kahverengi, 2 kırmızı, 3 turuncu, 4 sarı, 5 yeşil, 6 mavi, 7 mor, 8 gri,
   * 9 beyaz) — ilk dörtte kullanılanlar atlanarak: siyah, kahverengi, kırmızı,
   * sarı, mor, gri. Bunlar askeri kablajın renk kodu standardının KENDİ
   * renkleridir, uydurma değildir; her biri data/colors.js'te milDigit ile
   * karşılığını taşır.
   *
   * SIRA YİNE DE BAĞLAYICI DEĞİLDİR: M27500'de damar renkleri şartnamenin
   * sıralı renk tablosuna göre SİPARİŞTE belirlenir. Buradaki dizi, tezgâhta
   * damar ayırt edilebilsin diye konmuş, birbirinden ayırt edilebilir ve
   * standart renklerden oluşan bir YER TUTUCUDUR. Her kaydın note alanında bu
   * açıkça yazılıdır.
   *
   * DİZİ 10'DA BİTİYOR — 11 VE 12. DAMAR BİLEREK YOK: MIL-STD-681'in düz
   * renkleri on tanedir; 11. damardan sonra şartnamenin şeritli (iki-üç renkli)
   * kombinasyonlarına geçilir ve HANGİ kombinasyonun kaçıncı damara düştüğünü
   * doğrulayamadık. Bu yüzden katalogda 12 damarlı türev YOKTUR: iki damara
   * rastgele şerit uydurmak, tezgâhta yanlış tele kontak kıvırtır. */
  const M27500_COLORS = ['WH', 'BU', 'OG', 'GN', 'BK', 'BN', 'RD', 'YE', 'VT', 'GY'];

  function buildM27500() {
    const out = [];
    /* 8 ve 10 damarlı türevlerde DIŞ ÇAP null kalır: HWireSpec o boyutlarda
     * kesin daire paketleme oranı olmadığı için çap üretmez (bkz.
     * data/wirespec.js multiOd). Çap uydurmak demet çapını ve ondan seçilen
     * kılıf ölçüsünü sessizce yanlışlardı. */
    [2, 3, 4, 6, 8, 10].forEach(function (n) {
      [true, false].forEach(function (shielded) {
        const conductors = [];
        for (let i = 0; i < n; i++) {
          conductors.push(cd(i + 1, parseColor(M27500_COLORS[i]), 'Damar ' + (i + 1),
            n === 2 ? 'P1' : null));
        }
        const schemaType = n === 2
          ? (shielded ? 'stp' : 'twisted-pair')
          : (n === 3 ? (shielded ? 'shielded-triple' : 'twisted-triple')
            : (shielded ? 'shielded-multicore' : 'multicore'));
        out.push({
          id: 'm27500-' + n + 'tg' + (shielded ? '-sh' : ''),
          name: 'M27500 — ' + n + ' Damar, Kalaylı Bakır / ETFE (TG)' +
            (shielded ? ', Örgü Ekranlı + Kılıflı' : ', Ekransız'),
          category: 'mil',
          standard: 'MIL-DTL-27500 (temel kablo: MIL-DTL-22759/16)',
          manufacturerExamples: ['Carlisle IT', 'TE Connectivity (Raychem)', 'Thermax', 'Nexans'],
          partPattern: shielded ? ('M27500-__TG' + n + 'T14') : null,
          conductorCount: n,
          conductors: conductors,
          pairs: n === 2 ? [pr('P1', 'Bükümlü Çift', 1, 2, 'Simetrik çift')] : [],
          twisted: true,
          shielded: shielded,
          shieldType: shielded ? 'braid' : null,
          impedanceOhm: null,
          odMm: null,                                   /* HWireSpec hesaplar */
          awg: '22',
          temperatureC: 150,
          voltageV: 600,
          jacketColor: shielded ? 'WH' : 'CL',
          jacketMaterial: shielded ? 'ETFE (kılıf kodu 14)' : 'Kılıfsız',
          schemaType: schemaType,
          wirespecTypeId: shielded ? ('M27500-' + n + 'TG') : null,
          /* Notun ilk yarısı 2/3/4 damarlı kayıtlarda KELİMESİ KELİMESİNE eskisi
           * gibi bırakıldı (o kayıtlar değiştirilmiyor); 6+ damarda renk cümlesi
           * gerçeğe uydurulmuş hâliyle yazılır, çünkü orada sıra dört renkten
           * ibaret değildir. */
          note: 'Damar AWG değeri parça numarasında seçilir (şartname 24–12 AWG); ' +
            'varsayılan 22 AWG verilmiştir. DAMAR RENKLERİ şartnamenin renk ' +
            'tablosuna göre siparişte belirlenir — ' +
            (n <= 4
              ? 'buradaki beyaz/mavi/turuncu/yeşil sırası DOĞRULANMALIDIR. '
              : 'buradaki sıra (ilk dördü beyaz/mavi/turuncu/yeşil, sonrası ' +
                'MIL-STD-681 renk sırasından siyah/kahverengi/kırmızı/sarı/mor/gri) ' +
                'bir YER TUTUCUDUR ve DOĞRULANMALIDIR. ') +
            (shielded
              ? (n <= 7
                ? 'Dış çap HWireSpec üzerinden geometriden HESAPLANIR (tablo değeri değildir); ' +
                  'ekran kalaylı bakır örgü, kılıf ETFE\'dir.'
                : 'DIŞ ÇAP BİLİNMİYOR: 7 damardan büyük demetlerde eşit çaplı dairelerin ' +
                  'kesin paketleme oranı yoktur, çap tahmin edilirdi — üretici kataloğundan ' +
                  'girin. Ekran kalaylı bakır örgü, kılıf ETFE\'dir.')
              : 'Ekransız türevin ekran/kılıf kodunu doğrulayamadığımız için parça ' +
                'numarası kalıbı ve dış çap boş bırakılmıştır.')
        });
      });
    });
    return out;
  }

  /* ================= 3) HAVACILIK / ASKERİ — Koaksiyel =================
   * Dış çap ve empedans değerleri yaygın katalog nominal değerleridir ve
   * HWireSpec tablosuyla tutarlıdır. İç iletken rengi "gümüş" olarak verilir;
   * gerçekte çıplak (gümüş/kalay kaplı bakır) iletkendir, renk kodu yoktur.
   */
  function coax(o) {
    return {
      template: !!o.template,
      id: o.id,
      name: o.name,
      category: 'mil',
      standard: o.standard,
      manufacturerExamples: ['Times Microwave', 'Habia', 'Huber+Suhner', 'Belden'],
      partPattern: o.partPattern,
      conductorCount: 1,
      conductors: [cd(1, parseColor('SR'), 'İç iletken (Center)', null, o.awg)],
      pairs: [],
      twisted: false,
      shielded: true,
      shieldType: o.shieldType || 'braid',
      impedanceOhm: o.impedanceOhm,
      odMm: o.odMm,
      awg: o.awg,
      temperatureC: o.temperatureC,
      voltageV: null,
      jacketColor: o.jacketColor,
      jacketMaterial: o.jacketMaterial,
      schemaType: 'coax',
      wirespecTypeId: o.wirespecTypeId || null,
      note: o.note
    };
  }

  const RAW_COAX = [
    coax({
      id: 'rg58', name: 'RG-58 C/U — 50 Ω Koaksiyel',
      standard: 'MIL-DTL-17 (RG-58 C/U)', partPattern: 'M17/28-RG058',
      awg: '20', impedanceOhm: 50, odMm: 4.95, temperatureC: null,
      jacketColor: 'BK', jacketMaterial: 'PVC', shieldType: 'braid',
      note: 'Tek kat kalaylı bakır örgü ekran, PE dielektrik. İç iletken 19 telli ' +
        '≈20 AWG. Gerilim sınıfı ve sıcaklık aralığı üreticiye göre değiştiğinden ' +
        'null bırakıldı (PVC kılıf, tipik olarak düşük sıcaklık sınıfı). Bu tip ' +
        'HWireSpec tablosunda YOKTUR; dış çap yaygın katalog değeridir.'
    }),
    coax({
      id: 'rg316', name: 'RG-316 — 50 Ω Minyatür Koaksiyel (PTFE)',
      standard: 'MIL-DTL-17/113 (M17/113-RG316)', partPattern: 'M17/113-RG316',
      awg: '26', impedanceOhm: 50, odMm: 2.49, temperatureC: 200,
      jacketColor: 'BN', jacketMaterial: 'FEP', shieldType: 'braid',
      wirespecTypeId: 'RG-316',
      note: 'Gümüş kaplı bakır iletken ve örgü, PTFE dielektrik, FEP kılıf. ' +
        'Havacılıkta yaygın minyatür RF kablosu. Birim ağırlık HWireSpec\'te ' +
        'BİLİNMİYOR olarak işaretlidir, üretici kataloğundan girilmelidir.'
    }),
    coax({
      id: 'rg179', name: 'RG-179 — 75 Ω Video Koaksiyel (PTFE)',
      standard: 'MIL-DTL-17/94 (M17/94-RG179)', partPattern: 'M17/94-RG179',
      awg: '30', impedanceOhm: 75, odMm: 2.54, temperatureC: 200,
      jacketColor: 'WH', jacketMaterial: 'FEP', shieldType: 'braid',
      wirespecTypeId: 'RG-179',
      note: '75 Ω video/veri uygulamaları. İç iletken 7 telli gümüş kaplı bakır ' +
        '≈30 AWG. Kılıf rengi üreticiye göre değişir (beyaz veya kahverengi FEP).'
    }),

    /* ---- EK KOAKSİYEL KAYITLARI ----
     * Dördü de HWireSpec'te ZATEN tanımlı tiplerdir; buradaki kayıtlar onların
     * katalog karşılığıdır ve dış çapları HWireSpec ile BİREBİR aynıdır
     * (kendi testimiz iki tarafı karşılaştırarak bunu bekçiler).
     *
     * İÇ İLETKEN KESİTİ — neden "≈" ile yazıldı: RG tiplerinin iç iletkeni
     * çoğu zaman AWG tablosunun ara değerlerine düşer (RG-142/RG-400 ≈ 19 AWG,
     * RG-59 ≈ 23 AWG). Uygulamanın AWG tablosunda 19 ve 23 YOKTUR. Bu
     * durumlarda TABLODAKİ DAHA İNCE değer seçildi — akım kapasitesi kesitle
     * arttığı için ince tarafa yuvarlamak Kural Denetimi'ni MUHAFAZAKÂR yapar;
     * kalın tarafa yuvarlamak gerçekte taşınamayacak bir akımı onaylatırdı.
     * Aynı yaklaşım cat6 kaydında da yazılıdır.
     *
     * BİRİM AĞIRLIK: hepsinde HWireSpec'te null — bu dosyada da bir kütle alanı
     * yoktur, duruş korundu. Kullanıcı denetçideki g/m alanından girer.
     */
    coax({
      id: 'rg142', name: 'RG-142 B/U — 50 Ω Çift Ekranlı Koaksiyel (PTFE)',
      standard: 'MIL-DTL-17/60 (M17/60-RG142)', partPattern: 'M17/60-RG142',
      awg: '20', impedanceOhm: 50, odMm: 4.95, temperatureC: 200,
      jacketColor: 'BN', jacketMaterial: 'FEP', shieldType: 'braid',
      wirespecTypeId: 'RG-142',
      note: 'ÇİFT kat gümüş kaplı bakır örgü ekran, PTFE dielektrik — RG-58\'in ' +
        'aynı dış çaptaki yüksek sıcaklık ve yüksek ekranlama karşılığıdır. ' +
        'İç iletken masif, gümüş kaplı bakır kaplı çelik, gerçekte ≈19 AWG; ' +
        'AWG tablosunda 19 bulunmadığı için MUHAFAZAKÂR yönde 20 AWG verilmiştir. ' +
        'Birim ağırlık HWireSpec\'te BİLİNMİYOR olarak işaretlidir.'
    }),
    coax({
      id: 'rg400', name: 'RG-400/U — 50 Ω Çift Ekranlı Koaksiyel (Örgü İletken)',
      standard: 'MIL-DTL-17/128 (M17/128-RG400)', partPattern: 'M17/128-RG400',
      awg: '20', impedanceOhm: 50, odMm: 4.95, temperatureC: 200,
      jacketColor: 'BN', jacketMaterial: 'FEP', shieldType: 'braid',
      wirespecTypeId: 'RG-400',
      note: 'RG-142 ile aynı dış çap ve empedans; farkı İÇ İLETKENİN ÖRGÜ olmasıdır, ' +
        'bu yüzden tekrarlı bükülmeye RG-142\'den daha dayanıklıdır — hareketli ' +
        'bölümlerde ve dar kıvrımlı güzergâhlarda tercih edilir. İç iletken 19 telli ' +
        'gümüş kaplı bakır, gerçekte ≈19 AWG; tabloda 19 bulunmadığı için ' +
        'MUHAFAZAKÂR yönde 20 AWG verilmiştir. Birim ağırlık BİLİNMİYOR.'
    }),
    coax({
      id: 'rg59', name: 'RG-59 B/U — 75 Ω Video Koaksiyel (Polietilen)',
      standard: 'MIL-DTL-17 (RG-59 B/U)', partPattern: null,
      awg: '24', impedanceOhm: 75, odMm: 6.15, temperatureC: null,
      jacketColor: 'BK', jacketMaterial: 'PVC', shieldType: 'braid',
      wirespecTypeId: 'RG-59',
      note: '75 Ω baseband video. Dielektrik POLİETİLENDİR (PTFE değil), bu yüzden ' +
        'sıcaklık sınıfı düşüktür ve kılıfa bağlı olarak değiştiğinden null bırakıldı — ' +
        'motor bölmesi gibi sıcak bölgelerde RG-179 tercih edilmelidir. Slash numarası ' +
        'doğrulanamadığı için parça numarası kalıbı boş bırakıldı. İç iletken masif, ' +
        'gerçekte ≈23 AWG; tabloda 23 bulunmadığı için MUHAFAZAKÂR yönde 24 AWG verildi.'
    }),
    coax({
      id: 'rg401', name: 'RG-401/U — 50 Ω Yarı Sert (Semi-Rigid) Koaksiyel',
      standard: 'MIL-DTL-17 (RG-401)', partPattern: null,
      awg: '14', impedanceOhm: 50, odMm: 6.35, temperatureC: 200,
      jacketColor: 'SR', jacketMaterial: 'Kılıfsız — çıplak bakır dış iletken borusu',
      shieldType: 'braid', wirespecTypeId: 'RG-401',
      note: 'YARI SERT: dış iletkeni örgü değil MASİF BAKIR BORUDUR ve kablo bükülmez, ' +
        'tezgâhta kalıpla şekillendirilir. Demet içine serbestçe alınamaz; güzergâh ' +
        'planlanırken bu dikkate alınmalıdır. Ekran tipi kayıtta "örgü" seçilmiştir ' +
        'çünkü katalogda boru için ayrı bir seçenek yoktur — gerçek yapı borudur ve ' +
        '%100 kapsama sağlar. İç iletken masif gümüş kaplı bakır, ≈14 AWG. ' +
        'Kılıfı yoktur; renk alanı çıplak metal yüzeyi temsil eder. Birim ağırlık BİLİNMİYOR.'
    })
  ];

  /* ================= 4) GÜÇ / ENDÜSTRİYEL ================= */

  const RAW_POWER = [
    {
      id: 'mains-3core',
      name: 'Şebeke Gücü 3 Damar (L / N / PE) — IEC Renk Düzeni',
      category: 'power',
      standard: 'IEC 60446 / EN 60445 renk düzeni; kablo: H05VV-F (HD 21.5)',
      manufacturerExamples: ['Lapp ÖLFLEX', 'Helukabel', 'Nexans', 'Prysmian'],
      partPattern: 'H05VV-F 3G1.5',
      conductorCount: 3,
      conductors: [
        cd(1, parseColor('BN'), 'L (Faz)'),
        cd(2, parseColor('BU'), 'N (Nötr)'),
        cd(3, parseColor('GNYE'), 'PE (Koruma Toprağı)')
      ],
      pairs: [],
      twisted: false,
      shielded: false,
      shieldType: null,
      impedanceOhm: null,
      odMm: null,
      awg: '16',
      temperatureC: 70,
      voltageV: 500,
      jacketColor: 'BK',
      jacketMaterial: 'PVC',
      schemaType: 'multicore',
      note: 'IEC 60446 / EN 60445: kahverengi = faz, mavi = nötr, yeşil-sarı = ' +
        'koruma toprağı. Yeşil-sarı damar SADECE koruma iletkeni olarak ' +
        'kullanılabilir. H05VV-F sınıfı 300/500 V ve 70 °C PVC içindir. ' +
        'Kesit 1,5 mm² ≈ 16 AWG olarak verilmiştir (tam karşılık 15,5 AWG). ' +
        'Dış çap kesite ve damar sayısına göre değiştiğinden null bırakıldı.'
    },
    {
      id: 'motor-4core-shielded',
      name: 'Ekranlı Motor / Sürücü (VFD) Kablosu — 4 Damar + Ekran',
      category: 'power',
      standard: 'IEC 60445 renk düzeni; EMC uyumlu sürücü besleme kablosu (0,6/1 kV)',
      manufacturerExamples: ['Lapp ÖLFLEX SERVO / CLASSIC CY', 'Helukabel TOPFLEX', 'Prysmian'],
      partPattern: 'MOTOR-4G2.5-CY',
      conductorCount: 4,
      conductors: [
        cd(1, parseColor('BN'), 'L1 / U'),
        cd(2, parseColor('BK'), 'L2 / V'),
        cd(3, parseColor('GY'), 'L3 / W'),
        cd(4, parseColor('GNYE'), 'PE (Koruma Toprağı)')
      ],
      pairs: [],
      twisted: false,
      shielded: true,
      shieldType: 'braid',
      impedanceOhm: null,
      odMm: null,
      awg: '14',
      temperatureC: 90,
      voltageV: 1000,
      jacketColor: 'BK',
      jacketMaterial: 'PVC / PUR',
      schemaType: 'shielded-multicore',
      note: 'Üç faz + koruma toprağı. Renkler IEC 60445 / HD 308 S2 düzenidir ' +
        '(L1 kahverengi, L2 siyah, L3 gri, PE yeşil-sarı). Ekran kalaylı bakır ' +
        'örgüdür (tipik %85 kapsama); folyo + örgü kullanan türevler de vardır. ' +
        'EMC için ekran sürücü ve motor tarafında 360° sonlandırılmalıdır. ' +
        'Kesit 2,5 mm² ≈ 14 AWG olarak verilmiştir; sıcaklık değeri XLPE ' +
        'yalıtımlı türevler içindir, PVC yalıtımlı türevler 70 °C\'dir. ' +
        'Dış çap kesite göre değiştiğinden null bırakıldı.'
    }
  ];

  /* ================= 4b) VERİ YOLU KABLOLARI =================
   *
   * KATEGORİ SEÇİMİ — bilinçli: bu üç kayıt askeri/havacılık kaynaklı olsa da
   * 'data' (Ağ / Veri) kategorisine konmuştur, çünkü kullanıcı bir VERİ YOLU
   * kablosunu ararken CAN, PROFIBUS ve RS-485'in yanına bakar; hepsi aynı işi
   * yapan, sonlandırma direnci ve empedansıyla seçilen kablolardır. Kategori
   * "hangi sektör" değil "hangi işlev" sorusunu yanıtlar.
   *
   * NE KESİN, NE DEĞİL
   *   · MIL-STD-1553B : empedans KESİN (1 MHz'te 70–85 Ω, nominal 78 Ω).
   *       Dış çap, sıcaklık ve gerilim üreticiye göre değişir -> null.
   *   · ARINC 429     : ekranlı bükümlü çift olduğu kesin; karakteristik
   *       empedansı için tek bir zorunlu değer DOĞRULANAMADI -> null.
   *       Uydurulmuş bir empedans, hat sonlandırma kararını yanlışlardı.
   *   · ARINC 664 P2  : Ethernet olduğu için diferansiyel empedans 100 Ω'dur;
   *       quadrax yapısı (tek ekran altında 2 çift) da kesindir.
   *
   * DAMAR RENKLERİ ÜÇÜNDE DE ZORUNLU DEĞİLDİR. Buradaki renkler yaygın
   * kullanımdır ve her kaydın note alanında bu AÇIKÇA yazılıdır — RS-485 /
   * DMX512 kayıtlarındaki duruşun aynısı. Damar kesitleri de siparişte
   * belirlenir; kayıtta bir VARSAYILAN verilmiştir (kesit alanı boş
   * bırakılamıyor), notta belirtilmiştir.
   */
  const RAW_DATABUS = [
    {
      id: 'mil1553-twinax',
      name: 'MIL-STD-1553B Veri Yolu — Ekranlı Bükümlü Çift (Twinax, 78 Ω)',
      category: 'data',
      standard: 'MIL-STD-1553B — veri yolu kablosu (1 MHz\'te 70–85 Ω, nominal 78 Ω)',
      manufacturerExamples: ['Carlisle IT', 'Thermax', 'Habia Cable', 'TE Connectivity (Raychem)'],
      partPattern: null,
      conductorCount: 2,
      conductors: [
        cd(1, parseColor('WH'), 'Veri A (Bus A / HI)', 'P1'),
        cd(2, parseColor('BK'), 'Veri B (Bus B / LO)', 'P1')
      ],
      pairs: [pr('P1', 'Veri Yolu Çifti', 1, 2, 'Diferansiyel veri yolu (Manchester II)')],
      twisted: true,
      shielded: true,
      shieldType: 'braid',
      impedanceOhm: 78,
      odMm: null,
      awg: '22',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'WH',
      jacketMaterial: 'ETFE / PTFE (siparişe göre)',
      schemaType: 'stp',
      wirespecTypeId: 'MIL-1553-TWINAX',
      note: 'Veri yolu her iki uçta hattın karakteristik empedansına eşit dirençle ' +
        'sonlandırılır; kol (stub) uzunlukları şartnamenin sınırları içinde kalmalıdır. ' +
        'Ekran örgüdür ve şartnamenin istediği kapsama oranını sağlamalıdır. ' +
        'DAMAR RENKLERİ ZORUNLU DEĞİLDİR — buradaki beyaz/siyah düzen yaygın ' +
        'kullanımdır, kullanılan kablonun veri sayfasından doğrulayın. Damar kesiti ' +
        'siparişte seçilir; varsayılan 22 AWG verilmiştir. Dış çap, sıcaklık ve ' +
        'gerilim sınıfı üreticiye göre değiştiğinden null bırakıldı.'
    },
    {
      id: 'arinc429-stp',
      name: 'ARINC 429 — Ekranlı Bükümlü Çift (Aviyonik Veri Yolu)',
      category: 'data',
      standard: 'ARINC 429 (Mark 33 DITS) — ekranlı bükümlü çift',
      manufacturerExamples: ['Carlisle IT', 'Thermax', 'Habia Cable', 'Nexans'],
      partPattern: null,
      conductorCount: 2,
      conductors: [
        cd(1, parseColor('WH'), 'Hat A (Data A / HI)', 'P1'),
        cd(2, parseColor('BK'), 'Hat B (Data B / LO)', 'P1')
      ],
      pairs: [pr('P1', 'Veri Çifti', 1, 2, 'ARINC 429 diferansiyel hat')],
      twisted: true,
      shielded: true,
      shieldType: 'braid',
      impedanceOhm: null,
      odMm: null,
      awg: '24',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'WH',
      jacketMaterial: 'ETFE (siparişe göre)',
      schemaType: 'stp',
      wirespecTypeId: null,
      note: 'Tek verici, en çok yirmi alıcı; hat tek yönlüdür ve verici uçtan sürülür. ' +
        'Ekran HER İKİ UÇTA gövdeye sonlandırılır (şartnamenin istediği düzen budur). ' +
        'KARAKTERİSTİK EMPEDANS için tek bir zorunlu değer doğrulanamadığından null ' +
        'bırakıldı — sonlandırma kararı vermeden önce kablonun veri sayfasına bakın. ' +
        'DAMAR RENKLERİ ZORUNLU DEĞİLDİR. Damar kesiti siparişte seçilir; varsayılan ' +
        '24 AWG verilmiştir.'
    },
    {
      id: 'afdx-quadrax',
      name: 'ARINC 664 P2 (AFDX) — Quadrax, 2 Çift 100 Ω',
      category: 'data',
      standard: 'ARINC 664 Part 2 — quadrax havacılık Ethernet kablosu (100 Ω diferansiyel)',
      manufacturerExamples: ['Carlisle IT', 'Amphenol', 'TE Connectivity', 'Habia Cable'],
      partPattern: null,
      conductorCount: 4,
      conductors: [
        cd(1, parseColor('WH'), 'TX+ (Gönderim +)', 'P1'),
        cd(2, parseColor('OG'), 'TX− (Gönderim −)', 'P1'),
        cd(3, parseColor('GN'), 'RX+ (Alım +)', 'P2'),
        cd(4, parseColor('BU'), 'RX− (Alım −)', 'P2')
      ],
      pairs: [
        pr('P1', 'Gönderim Çifti', 1, 2, 'TX+ / TX−'),
        pr('P2', 'Alım Çifti', 3, 4, 'RX+ / RX−')
      ],
      twisted: true,
      shielded: true,
      shieldType: 'braid',
      impedanceOhm: 100,
      odMm: null,
      awg: '24',
      temperatureC: null,
      voltageV: null,
      jacketColor: 'WH',
      jacketMaterial: 'ETFE (siparişe göre)',
      schemaType: 'shielded-multicore',
      wirespecTypeId: null,
      note: 'Quadrax: tek ekran ve tek kılıf altında iki bükümlü çift (gönderim + alım), ' +
        'quadrax kontakla sonlandırılır. Ethernet olduğu için çift başına diferansiyel ' +
        'empedans 100 Ω\'dur. DAMAR RENKLERİ ŞARTNAMEDE ZORUNLU DEĞİLDİR; buradaki ' +
        'düzen yaygın kullanımdır, kablonun veri sayfasından doğrulayın. Dış çap ve ' +
        'sıcaklık sınıfı üreticiye göre değiştiğinden null bırakıldı.'
    }
  ];

  /* ================= 4c) ÇOK DAMARLI KONTROL KABLOLARI (DIN 47100) =========
   *
   * DAYANAK: DIN 47100, çok damarlı kabloların damar RENK SIRASINI tanımlar.
   * Sıra bir üretici tercihi değil, standardın kendisidir; bu yüzden aşağıdaki
   * on iki renk UYDURULMUŞ DEĞİLDİR ve tezgâhta damar ayırt etmenin dayanağıdır:
   *   1 beyaz · 2 kahverengi · 3 yeşil · 4 sarı · 5 gri · 6 pembe · 7 mavi ·
   *   8 kırmızı · 9 siyah · 10 mor · 11 gri/pembe · 12 kırmızı/mavi
   * Tablo 12'de KESİLMİŞTİR: standart 20 damara kadar devam eder ama 13'ten
   * sonrası çift renkli kombinasyonlardır ve sırasından emin olunmadığı için
   * yazılmadı. Eksik tablo, yanlış tablodan iyidir.
   *
   * NEYİN SAYISI YOK VE NEDEN
   *   · odMm      : dış çap hem damar sayısına hem de KESİTE bağlıdır; kayıt
   *       kesiti siparişte belirlediği için tek bir nominal değer verilemez.
   *   · voltageV  : bu yapıdaki kablolar 250 V ile 500 V arasında farklı
   *       sınıflarda üretilir; sınıf üreticinin veri sayfasındadır. Yanlış bir
   *       gerilim sınıfı, Kural Denetimi'nin gerilim kuralını sessizce
   *       yanlışlardı (bkz. core/drc.js 'wire-voltage-over-cable').
   *   · temperatureC : kılıf bileşimine göre değişir (tipik PVC 70 °C, esnek
   *       türevler 80 °C) -> tek değer verilmedi.
   * Damar kesiti için bir VARSAYILAN gerekiyordu (kesit alanı boş bırakılamaz);
   * en yaygın ölçü olan 0,34 mm² ≈ 22 AWG seçildi ve notta belirtildi.
   *
   * EKRAN: ekranlı türevde kalaylı bakır örgü + drenaj teli yaygındır; ekran
   * TEK NOKTADAN topraklanır (iki uçtan topraklama toprak döngüsü üretir,
   * Kural Denetimi bunu ayrıca bildirir).
   */
  const DIN47100_COLORS = [
    'WH', 'BN', 'GN', 'YE', 'GY', 'PK', 'BU', 'RD', 'BK', 'VT', 'GY/PK', 'RD/BU'
  ];

  function buildControlCables() {
    const out = [];
    [2, 3, 4, 6, 8, 12].forEach(function (n) {
      [true, false].forEach(function (shielded) {
        const conductors = [];
        for (let i = 0; i < n; i++) {
          /* Damar işlevi kabloya değil PROJEYE aittir (bu bir kontrol kablosudur,
           * sinyali kullanıcı atar); bu yüzden yalnızca sıra numarası yazılır. */
          conductors.push(cd(i + 1, parseColor(DIN47100_COLORS[i]), 'Damar ' + (i + 1)));
        }
        out.push({
          id: 'control-' + n + 'c-din47100' + (shielded ? '-sh' : ''),
          name: 'Kontrol Kablosu ' + n + ' Damar (DIN 47100 renk sırası)' +
            (shielded ? ' — Örgü Ekranlı' : ' — Ekransız'),
          category: 'power',
          standard: 'DIN 47100 damar renk sırası; kablo yapısı: ' +
            (shielded ? 'ekranlı esnek kontrol kablosu (LiYCY tipi)' : 'esnek kontrol kablosu (LiYY tipi)'),
          manufacturerExamples: ['Lapp UNITRONIC LiYY / LiYCY', 'Helukabel', 'Igus chainflex', 'Belden'],
          partPattern: (shielded ? 'LiYCY ' : 'LiYY ') + n + ' × 0,34',
          conductorCount: n,
          conductors: conductors,
          pairs: [],
          twisted: false,
          shielded: shielded,
          shieldType: shielded ? 'braid' : null,
          impedanceOhm: null,
          odMm: null,
          awg: '22',
          temperatureC: null,
          voltageV: null,
          jacketColor: 'GY',
          jacketMaterial: 'PVC',
          schemaType: shielded ? 'shielded-multicore' : 'multicore',
          wirespecTypeId: null,
          note: 'Damar renkleri DIN 47100 sırasındadır (1 beyaz, 2 kahverengi, 3 yeşil, ' +
            '4 sarı, 5 gri, 6 pembe, 7 mavi, 8 kırmızı, 9 siyah, 10 mor, 11 gri/pembe, ' +
            '12 kırmızı/mavi). Damarlar bükümlü DEĞİLDİR, çift tanımı yoktur. ' +
            (shielded
              ? 'Ekran kalaylı bakır örgü + drenaj telidir ve TEK NOKTADAN topraklanır. '
              : 'Ekransız türev EMI\'ye açıktır; sürücü / motor yakınında ekranlı türevi seçin. ') +
            'Damar kesiti siparişte seçilir; varsayılan 0,34 mm² ≈ 22 AWG verilmiştir. ' +
            'Dış çap kesite ve damar sayısına, gerilim ve sıcaklık sınıfı da kılıf ' +
            'bileşimine bağlı olduğundan null bırakıldı — üretici veri sayfasından girin.'
        });
      });
    });
    return out;
  }

  /* ================= 5) Normalleştirme ================= */

  const CATEGORY_IDS = CATEGORIES.map((c) => c.id);
  const SHIELD_IDS = SHIELD_TYPES.map((s) => s.id);

  function normalize(o) {
    /* awgFixed: damarın kesiti kayıtta AYRICA belirtilmişse (ör. USB 2.0'da
     * güç damarı 24, veri damarı 28 AWG) kullanıcı kesit ezmesi bu damarı
     * etkilemez; belirtilmemişse kaydın genel kesiti kullanılır. */
    const conductors = (o.conductors || []).map((c) => ({
      num: String(c.num),
      awg: c.awg || o.awg || null,
      awgFixed: c.awg != null,
      color: { base: (c.color && c.color.base) || '', stripe: (c.color && c.color.stripe) || '' },
      fn: c.fn || '',
      pair: c.pair || null
    }));
    return {
      template: !!o.template,
      id: o.id,
      name: o.name,
      category: o.category,
      standard: o.standard || null,
      manufacturerExamples: (o.manufacturerExamples || []).slice(),
      ...(o.manufacturer ? { manufacturer: o.manufacturer } : {}),
      ...(o.partNumber ? { partNumber: o.partNumber } : {}),
      partPattern: o.partPattern || null,
      conductorCount: o.conductorCount,
      pairs: (o.pairs || []).map((p) => ({
        id: p.id,
        tr: p.tr || '',
        conductors: p.conductors.slice(),
        fn: p.fn || '',
        twistPerMeter: p.twistPerMeter != null ? p.twistPerMeter : null
      })),
      shielded: !!o.shielded,
      shieldType: o.shielded ? (o.shieldType || null) : null,
      twisted: o.twisted != null ? !!o.twisted : ((o.pairs || []).length > 0),
      impedanceOhm: o.impedanceOhm != null ? o.impedanceOhm : null,
      odMm: o.odMm != null ? o.odMm : null,
      awg: o.awg || null,
      temperatureC: o.temperatureC != null ? o.temperatureC : null,
      voltageV: o.voltageV != null ? o.voltageV : null,
      jacketColor: o.jacketColor ?? 'BK',
      jacketMaterial: o.jacketMaterial || null,
      schemaType: o.schemaType || 'multicore',
      wirespecTypeId: o.wirespecTypeId || null,
      conductors: conductors,
      note: o.note || '', source: o.source || null, pitchMm: o.pitchMm == null ? null : o.pitchMm,
      ...(o.sourceCheckedAt ? { sourceCheckedAt: o.sourceCheckedAt } : {}),
      ...(o.checkedFields ? { checkedFields: o.checkedFields.slice() } : {}),
      ...(typeof o.verified === 'boolean' ? { verified: o.verified } : {})
    };
  }

  // Marka veya ürün seçilmeden yalnızca damar sayısı bilinen tasarım şablonları.
  const RAW_FLAT = [10, 16, 20, 26, 34, 40].map((n) => ({
    template: true, id: 'flat-' + n, name: n + ' damarlı şerit (flat/ribbon) kablo', category: 'flat',
    conductorCount: n, schemaType: 'ribbon', awg: null,
    conductors: Array.from({ length: n }, (_, i) => cd(i + 1, parseColor(''), 'Damar ' + (i + 1))),
    note: 'Konektörsüz kablo şablonu. Kesit, renk, parça numarası ve ölçüler üretici verisinden girilmelidir.'
  }));

  const CATALOG = []
    .concat(RAW_FLAT, build3MFlat(), RAW_DATA, RAW_DATABUS, buildM27500(), RAW_COAX, RAW_POWER,
      buildControlCables(), window.HLibraryDocumented?.cables || [])
    .map(normalize);

  function build3MFlat() {
    // TS-0080-B sayfa 2'de listelenen kodlar; rulonun ambalaj boyu ayrıca seçilir.
    return [6,8,9,10,12,14,15,16,20,24,25,26,30,34,36,37,40,44,50,60,64].map(n=>({
      id:'3m-3365-'+n,name:'3M 3365/'+String(n).padStart(2,'0')+' · '+n+' damarlı flat kablo',
      category:'flat',schemaType:'ribbon',conductorCount:n,awg:'28',shielded:false,twisted:false,
      manufacturerExamples:['3M'],partPattern:'3365/'+String(n).padStart(2,'0'),
      jacketMaterial:'PVC',jacketColor:'GY',voltageV:null,odMm:null,temperatureC:null,
      source:'https://multimedia.3m.com/mws/media/22052O/3m-round-conductor-flat-cable-050in-3365-series-ts0080.pdf',pitchMm:1.27,
      conductors:Array.from({length:n},(_,i)=>cd(i+1,{base:'GY',stripe:i===0?'RD':''},'Damar '+(i+1))),
      note:'3M TS-0080-B: 28 AWG, 7×36 kalaylı bakır, 1,27 mm adım; standart gri PVC, ilk damarda kırmızı kenar işareti. '+
        'Kesilerek kullanılan konektörsüz kablo. Bölge/sertifika gerilimleri farklı olduğundan tek gerilim atanmadı; '+
        'nihai siparişte rulo boyu ve SF/renk seçenekleri ayrıca belirlenmelidir. Kaynak kontrolü: 2026-09-09.'
    }));
  }

  const BY_ID = {};
  CATALOG.forEach((e) => { BY_ID[e.id] = e; });

  /* ================= 6) Sorgular ================= */

  /* Türkçe karakterleri sadeleştirerek küçük harfe indirger. */
  function norm(s) {
    return String(s == null ? '' : s).toLocaleLowerCase('tr')
      .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
      .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
  }

  function findById(id) {
    if (!id) return null;
    return all().find(e=>e.id===String(id)) || null;
  }

  function all() {
    if(!window.HLibrary || !HLibrary.effectiveEntries) return CATALOG.slice();
    return HLibrary.effectiveEntries('cable',CATALOG).map(e=>{
      if(!e.custom) return e;
      const raw=Object.assign({},e,{
        category:e.category || 'power', partPattern:e.partPattern || e.partNumber || null,
        schemaType:e.schemaType || (e.category==='flat'?'ribbon':'multicore'),
        manufacturerExamples:e.manufacturerExamples || (e.manufacturer?[e.manufacturer]:[]),
        template:e.template || !e.awg,
        conductors:e.conductors || Array.from({length:e.conductorCount || 1},(_,i)=>({num:String(i+1),color:{base:'',stripe:''}}))
      });
      return Object.assign({},e,normalize(raw),{
        catalogConstructionUnknown: !Number(e.conductorCount) || (!e.schemaType && e.category !== 'flat')
      });
    });
  }

  /* Kayıt kimliği ya da kaydın kendisi kabul edilir. */
  function resolve(ref) {
    if (!ref) return null;
    if (typeof ref === 'string') return findById(ref);
    if (typeof ref === 'object' && Array.isArray(ref.conductors)) return ref;
    return null;
  }

  function categories() {
    return CATEGORIES.map((c) => ({
      id: c.id,
      tr: c.tr,
      count: all().filter((e) => e.category === c.id).length
    }));
  }

  function categoryLabel(id) {
    const c = CATEGORIES.find((x) => x.id === (id && id.id ? id.id : id));
    return c ? c.tr : '';
  }

  function shieldTypeLabel(id) {
    const s = SHIELD_TYPES.find((x) => x.id === id);
    return s ? s.tr : '';
  }

  function byCategory(cat) {
    const id = (cat && cat.id) ? cat.id : cat;
    if (!id || CATEGORY_IDS.indexOf(String(id)) < 0) return [];
    return all().filter((e) => e.category === String(id));
  }

  /* Boş sorgu tüm kataloğu döndürür (süzgeç davranışı). */
  function search(q) {
    const s = norm(q).trim();
    if (!s) return all();
    const words = s.split(/\s+/);
    return all().filter((e) => {
      const hay = norm([
        e.id, e.name, e.standard, e.partPattern, e.note,
        categoryLabel(e.category),
        e.manufacturerExamples.join(' '),
        e.conductors.map((c) => c.fn).join(' '),
        e.impedanceOhm != null ? (e.impedanceOhm + ' ohm') : ''
      ].join(' '));
      return words.every((w) => hay.indexOf(w) >= 0);
    });
  }

  /* Damar işlev listesi: ['VBUS', 'D−', 'D+', 'GND'] gibi. */
  function conductorFunctions(ref) {
    const e = resolve(ref);
    if (!e) return [];
    return e.conductors.map((c) => c.fn);
  }

  /* Bir çiftin damar kayıtları. */
  function pairConductors(ref, pairId) {
    const e = resolve(ref);
    if (!e) return [];
    const p = e.pairs.find((x) => x.id === pairId);
    if (!p) return [];
    return p.conductors
      .map((n) => e.conductors.find((c) => c.num === n) || null)
      .filter(Boolean);
  }

  /* Dış çap: kayıtta varsa o, yoksa HWireSpec üzerinden hesaplanır, o da
   * yoksa null (bilinmiyor). */
  function odFor(ref, awg) {
    const e = resolve(ref);
    if (!e) return null;
    if (e.odMm != null) return e.odMm;
    if (e.wirespecTypeId && window.HWireSpec) {
      const v = HWireSpec.odFor(e.wirespecTypeId, awg || e.awg);
      if (v != null) return v;
    }
    return null;
  }

  /* ================= 7) Şemaya uygulama ================= */

  /* Mevcut bir HSchema kablosunu katalog kaydına göre doldurur.
   * Kablonun kimliği (id) ve referans tanımlayıcısı (refDes) KORUNUR.
   * Damar kimlikleri de sırayla korunur ki damara bağlı kablolar kopmasın.
   * opts.awg verilirse damar kesiti bu değerle ezilir (M27500 gibi aileler için).
   */
  function applyToCable(cable, entry, opts) {
    if (!cable) return null;
    const e = resolve(entry);
    if (!e) return cable;
    opts = opts || {};
    const awg = opts.awg || e.awg || (e.template ? '' : '22');

    cable.catalogId = e.id;
    cable.libraryUnverified = !!(window.HLibrary && HLibrary.isUnverified && HLibrary.isUnverified(e));
    const stock = window.HLibrary?.currentStock ? HLibrary.currentStock(e) : e.ehsimStockNo;
    if (stock) cable.ehsimStockNo = stock;
    cable.template = !!e.template;
    cable.type = e.schemaType;
    cable.shielded = !!e.shielded;
    cable.twisted = !!e.twisted;
    cable.twistPerMeter = '';                       /* büküm adımı bilinmiyor */
    cable.jacketColor = parseColor(e.jacketColor);
    cable.impedanceOhm = e.impedanceOhm != null ? String(e.impedanceOhm) : '';
    const od = odFor(e, awg);
    cable.odMm = od != null ? od : 0;
    if (!cable.partNumber && e.partPattern) cable.partNumber = e.partPattern;

    /* Çift eşleşmeleri kabloya da yazılır (arayüz ve üretim notları için). */
    cable.pairs = e.pairs.map((p) => ({
      id: p.id, tr: p.tr, conductors: p.conductors.slice(),
      fn: p.fn, twistPerMeter: p.twistPerMeter
    }));

    const old = Array.isArray(cable.conductors) ? cable.conductors : [];
    const oldSignal = old.filter((c) => !c.isShield);
    const oldShield = old.find((c) => c.isShield) || null;
    const newId = () => (window.HSchema ? HSchema.nextId('cond') : 'cond_' + Math.random().toString(36).slice(2));

    cable.conductors = e.conductors.map((c, i) => ({
      id: (oldSignal[i] && oldSignal[i].id) || newId(),
      num: c.num,
      awg: (c.awgFixed ? c.awg : awg) || c.awg || awg,
      color: { base: c.color.base, stripe: c.color.stripe },
      isShield: false,
      fn: c.fn,
      pair: c.pair
    }));

    if (e.shielded) {
      cable.conductors.push({
        id: (oldShield && oldShield.id) || newId(),
        num: 'SH',
        awg: '',
        color: parseColor('SR'),
        isShield: true,
        fn: 'EKRAN (Shield)',
        pair: null
      });
    }
    return cable;
  }

  /* Kayıt değiştirilirken damar sayısı ve yapısı korunur. Eldeki kabloda
   * bağlı damarların kimliği, sırası ve işlevi proje verisidir. */
  function fitsReplacement(item, kind, entry) {
    if (!item || !entry || !entry.conductorCount || entry.catalogConstructionUnknown) return false;
    const single = Number(entry.conductorCount) === 1;
    const type = entry.custom && single && ['multicore', 'shielded-multicore'].includes(entry.schemaType)
      ? (entry.shielded ? 'shielded-single' : 'single') : entry.schemaType;
    if (kind === 'wire') return !item.cableId && single && item.cableType === type;
    if (kind !== 'cable' || !Array.isArray(item.conductors)) return false;
    return (item.type === type || (entry.custom && item.type === entry.schemaType)) &&
      !!item.shielded === !!entry.shielded &&
      item.conductors.filter(d => !d.isShield).length === Number(entry.conductorCount);
  }

  function catalogReplacements(item, kind) {
    return all().filter(entry => fitsReplacement(item, kind, entry));
  }

  function catalogAvailability(item, kind) {
    const entries = all();
    const matches = entries.filter(entry => fitsReplacement(item, kind, entry));
    const unknown = entries.filter(entry => entry.catalogConstructionUnknown).length;
    return { matches, unknown };
  }

  function applyCatalogReplacement(state, item, kind, entry) {
    if (!fitsReplacement(item, kind, entry)) return false;
    const filled = value => value != null && String(value).trim() !== '';
    item.catalogId = entry.id;
    item.libraryUnverified = !!(window.HLibrary && HLibrary.isUnverified(entry));

    /* Genel şartname veya aile desenini kesin sipariş numarası olarak yazma. */
    const number = window.HLibrary?.catalogPartNumber ? HLibrary.catalogPartNumber(entry, 'cable')
      : String(entry.partNumber || (!entry.template &&
        (String(entry.partPattern || '').startsWith('M17/') || entry.manufacturerExamples?.length === 1)
        ? entry.partPattern : '') || '').trim();
    if (number && !/_{2,}/.test(number)) item.partNumber = number;
    const stock = window.HLibrary?.currentStock ? HLibrary.currentStock(entry) : entry.ehsimStockNo;
    if (stock) item.ehsimStockNo = stock;
    const maker = entry.manufacturer || (entry.manufacturerExamples?.length === 1 ? entry.manufacturerExamples[0] : '');
    if (filled(maker)) item.manufacturer = String(maker).trim();

    if (kind === 'wire') {
      if (filled(entry.awg)) item.awg = String(entry.awg).trim();
      const color = item.cableType === 'coax' ? parseColor(entry.jacketColor) : entry.conductors?.[0]?.color;
      if (color?.base) item.color = { base: color.base, stripe: color.stripe || '' };
      const mass = Number(entry.massPerMeterG);
      if (filled(entry.massPerMeterG) && Number.isFinite(mass) && mass >= 0) item.massGPerM = mass;
    } else {
      if (filled(entry.odMm)) item.odMm = entry.odMm;
      if (filled(entry.impedanceOhm)) item.impedanceOhm = entry.impedanceOhm;
      const changes = new Map();
      item.conductors.filter(d => !d.isShield).forEach((conductor, index) => {
        const source = entry.conductors?.[index];
        const awg = source?.awg || entry.awg;
        const patch = {};
        if (filled(awg)) patch.awg = String(awg).trim();
        if (source?.color?.base) patch.color = { ...source.color };
        Object.assign(conductor, patch);
        changes.set(conductor.id, patch);
      });

      /* Yalnız uygulanan alanların bağlı damar görünümündeki kopyalarını
       * tazele. Güzergâh, grup, ekran sonlandırma ve kimlikler korunur. */
      state.wires.forEach(wire => {
        const change = wire.cableId === item.id && changes.get(wire.conductorId);
        if (change?.awg) wire.awg = change.awg;
        if (change?.color) wire.color = { ...change.color };
      });
    }
    return true;
  }

  /* Katalogdan yeni kablo üretir. State yalnızca HSchema API'siyle değiştirilir.
   * opts: { refDes, awg, partNumber, manufacturer } */
  function createCable(state, entryId, opts) {
    if (!state || !window.HSchema) return null;
    const e = resolve(entryId);
    if (!e) return null;
    opts = opts || {};
    const cable = HSchema.addCable(state, {
      refDes: opts.refDes,
      type: e.schemaType,
      conductorCount: e.conductorCount,
      shielded: e.shielded,
      twisted: e.twisted,
      awg: opts.awg || e.awg || (e.template ? '' : '22'),
      jacketColor: e.jacketColor,
      partNumber: opts.partNumber || e.partPattern || '',
      manufacturer: opts.manufacturer || e.manufacturer || (e.manufacturerExamples.length === 1 ? e.manufacturerExamples[0] : '')
    });
    applyToCable(cable, e, opts);
    return cable;
  }

  /* Kesilmiş, konektörsüz kablo. Her damar iki bağımsız açık uç taşır;
   * uçlar bağlandığında geçici işaretler kaldırılır, damar kimliği korunur. */
  function createOpenCable(state, entryId, opts) {
    opts = opts || {};
    const entry = resolve(entryId);
    const length = Number(opts.lengthMm);
    if (!entry || !Number.isFinite(length) || length <= 0) return null;
    const cable = createCable(state, entryId, opts);
    cable.lengthMm = length;
    cable.openEnded = true;
    if (entry.category === 'flat' && entry.template && !entry.awg && !opts.awg) cable.conductors.forEach((c) => { c.awg = ''; });
    const wires = [], terminals = [], byNum = {};
    cable.conductors.forEach((cond, i) => {
      const ends = ['A', 'B'].map((side, j) => {
        const t = HSchema.addTerminal(state, {
          refDes: cable.refDes + '-' + side + cond.num, type: 'loose',
          x: (opts.x || 120) + j * 560, y: (opts.y || 120) + i * 64
        });
        t.temporaryCableEnd = true;
        terminals.push(t);
        return { kind: 'terminal', refId: t.id };
      });
      const w = HSchema.addWire(state, {
        endA: ends[0], endB: ends[1], cableId: cable.id, conductorId: cond.id,
        cableType: cable.type, shielded: cable.shielded, lengthMm: length,
        color: cond.color, awg: cond.awg
      });
      w.awg = cond.awg; // Bilinmeyen kesit varsayılan AWG22 ile doldurulmaz.
      wires.push(w); byNum[cond.num] = w;
    });
    (entry.pairs || []).forEach((p) => {
      const ids = p.conductors.map((n) => byNum[n]).filter(Boolean).map((w) => w.id);
      if (ids.length > 1) HSchema.addWireGroup(state, { type: groupTypeForCount(ids.length), wireIds: ids });
    });
    return { cable, wires, terminals };
  }

  function ribbonFromWires(state, wireIds) {
    const wires = Array.from(new Set(wireIds)).map((id) => HSchema.findWire(state, id)).filter(Boolean);
    if (wires.length < 2) return {ok:false, reason:'En az iki bağımsız damar seçin.'};
    if (wires.some((w) => w.cableId || w.shielded || w.twisted || w.cableType !== 'single'))
      return {ok:false, reason:'Şerit kablo için başka kabloya ait olmayan, ekransız ve bükümsüz tek damarları seçin.'};
    const length = Number(wires[0].lengthMm);
    if (!(length > 0) || wires.some((w) => w.lengthMode === 'segment' || Number(w.lengthMm) !== length))
      return {ok:false, reason:'Şerit yapılacak damarların elle girilen boyları eşit ve sıfırdan büyük olmalıdır.'};
    if (wires.some((w) => w.awg !== wires[0].awg))
      return {ok:false, reason:'Şerit yapılacak damarların kesitleri aynı olmalıdır.'};
    const cable = HSchema.addCable(state, {type:'ribbon', conductorCount:wires.length});
    cable.lengthMm = length; cable.template = true;
    cable.conductors.forEach((c, i) => {
      c.awg = wires[i].awg; c.color = HColors.parse(wires[i].color);
      wires[i].cableId = cable.id; wires[i].conductorId = c.id; wires[i].cableType = 'ribbon';
    });
    return {ok:true, cable};
  }

  /* ================= 8) HAZIR KABLAJ TAKIMLARI (ready-made assemblies) =========
   *
   * NE İŞE YARAR
   *   Kullanıcı kanvasa bir konektör (ör. RJ45) ekleyip sağ tıktan "Hazır Kablaj
   *   Ekle" dediğinde, o konektöre gerçekten takılan katalog kablosu ve kablonun
   *   diğer ucundaki karşı konektör TEK ADIMDA üretilir; damarlar pin↔pin
   *   bağlanır. Takım, projenin geri kalanına bağlanmak ZORUNDA DEĞİLDİR:
   *   kullanıcı yalnızca uzunluğunu girip bırakabilir.
   *
   * CİNSİYET / DİŞİ-ERKEK KONUSU (bilinçli tasarım kararı)
   *   Hazır kablaj bir "patch / hazır kablo takımı"dır ve iki ucu da AYNI
   *   kütüphane kaydından konektör alır: RJ45 fişi her iki uçta da fiştir,
   *   burada cinsiyet çevirme YAPILMAZ. Ekipman tarafındaki DİŞİ karşılık bu
   *   takımın parçası değildir; o kalem zaten BOM'daki "Karşılık Konektör
   *   (Tedarik)" satırından çıkar (bkz. HLibrary.matingForConnector). Böylece
   *   aynı karşılık iki kez sipariş edilmiş olmaz. Kablonun kendisi asimetrikse
   *   (USB) karşı uç mateConnectorId ile ayrıca verilir.
   *
   * TABLOYA NE KONDU
   *   Yalnızca damar sayısı ve pin dizilimi GERÇEKTEN düz (straight-through)
   *   örtüşen çiftler. Her satırda gerekçe vardır. Şüpheli eşleşmeler bilerek
   *   DIŞARIDA bırakılmıştır — o konektörlerde de sağ tık menüsü çalışır,
   *   kullanıcı kabloyu katalogdan kendisi seçer.
   *
   * DIŞARIDA BIRAKILANLAR (uydurma eşleşme yapılmadı)
   *   · usb-c → usb2 : USB Tip C 24 pinlidir (A1…B12) ve USB 2.0 damarları
   *       pin sırasına GÖRE GİTMEZ (D+ = A6, D− = A7, VBUS = A4/A9,
   *       GND = A1/A12, ayrıca CC damarı gerekir). Düz pin↔pin eşleme yanlış
   *       bir kablaj üretirdi.
   *   · xlr-multi → dmx512 : DMX'te XLR-5'in 1. pinsi ekrandır, veri
   *       çiftleri 2-3 ve 4-5'tir; katalog damar numaraları bu pinlere düz
   *       gitmez. Ayrıca kaydın pin sayısı sabit değildir (4 veya 5).
   *   · m12-d → cat6-* : D kodlu M12 4 pinlidir, Cat6 8 damarlıdır; yalnızca
   *       iki çift kullanılır ve hangi çiftin hangi pine gittiği kodlama
   *       tablosuna bağlıdır — doğrulanamadığı için tabloya konmadı.
   *   · rj11, klemensler, Deutsch/Molex/JST aileleri : pin sayısı siparişte
   *       belirlenir, sabit bir hazır kablo karşılığı yoktur.
   */
  const READY_ASSEMBLIES = [
    {
      connectorId: 'rj45', cableId: 'cat6-utp', mateConnectorId: 'rj45',
      note: 'Ethernet yama (patch) kablosu: 8P8C fiş — Cat6 U/UTP — 8P8C fiş. ' +
        'T568B her iki uçta AYNI sırayla sonlandırılır (düz / straight-through) ve ' +
        'katalogdaki damar numarası doğrudan RJ45 pin numarasıdır.'
    },
    {
      connectorId: 'rj45-stp', cableId: 'cat6-ftp', mateConnectorId: 'rj45-stp',
      note: 'Ekranlı Ethernet yama kablosu: F/UTP folyo ekran + drenaj teli. Damar ' +
        'dizilimi cat6-utp ile aynıdır (T568B); ekran her iki uçta metal kaplı jak ' +
        'gövdesine 360° sonlandırılır, bu yüzden ekran damarı gövde (SH) pinsine bağlanır.'
    },
    {
      connectorId: 'usb-a', cableId: 'usb2', mateConnectorId: 'usb-b',
      note: 'USB 2.0 kablosu SİMETRİK DEĞİLDİR: bir uç Tip A (ana makine), diğer uç ' +
        'Tip B (cihaz) olmalıdır — bu yüzden karşı uç farklı bir kütüphane kaydıdır. ' +
        'Her iki gövdede de 1:VBUS, 2:D−, 3:D+, 4:GND sırası geçerli olduğundan ' +
        'damarlar düz (pin↔pin) gider.'
    },
    {
      connectorId: 'bnc', cableId: 'rg58', mateConnectorId: 'bnc',
      note: '50 Ω BNC — RG-58 C/U — BNC. Tek iç iletken merkez kontağa (C pinsi), ' +
        'örgü ekran konektör gövdesine (SH) bağlanır. RG-58 BNC gövdesi için ' +
        'standart kablodur.'
    },
    {
      connectorId: 'tnc', cableId: 'rg58', mateConnectorId: 'tnc',
      note: '50 Ω TNC — RG-58 C/U — TNC. TNC, BNC\'nin vidalı kilitli türevidir; ' +
        'empedansı ve kabul ettiği kablo yapısı aynıdır, yalnızca kilit biçimi farklıdır.'
    },
    {
      connectorId: 'sma', cableId: 'rg316', mateConnectorId: 'sma',
      note: '50 Ω SMA — RG-316 — SMA. RG-316 minyatür PTFE koaksiyeli SMA gövde çapına ' +
        'uyar ve havacılıkta yaygın RF yama kablosudur. (RG-58 SMA için fiziksel ' +
        'olarak kalın kaldığından bu eşleşmede kullanılmadı.)'
    },
    {
      connectorId: 'iec-c13', cableId: 'mains-3core', mateConnectorId: 'iec-c13',
      note: 'Şebeke güç kordonu. Pin etiketleri (L, N, PE) ile katalog damar sırası ' +
        '(1 kahverengi = L, 2 mavi = N, 3 yeşil-sarı = PE) birebir örtüşür. Kütüphanedeki ' +
        'kayıt C13 ile C14\'ü birlikte tarif eder; gerçek kordonda bir uç C13 (dişi), ' +
        'diğer uç C14 (erkek) sipariş edilir — bu ayrım BOM\'daki karşılık konektör ' +
        'kaleminden çıkar, burada cinsiyet çevirmesi yapılmaz.'
    }
  ];

  function readyAssemblies() {
    return READY_ASSEMBLIES.map((r) => Object.assign({}, r));
  }

  /* Bir KÜTÜPHANE kaydı için tanımlı takım (yoksa null). */
  function readyAssemblyFor(libraryId) {
    if (!libraryId) return null;
    const r = READY_ASSEMBLIES.find((x) => x.connectorId === String(libraryId));
    return r ? Object.assign({}, r) : null;
  }

  /* Bir KATALOG kablosunu kullanan takım tanımları. Boşluğa sağ tıklayıp
   * katalogdan kablo seçildiğinde uçların hangi konektör olacağı buradan gelir. */
  function assembliesForCable(cableId) {
    if (!cableId) return [];
    return READY_ASSEMBLIES.filter((x) => x.cableId === String(cableId))
      .map((r) => Object.assign({}, r));
  }

  function firstAssemblyForCable(cableId) {
    const list = assembliesForCable(cableId);
    return list.length ? list[0] : null;
  }

  /* "BI_DA+ (10/100: TX+)" -> "BI_DA+" : pin sinyal alanı için kısa ad.
   * Uzun açıklama pin etiketinin altına sığmaz, kablo adını da şişirir. */
  function shortFn(fn) {
    const s = String(fn == null ? '' : fn).trim();
    if (!s) return '';
    const i = s.indexOf(' (');
    return (i > 0 ? s.slice(0, i) : s).trim();
  }

  /* Takımın bir ucundaki konektörü üretir. Kütüphane kaydı varsa tüm
   * özellikler (pin sayısı, numaralandırma şeması, gövde, aksesuar)
   * HLibrary üzerinden uygulanır; yoksa damar sayısı kadar pinli genel bir
   * konektör kurulur ve parça numarası BOŞ bırakılır (uydurma yok). */
  function makeAssemblyConnector(state, libraryId, entry, opts) {
    opts = opts || {};
    const lib = (libraryId && window.HLibrary) ? HLibrary.findById(libraryId) : null;
    const pinCount = (lib && lib.fixedPinCount)
      ? lib.fixedPinCount
      : Math.max(1, opts.pinCount || entry.conductorCount);

    const conn = HSchema.addConnector(state, {
      refDes: HSchema.nextRefDes(state, 'J'),
      pinCount: pinCount,
      x: opts.x, y: opts.y,
      name: lib ? lib.name : 'Hazır Kablaj Ucu'
    });
    if (lib) HLibrary.applyToConnector(conn, lib);
    return conn;
  }

  /* Damar grubu tipi: 2 damar -> bükümlü çift, 3 -> üçlü, 4 -> dörtlü. */
  function groupTypeForCount(n) {
    if (n === 2) return 'twisted-pair';
    if (n === 3) return 'twisted-triple';
    if (n === 4) return 'twisted-quad';
    return 'bundle';
  }

  /* ---- Takımı kur ----
   *
   * opts:
   *   cableId            (zorunlu) katalog kaydı kimliği
   *   sourceConnectorId  senaryo A: A ucu olarak kullanılacak MEVCUT konektör
   *   connectorLibraryId senaryo B: A ucu kütüphane kaydı (yoksa tablodan gelir)
   *   mateLibraryId      B ucu kütüphane kaydı (yoksa tablodan / A ucundan gelir)
   *   lengthMm           takımdaki tüm damarların uzunluğu (varsayılan 1000)
   *   x, y / bx, by      A ve B uçlarının kanvas konumu
   *
   * Dönen: { cable, connectorA, connectorB, wires, groups, notes, createdConnectors }
   *   notes: kullanıcıya toast olarak gösterilecek Türkçe uyarılar.
   * TÜM state değişiklikleri HSchema API'si üzerinden yapılır; çağıran taraf
   * tek bir onChange çağırarak işlemi tek geri alma adımına indirir.
   */
  function createAssembly(state, opts) {
    if (!state || !window.HSchema) return null;
    opts = opts || {};
    const entry = resolve(opts.cableId);
    if (!entry) return null;

    const notes = [];
    const lengthMm = Number(opts.lengthMm) > 0 ? Math.round(Number(opts.lengthMm)) : 1000;

    /* --- Uçların kütüphane kayıtları --- */
    const source = opts.sourceConnectorId ? HSchema.findConnector(state, opts.sourceConnectorId) : null;
    let aLib = null;
    let bLib = null;
    if (source) {
      aLib = source.libraryId || null;
      const rec = readyAssemblyFor(aLib);
      bLib = opts.mateLibraryId
        || (rec && rec.cableId === entry.id ? rec.mateConnectorId : null)
        || aLib;
    } else {
      const rec = opts.connectorLibraryId ? readyAssemblyFor(opts.connectorLibraryId) : firstAssemblyForCable(entry.id);
      aLib = opts.connectorLibraryId || (rec ? rec.connectorId : null);
      bLib = opts.mateLibraryId
        || (rec && rec.connectorId === aLib ? rec.mateConnectorId : null)
        || aLib;
    }

    /* --- Kablo --- */
    const cable = createCable(state, entry.id, {
      refDes: HSchema.nextRefDes(state, 'W'),
      awg: opts.awg
    });
    if (!cable) return null;
    /* Hazır kablajda uzunluk kablonun kendi künyesine de yazılır; damar
     * uzunlukları buradan türetilmez, ikisi birlikte güncellenir (denetçi). */
    cable.lengthMm = lengthMm;
    cable.readyAssembly = true;

    /* --- Konektörler --- */
    const createdConnectors = [];
    const gap = opts.gap != null ? opts.gap : 420;
    const connectorA = source || makeAssemblyConnector(state, aLib, entry, {
      x: opts.x != null ? opts.x : 100,
      y: opts.y != null ? opts.y : 100
    });
    if (!source) createdConnectors.push(connectorA);

    const connectorB = makeAssemblyConnector(state, bLib, entry, {
      x: opts.bx != null ? opts.bx : ((opts.x != null ? opts.x : 100) + gap),
      y: opts.by != null ? opts.by : (opts.y != null ? opts.y : 100),
      pinCount: source ? HSchema.signalPins(source).length : 0
    });
    createdConnectors.push(connectorB);

    /* --- Damarlar: A ucundaki pin N ↔ B ucundaki pin N (düz kablo) --- */
    const pinsA = HSchema.signalPins(connectorA);
    const pinsB = HSchema.signalPins(connectorB);
    const signalConductors = cable.conductors.filter((c) => !c.isShield);
    const usable = Math.min(signalConductors.length, pinsA.length, pinsB.length);

    let busyPins = 0;
    const wires = [];
    const wireByConductorNum = {};
    for (let i = 0; i < usable; i++) {
      const cond = signalConductors[i];
      const pa = pinsA[i];
      const pb = pinsB[i];
      if (HSchema.wiresAtPin(state, 'connector', connectorA.id, pa.id).length) busyPins++;

      const w = HSchema.addWire(state, {
        endA: { kind: 'connector', refId: connectorA.id, pinId: pa.id },
        endB: { kind: 'connector', refId: connectorB.id, pinId: pb.id },
        cableId: cable.id,
        conductorId: cond.id,
        cableType: cable.type,
        awg: cond.awg,
        shielded: false,
        lengthMm: lengthMm
      });
      /* Renk damardan gelir (HSchema.wireColor); yine de kablo kaydına yazılır
       * ki damar bağlantısı kaldırılsa bile renk kaybolmasın. */
      w.color = { base: cond.color.base, stripe: cond.color.stripe };
      if (!pa.signal) pa.signal = shortFn(cond.fn);
      if (!pb.signal) pb.signal = shortFn(cond.fn);
      wires.push(w);
      wireByConductorNum[cond.num] = w;
    }

    if (signalConductors.length > usable) {
      notes.push('Kabloda ' + signalConductors.length + ' damar var ama uçlarda ' + usable +
        ' pin kullanılabildi; ' + (signalConductors.length - usable) + ' damar bağlanmadan bırakıldı.');
    }
    if (busyPins) {
      notes.push(connectorA.refDes + ' üzerinde ' + busyPins +
        ' pinde zaten bağlantı vardı; aynı pine ikinci damar çekildi, Kural Denetimi bunu bildirecektir.');
    }

    /* --- Ekran damarı --- */
    const shieldCond = cable.conductors.find((c) => c.isShield);
    if (shieldCond) {
      const shA = HSchema.shellPin(connectorA);
      const shB = HSchema.shellPin(connectorB);
      if (shA && shB) {
        const sw = HSchema.addWire(state, {
          endA: { kind: 'connector', refId: connectorA.id, pinId: shA.id },
          endB: { kind: 'connector', refId: connectorB.id, pinId: shB.id },
          cableId: cable.id,
          conductorId: shieldCond.id,
          cableType: 'shielded-single',
          awg: shieldCond.awg || '',
          shielded: true,
          lengthMm: lengthMm
        });
        sw.color = { base: shieldCond.color.base, stripe: shieldCond.color.stripe };
        wires.push(sw);
      } else {
        /* Gövde pinsi olmayan konektörde ekran sonlandırılamaz: damarlar
         * "ekranlı" işaretlenir ve durum kullanıcıya bildirilir. */
        wires.forEach((w) => { w.shielded = true; });
        notes.push('Kablo ekranlı ama uçlarda gövde (SH) pinsi yok; ekran bağlantısı ' +
          'kurulamadı, damarlar ekranlı olarak işaretlendi. Ekran sonlandırmasını elle tanımlayın.');
      }
    }

    /* --- Bükümlü çiftler (katalogdaki pairs bilgisinden) --- */
    const groups = [];
    (entry.pairs || []).forEach((p) => {
      const members = p.conductors.map((n) => wireByConductorNum[String(n)]).filter(Boolean);
      if (members.length < 2) return;                 /* eksik çift grup yapılmaz */
      const g = HSchema.addWireGroup(state, {
        type: groupTypeForCount(members.length),
        wireIds: members.map((w) => w.id),
        note: (p.tr || '') + (p.fn ? ' — ' + p.fn : '')
      });
      groups.push(g);
    });

    return {
      cable: cable,
      connectorA: connectorA,
      connectorB: connectorB,
      createdConnectors: createdConnectors,
      wires: wires,
      groups: groups,
      lengthMm: lengthMm,
      entry: entry,
      notes: notes
    };
  }

  /* Takımdaki tüm damarların ve kablo kaydının uzunluğunu birlikte değiştirir.
   * Denetçideki "Takım Uzunluğu" alanı bunu kullanır. */
  function setAssemblyLength(state, cableId, lengthMm) {
    if (!state || !cableId) return 0;
    const len = Number(lengthMm) > 0 ? Math.round(Number(lengthMm)) : 0;
    const cab = HSchema.findCable(state, cableId);
    if (cab) cab.lengthMm = len;
    let n = 0;
    (state.wires || []).forEach((w) => {
      if (w.cableId === cableId) { w.lengthMode = 'manual'; w.lengthMm = len; n++; }
    });
    return n;
  }

  window.HCables = {
    all,
    DISCLAIMER, CATALOG, CATEGORIES, SHIELD_TYPES, READY_ASSEMBLIES,
    categories, categoryLabel, shieldTypeLabel, byCategory, findById, search,
    conductorFunctions, pairConductors, odFor,
    applyToCable, catalogReplacements, catalogAvailability, applyCatalogReplacement, createCable, createOpenCable, ribbonFromWires,
    readyAssemblies, readyAssemblyFor, assembliesForCable, createAssembly, setAssemblyLength
  };
})();

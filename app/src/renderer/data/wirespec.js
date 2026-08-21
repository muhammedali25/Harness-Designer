/* Harness Designer - Havacılık / askeri kablo ve kılıf veritabanı
 *
 * ============================ UYARI ============================
 * Bu tablo tasarım kolaylığı için sunulan bir BAŞLANGIÇ REFERANSIDIR.
 * Nihai kesit, dış çap, birim ağırlık, direnç ve akım değerleri her zaman
 * ilgili askeri şartnameden (MIL-DTL-22759, MIL-DTL-27500, MIL-DTL-81044)
 * ve kablo üreticisinin veri sayfasından DOĞRULANMALIDIR. Buradaki değerler
 * uçuşa esas hesaplamalarda tek başına kullanılamaz.
 * ===============================================================
 *
 * KAYNAK NOTLARI (her tablo grubunun başında ayrıca tekrarlanmıştır)
 *   - AWG kesit / masif çap / çevrel mil : ASTM B258 (AWG geometrik tanımı).
 *       Bu değerler matematiksel tanımdan gelir, ölçüm değildir.
 *   - DC direnç : ρ = 0.017241 Ω·mm²/m (20 °C, %100 IACS tavlanmış bakır,
 *       IEC 60228). Kalay/gümüş kaplı ÖRGÜ iletkende gerçek direnç kaplama ve
 *       örgü yatışı nedeniyle yaklaşık %3-8 DAHA YÜKSEKTİR.
 *   - Akım kapasitesi : "tek kablo, serbest havada" yaygın referans tablosu
 *       (chassis wiring). Demet içinde SAE AS50881 / MIL-W-5088 derating
 *       eğrileri ayrıca uygulanmalıdır — bu değer demet içi değer DEĞİLDİR.
 *   - Örgü iletken çapı : ideal eşmerkezli örgü geometrisinden hesaplanmıştır
 *       (7 tel -> 3 × tel çapı, 19 tel -> 5 ×, 37 tel -> 7 ×, 133 tel için
 *       daire paketleme yaklaşımı). Gerçek değer sıkıştırma nedeniyle
 *       yaklaşık %2-5 daha küçük olabilir.
 *   - Yalıtım duvar kalınlıkları : ilgili slash-sheet'in "normal wall" sınıfı
 *       için tipik değerler.
 *   - Birim ağırlık : TABLO DEĞİLDİR, geometriden HESAPLANIR
 *       (bkz. massPerMeter). Yöntem ve malzeme yoğunlukları aşağıda.
 *
 * KAPSANAN AİLELER (her birinin dayanağı kendi blok başlığındadır)
 *   MIL-DTL-22759 (/11, /12, /16, /32) · MIL-DTL-81044 (/12) ·
 *   MIL-W-16878 (/4, /5) · MIL-DTL-17 koaksiyeller · MIL-STD-1553B twinax ·
 *   MIL-DTL-27500 çok damarlı (1–7 damar).
 *
 * ÜÇ DURUMLU AĞIRLIK SÖZLEŞMESİ (core/mass.js massLookup bunun üstüne kurulu)
 *   massInfo üç ayrı cevap verir ve üçü BİRBİRİNE KARIŞTIRILMAMALIDIR:
 *     · nesne + gPerM sayı  -> değer var
 *     · nesne + gPerM null  -> "tipi tanıyorum, ağırlığını BİLMİYORUM"
 *     · null                -> "bu tip + AWG için elimde hiçbir şey yok"
 *   Ortadaki durum core/mass.js'te VARSAYIMA DÜŞMEZ; sonuncusu düşer. Yeni bir
 *   aile eklerken ağırlığı bilinmiyorsa null DÖNDÜRMEYİN, gPerM'i null olan
 *   nesne döndürün (massFromTable / kind alanlarına bakınız) — yoksa o kablonun
 *   gramı sessizce M22759/16'nın gramıyla raporlanır.
 */
(function () {
  const DISCLAIMER =
    'Bu veriler referanstır; nihai değerler üretici veri sayfasından ve ilgili ' +
    'askeri şartnameden (MIL-DTL-22759 / 27500 / 81044) doğrulanmalıdır.';

  const rnd = (v, n) => (v == null || !isFinite(v)) ? null
    : Math.round(v * Math.pow(10, n)) / Math.pow(10, n);

  const normAwg = (a) => String(a == null ? '' : a).trim().replace(/^AWG\s*/i, '');

  /* ================= 1) Malzeme yoğunlukları =================
   * Kaynak: malzeme üreticisi genel katalog değerleri (g/cm³).
   * Ağırlık hesabının tamamı bu tablodan türetilir.
   */
  const MATERIALS = {
    CU:        { tr: 'Bakır (tavlanmış)',        densityGcm3: 8.89 },
    ETFE:      { tr: 'ETFE (Tefzel)',            densityGcm3: 1.70 },
    'XL-ETFE': { tr: 'Çapraz bağlı ETFE',        densityGcm3: 1.70 },
    PTFE:      { tr: 'PTFE (Teflon)',            densityGcm3: 2.15 },
    FEP:       { tr: 'FEP',                      densityGcm3: 2.15 },
    PI:        { tr: 'Poliimid (Kapton)',        densityGcm3: 1.42 },
    PET:       { tr: 'PET monofilament',         densityGcm3: 1.38 },
    PA:        { tr: 'Poliamid (PA6 / PA12)',    densityGcm3: 1.14 },
    PO:        { tr: 'Poliolefin (daralan)',     densityGcm3: 1.35 },
    PVC:       { tr: 'PVC / vinil',              densityGcm3: 1.30 }
  };

  /* İletken örgü yatış payı: örgülü iletkende tel uzunluğu kablo uzunluğundan
   * fazladır. Tipik eşmerkezli örgü için %2. */
  const LAY_FACTOR = 1.02;

  /* ================= 2) AWG iletken tablosu =================
   * mm2      : kesit (ASTM B258 tanımı)
   * cmil     : çevrel mil (circular mil)
   * solidDMm : masif iletken çapı (mm) — matematiksel tanım
   * condDMm  : ÖRGÜ iletken nominal dış çapı (mm) — ideal örgü geometrisi
   * strand   : tipik havacılık örgü yapısı (tel sayısı / tel AWG)
   * ohmKm    : Ω/km, masif tavlanmış bakır, 20 °C
   * ampA     : tek kablo serbest havada sürekli akım (A) — demet içi DEĞİL
   *
   * AWG 32 -> 8 arası. AWG küçüldükçe kesit ve akım artar, direnç azalır.
   */
  const AWG_TABLE = [
    { awg: '32', mm2: 0.0320, cmil: 63.2,   solidDMm: 0.202, condDMm: 0.240, strand: '7/40',   ohmKm: 538.3, ampA: 0.53 },
    { awg: '30', mm2: 0.0509, cmil: 100.5,  solidDMm: 0.255, condDMm: 0.302, strand: '7/38',   ohmKm: 338.6, ampA: 0.86 },
    { awg: '28', mm2: 0.0810, cmil: 159.8,  solidDMm: 0.321, condDMm: 0.381, strand: '7/36',   ohmKm: 212.9, ampA: 1.4 },
    { awg: '26', mm2: 0.1288, cmil: 254.1,  solidDMm: 0.405, condDMm: 0.504, strand: '19/38',  ohmKm: 133.9, ampA: 2.2 },
    { awg: '24', mm2: 0.2047, cmil: 404.0,  solidDMm: 0.511, condDMm: 0.635, strand: '19/36',  ohmKm: 84.22, ampA: 3.5 },
    { awg: '22', mm2: 0.3255, cmil: 642.4,  solidDMm: 0.644, condDMm: 0.800, strand: '19/34',  ohmKm: 52.96, ampA: 7 },
    { awg: '20', mm2: 0.5176, cmil: 1021.5, solidDMm: 0.812, condDMm: 1.010, strand: '19/32',  ohmKm: 33.31, ampA: 11 },
    { awg: '18', mm2: 0.8230, cmil: 1624.0, solidDMm: 1.024, condDMm: 1.273, strand: '19/30',  ohmKm: 20.95, ampA: 16 },
    { awg: '16', mm2: 1.3087, cmil: 2583.0, solidDMm: 1.291, condDMm: 1.430, strand: '19/29',  ohmKm: 13.17, ampA: 22 },
    { awg: '14', mm2: 2.0808, cmil: 4107.0, solidDMm: 1.628, condDMm: 1.803, strand: '19/27',  ohmKm: 8.286, ampA: 32 },
    { awg: '12', mm2: 3.3088, cmil: 6530.0, solidDMm: 2.053, condDMm: 2.248, strand: '37/28',  ohmKm: 5.211, ampA: 41 },
    { awg: '10', mm2: 5.2612, cmil: 10383,  solidDMm: 2.588, condDMm: 2.834, strand: '37/26',  ohmKm: 3.277, ampA: 55 },
    { awg: '8',  mm2: 8.3667, cmil: 16510,  solidDMm: 3.264, condDMm: 3.690, strand: '133/29', ohmKm: 2.061, ampA: 73 }
  ];

  const BY_AWG = {};
  AWG_TABLE.forEach((a) => { BY_AWG[a.awg] = a; });
  const AWG_LIST = AWG_TABLE.map((a) => a.awg);

  function byAwg(awg) { return BY_AWG[normAwg(awg)] || null; }
  function awgList() { return AWG_LIST.slice(); }
  function areaMm2(awg) { const a = byAwg(awg); return a ? a.mm2 : null; }
  function resistancePerKm(awg) { const a = byAwg(awg); return a ? a.ohmKm : null; }
  function ampacity(awg) { const a = byAwg(awg); return a ? a.ampA : null; }
  function condDiameter(awg) { const a = byAwg(awg); return a ? a.condDMm : null; }

  /* ================= 3) Yalıtım duvar kalınlıkları =================
   * Kaynak: ilgili slash-sheet "normal wall" sınıfı için tipik tek taraf
   * duvar kalınlığı (mm). Tabloda olmayan AWG -> o aile o ölçüyü kapsamıyor.
   */
  const WALL_ETFE_NORMAL = {
    '24': 0.20, '22': 0.20, '20': 0.20, '18': 0.20, '16': 0.20,
    '14': 0.25, '12': 0.25, '10': 0.25, '8': 0.30
  };
  const WALL_PTFE_NORMAL = {
    '24': 0.25, '22': 0.25, '20': 0.25, '18': 0.25, '16': 0.25,
    '14': 0.30, '12': 0.30, '10': 0.30, '8': 0.38
  };
  /* M81044 ince duvar (thin wall) */
  const WALL_XLETFE_THIN = {
    '26': 0.15, '24': 0.15, '22': 0.15, '20': 0.15, '18': 0.18,
    '16': 0.18, '14': 0.20, '12': 0.20, '10': 0.25
  };

  /* ================= 4) M22759/16 nominal dış çap tablosu =================
   * Kaynak: MIL-DTL-22759/16 slash-sheet nominal bitmiş çap değerleri
   * (inç -> mm dönüşümü). Toleranslar şartnamededir; burada yalnızca nominal
   * değer verilmiştir. Diğer aileler için tablo YOKTUR; onların dış çapı
   * "örgü iletken çapı + 2 × duvar" formülüyle HESAPLANIR (odSource alanına
   * bakınız). Hesaplanan değer nominal katalog değerinden tipik olarak
   * %3-6 büyüktür, yani muhafazakârdır.
   */
  const OD_M22759_16 = {
    '24': 0.99, '22': 1.14, '20': 1.32, '18': 1.63, '16': 1.75,
    '14': 2.18, '12': 2.64, '10': 3.18, '8': 4.22
  };

  /* ================= 5) Kablo tipi kayıtları ================= */

  function single(o) {
    return {
      id: o.id,
      family: o.family,
      tr: o.tr,
      spec: o.spec,
      kind: 'single',
      conductors: 1,
      shielded: false,
      jacketed: false,
      insulation: o.insulation,
      plating: o.plating,
      tempC: o.tempC,
      voltV: o.voltV,
      awgRange: o.awgRange,          // { thin: en ince AWG, thick: en kalın AWG }
      wallMm: o.wallMm,
      odMm: o.odMm || null,          // nominal tablo; yoksa hesaplanır
      note: o.note || ''
    };
  }

  /* Duvar kalınlığı DOĞRULANMAMIŞ tek damar aileleri için sarmalayıcı.
   *
   * NEDEN AYRI BİR YAPICI VAR: bu dosyada bir tipin ağırlığı geometriden
   * hesaplanır (bkz. 8. bölüm) ve hesap yalıtım DUVAR KALINLIĞINA dayanır.
   * Duvarı bilmediğimiz bir ailede massInfo hiçbir şey döndüremez; bu durumda
   * core/mass.js'in massLookup'ı 'yok' kararı verir ve kalemi VARSAYILAN tipe
   * (M22759/16) düşürür — yani PTFE bir telin gramını ETFE bir telin
   * gramıyla raporlar. Oysa doğru cevap "bu tipi tanıyorum ama ağırlığını
   * BİLMİYORUM"dur; o cevap massLookup'ta 'bilinmiyor' durumudur ve varsayıma
   * DÜŞMEZ. massFromTable bayrağı tam olarak bunu söyler.
   * Kullanıcı ölçtüğü değeri denetçideki g/m alanından girerek kalemi kapatır. */
  function singleUnknownGeometry(o) {
    const t = single(o);
    t.massFromTable = true;   /* geometri yok -> kütle hesaplanamaz, uydurulmaz */
    t.massGm = null;          /* tablo değeri de yok -> 'bilinmiyor' */
    return t;
  }

  const TYPES = [
    single({
      id: 'M22759/16', family: 'M22759', tr: 'M22759/16 — Kalaylı bakır, ETFE, normal duvar',
      spec: 'MIL-DTL-22759/16', insulation: 'ETFE', plating: 'Kalay (tin)',
      tempC: 150, voltV: 600, awgRange: { thin: 24, thick: 8 },
      wallMm: WALL_ETFE_NORMAL, odMm: OD_M22759_16,
      note: 'En yaygın genel amaçlı havacılık tek damar kablosu.'
    }),
    single({
      id: 'M22759/11', family: 'M22759', tr: 'M22759/11 — Gümüş kaplı bakır, PTFE',
      spec: 'MIL-DTL-22759/11', insulation: 'PTFE', plating: 'Gümüş (silver)',
      tempC: 200, voltV: 600, awgRange: { thin: 24, thick: 8 },
      wallMm: WALL_PTFE_NORMAL, odMm: null,
      note: 'Yüksek sıcaklık bölgeleri. Dış çap tablosu yok, hesaplanır.'
    }),
    single({
      id: 'M22759/32', family: 'M22759', tr: 'M22759/32 — Kalaylı bakır, çapraz bağlı ETFE, normal duvar',
      spec: 'MIL-DTL-22759/32', insulation: 'XL-ETFE', plating: 'Kalay (tin)',
      tempC: 150, voltV: 600, awgRange: { thin: 24, thick: 8 },
      wallMm: WALL_ETFE_NORMAL, odMm: null,
      note: 'Çapraz bağlı ETFE; aşınma dayanımı yüksek. Dış çap hesaplanır.'
    }),
    single({
      id: 'M81044/12', family: 'M81044', tr: 'M81044/12 — Kalaylı bakır, çapraz bağlı ETFE, ince duvar',
      spec: 'MIL-DTL-81044/12', insulation: 'XL-ETFE', plating: 'Kalay (tin)',
      tempC: 150, voltV: 600, awgRange: { thin: 26, thick: 10 },
      wallMm: WALL_XLETFE_THIN, odMm: null,
      note: 'İnce duvar; ağırlık kritik uygulamalar. Dış çap hesaplanır.'
    }),

    /* ---- EK AİLE 1: MIL-DTL-22759 PTFE grubu, nikel kaplı iletken ----
     * DAYANAK: MIL-DTL-22759 ekstrüde PTFE grubunda /11 ile /12 YALNIZCA
     * iletken kaplamasında ayrılır (/11 gümüş, /12 nikel); yalıtım malzemesi
     * ve duvar sınıfı aynıdır. Bu yüzden /12'ye /11 ile AYNI duvar tablosu
     * (WALL_PTFE_NORMAL) verilmiştir — bu bir kopyalama değil, aynı slash
     * grubunun aynı duvar sınıfını paylaşmasıdır.
     * Sıcaklık farkı kaplamadandır: gümüş kaplama 200 °C, nikel kaplama
     * 260 °C sınıfını taşır (PTFE polimeri ikisini de kaldırır).
     * DOĞRULANACAK: nihai duvar ve dış çap /12 slash sayfasından okunmalıdır;
     * buradaki dış çap tablo değil, HESAPLANAN değerdir. */
    single({
      id: 'M22759/12', family: 'M22759', tr: 'M22759/12 — Nikel kaplı bakır, PTFE',
      spec: 'MIL-DTL-22759/12', insulation: 'PTFE', plating: 'Nikel (nickel)',
      tempC: 260, voltV: 600, awgRange: { thin: 24, thick: 8 },
      wallMm: WALL_PTFE_NORMAL, odMm: null,
      note: 'Motor bölmesi / egzoz yakını gibi 200 °C üstü bölgeler. Nikel kaplama ' +
        'lehimlenmez, kıvırma (crimp) ile sonlandırılır. Dış çap tablosu yok, ' +
        '/11 ile aynı duvar sınıfından HESAPLANIR.'
    }),

    /* ---- EK AİLE 2: MIL-W-16878 (yer/aviyonik montaj teli) ----
     * DAYANAK: MIL-W-16878 slash sayfaları yalıtım TİPİ ve GERİLİM SINIFI ile
     * ayrılır. Buraya yalnızca tip harfinden emin olunan ikisi konmuştur:
     *     /4 = Tip E  — ekstrüde PTFE, 600 V, 200 °C
     *     /5 = Tip EE — ekstrüde PTFE, 1000 V, 200 °C
     * DUVAR KALINLIĞI TABLOSU BU DOSYADA YOKTUR. MIL-W-16878 duvarları
     * M22759 ailesininkiyle aynı DEĞİLDİR (farklı şartname, farklı ölçü
     * sınıfları); M22759 tablosunu buraya kopyalamak yanlış çap ve yanlış
     * gram üretirdi. Bu yüzden geometri ve birim ağırlık BİLİNMİYOR olarak
     * işaretlendi (singleUnknownGeometry) — uydurulmadı.
     * DOĞRULANACAK: /4 ve /5 duvar tabloları girildiğinde bu iki kayıt normal
     * single() yapıcısına çevrilebilir ve ağırlık kendiliğinden hesaplanır.
     * EKLENMEYEN: /6 (Tip ET, ince duvar) — tip harfi ↔ slash eşlemesinden
     * emin olunmadığı için tabloya KONMADI. */
    singleUnknownGeometry({
      id: 'M16878/4', family: 'M16878', tr: 'M16878/4 (Tip E) — PTFE, 600 V, 200 °C',
      spec: 'MIL-W-16878/4', insulation: 'PTFE', plating: 'Gümüş veya nikel kaplı bakır',
      tempC: 200, voltV: 600, awgRange: { thin: 32, thick: 8 },
      wallMm: null, odMm: null,
      note: 'Yer donanımı ve kabin içi montaj teli. DUVAR KALINLIĞI TABLOSU YOK: ' +
        'dış çap ve birim ağırlık BİLİNMİYOR, üretici veri sayfasından girilmelidir. ' +
        'Kaplama siparişte seçilir (gümüş lehimlenebilir, nikel 200 °C üstü içindir).'
    }),
    singleUnknownGeometry({
      id: 'M16878/5', family: 'M16878', tr: 'M16878/5 (Tip EE) — PTFE, 1000 V, 200 °C',
      spec: 'MIL-W-16878/5', insulation: 'PTFE', plating: 'Gümüş veya nikel kaplı bakır',
      tempC: 200, voltV: 1000, awgRange: { thin: 32, thick: 8 },
      wallMm: null, odMm: null,
      note: '/4 ile aynı yapı, kalın duvar / 1000 V sınıfı. DUVAR KALINLIĞI TABLOSU ' +
        'YOK: dış çap ve birim ağırlık BİLİNMİYOR, üretici veri sayfasından girilmelidir.'
    })
  ];

  /* --- Koaksiyel / RF --- *
   * Kaynak: RG tipleri için yaygın katalog nominal dış çapları.
   * BİRİM AĞIRLIK BİLİNMİYOR -> massGm: null bırakılmıştır (uydurulmadı).
   * Bu kablolarda ağırlık üretici kataloğundan girilmelidir.
   */
  const COAX = [
    { id: 'RG-316', tr: 'RG-316 (M17/113) — PTFE dielektrik, FEP kılıf', spec: 'MIL-DTL-17/113', fixedOdMm: 2.49, impedanceOhm: 50, tempC: 200, massGm: null },
    { id: 'RG-178', tr: 'RG-178 (M17/93) — minyatür RF', spec: 'MIL-DTL-17/93', fixedOdMm: 1.80, impedanceOhm: 50, tempC: 200, massGm: null },
    { id: 'RG-179', tr: 'RG-179 (M17/94) — 75 Ω video', spec: 'MIL-DTL-17/94', fixedOdMm: 2.54, impedanceOhm: 75, tempC: 200, massGm: null },
    { id: 'RG-400', tr: 'RG-400 (M17/128) — çift ekranlı', spec: 'MIL-DTL-17/128', fixedOdMm: 4.95, impedanceOhm: 50, tempC: 200, massGm: null },
    { id: 'RG-142', tr: 'RG-142 (M17/60) — çift ekranlı, PTFE', spec: 'MIL-DTL-17/60', fixedOdMm: 4.95, impedanceOhm: 50, tempC: 200, massGm: null },

    /* ---- EK KOAKSİYELLER ----
     * Yukarıdaki beş kayıt PTFE dielektrikli / gümüş kaplı bakır iletkenli
     * havacılık tipleridir ve döngünün varsayılanları onlara göredir. Aşağıdaki
     * dört tip AYNI VARSAYIMLARI TAŞIMAZ, bu yüzden malzemelerini kendileri
     * bildirir (insulation / plating alanları):
     *   · RG-58 / RG-59 : POLİETİLEN dielektrik, kalaylı/çıplak bakır — PTFE
     *       değildir. Sıcaklık sınıfı kılıf malzemesine bağlı olduğundan (PVC,
     *       PE, PVDF ...) tek bir değer verilemez -> tempC null.
     *   · RG-180 : 95 Ω'luk ender bir tiptir; EMPEDANSI kesindir, DIŞ ÇAPI
     *       katalogtan katalağa değiştiği için doğrulanamadı -> fixedOdMm null.
     *       Çapı bilinmeyen bir kablo, çapı yanlış bilinen kablodan iyidir.
     *   · RG-401 : YARI SERT (semi-rigid) — bükülebilir demet kablosu değildir,
     *       dış iletkeni bakır borudur. Demet çapı hesabına girmeden önce
     *       güzergâhın bu tipi kaldırıp kaldırmadığı kontrol edilmelidir.
     * BİRİM AĞIRLIK hepsinde null: bu dosyanın duruşu bozulmadı. */
    { id: 'RG-58', tr: 'RG-58 C/U (M17/28) — 50 Ω, polietilen dielektrik', spec: 'MIL-DTL-17/28', fixedOdMm: 4.95, impedanceOhm: 50, tempC: null, massGm: null, insulation: 'PE (polietilen)', plating: 'Kalaylı bakır', note: 'Tek kat kalaylı bakır örgü ekran. Sıcaklık sınıfı kılıfa bağlı, tek değer verilemez. Birim ağırlık BİLİNMİYOR.' },
    { id: 'RG-59', tr: 'RG-59 B/U — 75 Ω video, polietilen dielektrik', spec: 'MIL-DTL-17 (RG-59 B/U)', fixedOdMm: 6.15, impedanceOhm: 75, tempC: null, massGm: null, insulation: 'PE (polietilen)', plating: 'Çıplak / kalaylı bakır', note: '75 Ω video. Slash numarası doğrulanmadığı için yalnızca aile referansı verildi. Birim ağırlık BİLİNMİYOR.' },
    { id: 'RG-180', tr: 'RG-180 B/U — 95 Ω, PTFE dielektrik', spec: 'MIL-DTL-17 (RG-180 B/U)', fixedOdMm: null, impedanceOhm: 95, tempC: 200, massGm: null, note: 'ENDER 95 Ω tip. DIŞ ÇAP DOĞRULANAMADI -> null bırakıldı, üretici kataloğundan girilmelidir. Birim ağırlık da BİLİNMİYOR.' },
    { id: 'RG-401', tr: 'RG-401 — 50 Ω yarı sert (semi-rigid), PTFE', spec: 'MIL-DTL-17 (RG-401)', fixedOdMm: 6.35, impedanceOhm: 50, tempC: 200, massGm: null, plating: 'Gümüş kaplı bakır (iç), bakır boru (dış)', note: 'YARI SERT: bükülmez, tezgâhta şekillendirilir. Demet içine serbestçe alınamaz. Birim ağırlık BİLİNMİYOR.' }
  ];
  COAX.forEach((c) => {
    TYPES.push({
      id: c.id, family: 'COAX', tr: c.tr, spec: c.spec, kind: 'coax',
      conductors: 1, shielded: true, jacketed: true,
      /* Varsayılanlar havacılık PTFE tipleri içindir; farklı yapıdaki kayıt
       * malzemesini kendisi bildirir (bkz. ek koaksiyeller notu). */
      insulation: c.insulation || 'PTFE',
      plating: c.plating || 'Gümüş kaplı bakır',
      tempC: c.tempC, voltV: null, awgRange: null,
      wallMm: null, odMm: null, fixedOdMm: c.fixedOdMm != null ? c.fixedOdMm : null,
      impedanceOhm: c.impedanceOhm, massGm: c.massGm,
      note: c.note || 'Birim ağırlık BİLİNMİYOR — üretici kataloğundan doğrulayın.'
    });
  });

  /* --- Veri yolu kabloları (twinax) ---
   * DAYANAK: MIL-STD-1553B veri yolu kablosunun karakteristik empedansı
   * 1 MHz'te 70–85 Ω aralığında olmalıdır; sektörde nominal değer 78 Ω'dur.
   * Empedans bu ailenin TEK KESİN sayısıdır ve tasarımın da asıl kısıtıdır
   * (sonlandırma dirençleri ve kol uzunlukları ona göre seçilir).
   *
   * DIŞ ÇAP, SICAKLIK ve BİRİM AĞIRLIK BİLEREK null: 1553 twinax'ı her üretici
   * farklı damar kesiti, farklı ekran katı (tek/çift örgü) ve farklı kılıfla
   * üretir; tek bir nominal değer bu ailede yanlış olur. Koaksiyellerdeki
   * duruşun aynısı: bilinmiyorsa null, kullanıcı g/m alanından kapatır.
   *
   * kind: 'twinax' — massInfo bu türü de "tablodan gelir" grubuna alır, yani
   * kütlesi bilinmediğinde core/mass.js VARSAYILAN TİPE DÜŞMEZ. Ekranlı,
   * kılıflı, iki damarlı bir veri yolu kablosunun gramını tek damarlı montaj
   * telinden almak, başka bir nesnenin ağırlığını bunun ağırlığı diye
   * raporlamak olurdu. */
  const TWINAX = [
    {
      id: 'MIL-1553-TWINAX',
      tr: 'MIL-STD-1553B veri yolu — 78 Ω ekranlı twinax',
      spec: 'MIL-STD-1553B (veri yolu kablosu)',
      impedanceOhm: 78, tempC: null, fixedOdMm: null, massGm: null,
      note: 'Empedans 1 MHz\'te 70–85 Ω olmalıdır; nominal 78 Ω. Dış çap, sıcaklık ' +
        've birim ağırlık üreticiye göre değiştiğinden BİLİNMİYOR bırakıldı.'
    }
  ];
  TWINAX.forEach((c) => {
    TYPES.push({
      id: c.id, family: 'DATABUS', tr: c.tr, spec: c.spec, kind: 'twinax',
      conductors: 2, shielded: true, jacketed: true,
      insulation: null, plating: null,
      tempC: c.tempC, voltV: null, awgRange: null,
      wallMm: null, odMm: null, fixedOdMm: c.fixedOdMm,
      impedanceOhm: c.impedanceOhm, massGm: c.massGm,
      note: c.note
    });
  });

  /* --- M27500 çok damarlı ekranlı kablo ailesi ---
   * Gösterim: M27500-<AWG><temel kablo kodu><damar sayısı><ekran kodu><kılıf kodu>
   *   örn. M27500-22TG2T14 = 22 AWG, TG temel kablo, 2 damar,
   *        T = kalaylı bakır örgü ekran, 14 = ETFE kılıf
   *
   * DİKKAT: Temel kablo harf kodlarının (TE/TG/SB/SD/RC ...) tam listesi
   * M27500 şartnamesinin ek tablosundadır. Burada yalnızca iki yaygın kod
   * eşlenmiştir ve BU EŞLEME DOĞRULANMALIDIR.
   *
   * Ekran ve kılıf boyutları TABLO DEĞİL, geometriden hesaplanır:
   *   çekirdek çapı = damar sayısına göre kesin daire paketleme oranı
   *                   (1 -> 1.000, 2 -> 2.000, 3 -> 2.155, 4 -> 2.414) × temel kablo çapı
   *   dış çap       = çekirdek + 2 × ekran duvarı + 2 × kılıf duvarı
   */
  const M27500_BASICS = [
    { code: 'TG', base: 'M22759/16', tr: 'kalaylı bakır / ETFE', note: 'kod eşlemesi doğrulanmalı' },
    { code: 'SB', base: 'M22759/11', tr: 'gümüş kaplı bakır / PTFE', note: 'kod eşlemesi doğrulanmalı' }
  ];
  /* Kesin daire paketleme oranları (eşit çaplı daireler bir daire içinde) */
  const CORE_RATIO = { 1: 1.0, 2: 2.0, 3: 2.155, 4: 2.414, 5: 2.701, 6: 3.0, 7: 3.0 };
  const M27500_SHIELD_WALL_MM = 0.20;   /* tek kat kalaylı bakır örgü, tek taraf */
  const M27500_SHIELD_FILL = 0.45;      /* örgünün metal doluluk oranı (hacimce) */
  const M27500_JACKET_WALL_MM = 0.25;   /* ETFE dış kılıf, tek taraf */

  /* Damar sayısı ÜST SINIRI 7'DİR VE BU KEYFİ DEĞİLDİR: çekirdek çapı
   * CORE_RATIO tablosundan gelir ve o tablo yalnızca 1–7 için EŞİT ÇAPLI
   * DAİRELERİN KESİN paketleme oranını taşır (geometrik teorem, kestirim
   * değil). 8 ve üstünde kesin oran YOKTUR, bu yüzden multiOd oradan çap
   * ÜRETMEZ (bkz. multiOd içindeki gerekçe) — tahmini "hesaplanmış çap" diye
   * sunmayız.
   *
   * PEKİ 8+ DAMARLI TİPLER NEDEN YİNE DE TABLODA (aşağıdaki ikinci döngü)?
   * Çünkü tipi HİÇ TANIMAMAK, tanıyıp "bilmiyorum" demekten DAHA KÖTÜDÜR.
   * Tanınmayan bir parça numarasında core/mass.js varsayılan tipe (M22759/16)
   * düşer: 8 damarlı, ekranlı, kılıflı bir kablonun gramını TEK DAMARLI bir
   * montaj telinin gramıyla raporlar — hem de "varsayıldı" etiketiyle, yani
   * makul görünerek. Aşağıdaki kayıtlar massFromTable ile işaretlidir; bu
   * sayede cevap 'bilinmiyor' olur, varsayıma DÜŞÜLMEZ ve kalem Malzeme
   * Listesi'nde "kütlesi eksik" diye sayılır. Kullanıcı üretici kataloğundaki
   * çapı ve g/m'yi girerek kalemi kapatır. */
  M27500_BASICS.forEach((b) => {
    for (let n = 1; n <= 7; n++) {
      TYPES.push({
        id: 'M27500-' + n + b.code,
        family: 'M27500',
        tr: 'M27500 — ' + n + ' damar, ' + b.tr + ', ekranlı + kılıflı',
        spec: 'MIL-DTL-27500',
        kind: 'multi',
        conductors: n,
        shielded: true,
        jacketed: true,
        baseTypeId: b.base,
        basicCode: b.code,
        insulation: 'ETFE (kılıf)',
        plating: null,
        tempC: b.base === 'M22759/11' ? 200 : 150,
        voltV: 600,
        awgRange: { thin: 24, thick: 12 },
        wallMm: null,
        odMm: null,
        note: 'Dış çap ve ağırlık geometriden HESAPLANIR. ' + b.note
      });
    }

    /* 8–12 damar: TANINIR ama ÖLÇÜLMEZ (gerekçesi yukarıdaki blok başlığında).
     * kind 'multi' DEĞİL: 'multi' olsaydı odInfo multiOd'a girer, multiOd da
     * kesin oran bulamayıp null dönerdi — sonuç aynı olurdu ama niyet okunmaz
     * hâle gelirdi. Ayrı kind, "bu ailenin geometrisi bilinmiyor" bilgisini
     * kaydın kendisinde taşır ve massFromTable ile birlikte kütlenin de
     * 'bilinmiyor' dönmesini sağlar. */
    for (let n = 8; n <= 12; n++) {
      TYPES.push({
        id: 'M27500-' + n + b.code,
        family: 'M27500',
        tr: 'M27500 — ' + n + ' damar, ' + b.tr + ', ekranlı + kılıflı',
        spec: 'MIL-DTL-27500',
        kind: 'multi-unknown-geom',
        conductors: n,
        shielded: true,
        jacketed: true,
        baseTypeId: b.base,
        basicCode: b.code,
        insulation: 'ETFE (kılıf)',
        plating: null,
        tempC: b.base === 'M22759/11' ? 200 : 150,
        voltV: 600,
        awgRange: { thin: 24, thick: 12 },
        wallMm: null,
        odMm: null,
        fixedOdMm: null,
        massFromTable: true,
        massGm: null,
        note: 'DIŞ ÇAP VE BİRİM AĞIRLIK BİLİNMİYOR: 7 damardan büyük demetlerde ' +
          'eşit çaplı dairelerin kesin paketleme oranı yoktur, çap tahmin edilirdi. ' +
          'İkisini de üretici kataloğundan girin. Sıcaklık, gerilim ve damar ' +
          'kesiti aralığı şartnameden gelir ve geçerlidir. ' + b.note
      });
    }
  });

  const BY_TYPE = {};
  TYPES.forEach((t) => { BY_TYPE[t.id.toUpperCase()] = t; });

  function cableTypes() { return TYPES.slice(); }
  function typeIds() { return TYPES.map((t) => t.id); }

  /* ================= 6) Parça numarası çözümleme ================= */

  /* 'M22759/16-20-2' -> { typeId:'M22759/16', awg:'20' }
   * 'M27500-22TG2T14' -> { typeId:'M27500-2TG', awg:'22', conductors:2 }
   * 'RG-316'          -> { typeId:'RG-316', awg:null }
   */
  function parsePartNumber(pn) {
    const s = String(pn == null ? '' : pn).trim().toUpperCase();
    if (!s) return null;

    let m = s.match(/^M27500-?(\d{1,2})([A-Z]{2})(\d{1,2})/);
    if (m) {
      const n = Number(m[3]);
      const code = M27500_BASICS.some((b) => b.code === m[2]) ? m[2] : 'TG';
      const id = 'M27500-' + n + code;
      return {
        typeId: BY_TYPE[id] ? id : null,
        awg: m[1], conductors: n, basicCode: m[2],
        codeKnown: M27500_BASICS.some((b) => b.code === m[2]),
        raw: s
      };
    }

    /* M16878 de aynı "aile/slash-AWG" kalıbını kullanır (M16878/4-22), bu yüzden
     * ayrı bir dal değil, aynı düzenli ifadeye eklendi. Mevcut iki ailenin
     * çözümlemesi değişmedi. */
    m = s.match(/^(M22759\/\d+|M81044\/\d+|M16878\/\d+)(?:-(\d{1,2}))?/);
    if (m) {
      return { typeId: BY_TYPE[m[1]] ? m[1] : null, awg: m[2] || null, conductors: 1, raw: s };
    }

    m = s.match(/^(RG-?\d+)/);
    if (m) {
      const id = m[1].replace(/^RG-?/, 'RG-');
      return { typeId: BY_TYPE[id] ? id : null, awg: null, conductors: 1, raw: s };
    }

    if (BY_TYPE[s]) return { typeId: s, awg: null, conductors: BY_TYPE[s].conductors, raw: s };
    return null;
  }

  /* Tip kaydını id ya da parça numarasından bulur. */
  function findType(ref) {
    const s = String(ref == null ? '' : ref).trim().toUpperCase();
    if (!s) return null;
    if (BY_TYPE[s]) return BY_TYPE[s];
    const p = parsePartNumber(s);
    return (p && p.typeId && BY_TYPE[p.typeId.toUpperCase()]) || null;
  }

  function supportsAwg(type, awg) {
    if (!type) return false;
    if (!type.awgRange) return true;          /* koaksiyel: AWG bağımsız */
    const n = Number(normAwg(awg));
    if (!isFinite(n)) return false;
    if (!byAwg(String(n))) return false;      /* tabloda olmayan AWG */
    return n <= type.awgRange.thin && n >= type.awgRange.thick;
  }

  /* ================= 7) Dış çap ================= */

  function wallFor(type, awg) {
    if (!type || !type.wallMm) return null;
    const w = type.wallMm[normAwg(awg)];
    return w == null ? null : w;
  }

  function singleOd(type, awg) {
    if (type.odMm && type.odMm[normAwg(awg)] != null) {
      return { mm: type.odMm[normAwg(awg)], source: 'tablo' };
    }
    const a = byAwg(awg);
    const w = wallFor(type, awg);
    if (!a || w == null) return null;
    return { mm: a.condDMm + 2 * w, source: 'hesaplanan' };
  }

  /* M27500 çekirdek + ekran + kılıf */
  function multiOd(type, awg) {
    const base = BY_TYPE[String(type.baseTypeId).toUpperCase()];
    if (!base) return null;
    const b = singleOd(base, awg);
    if (!b) return null;
    /* KESİN ORAN YOKSA ÇAP ÜRETİLMEZ.
     * Burada eskiden sqrt(n/0.80) yedek formülü vardı: o bir doluluk faktörü
     * TAHMİNİDİR, CORE_RATIO'daki gibi bir teorem değil. İkisi de aynı yoldan
     * 'hesaplanan' etiketiyle dönünce çağıran taraf teoremi tahminden ayırt
     * edemiyordu — demet çapı ve ondan seçilen kılıf ölçüsü sessizce yanlış
     * çıkardı. Oran yoksa doğru cevap "bilmiyorum"dur; kullanıcı üretici
     * kataloğundaki çapı girer. (Bu dal bugün YALNIZCA 7 damardan büyük
     * türevlere düşer; 1–7 için CORE_RATIO kesin değeri taşır, yani mevcut
     * hiçbir tipin çıktısı değişmedi.) */
    const ratio = CORE_RATIO[type.conductors];
    if (ratio == null) return null;
    const core = ratio * b.mm;
    const od = core + 2 * M27500_SHIELD_WALL_MM + 2 * M27500_JACKET_WALL_MM;
    return { mm: od, source: 'hesaplanan', coreMm: core, baseOdMm: b.mm };
  }

  function odInfo(typeRef, awg) {
    const t = findType(typeRef);
    if (!t) return null;
    if (t.fixedOdMm != null) return { mm: t.fixedOdMm, source: 'tablo' };
    if (!supportsAwg(t, awg)) return null;
    return t.kind === 'multi' ? multiOd(t, awg) : singleOd(t, awg);
  }

  function odFor(typeRef, awg) {
    const i = odInfo(typeRef, awg);
    return i ? rnd(i.mm, 2) : null;
  }

  /* ================= 8) Birim ağırlık (g/m) =================
   * YÖNTEM (tablo değil, hesaplama):
   *   iletken   = kesit(mm²) × 8.89 g/cm³ × 1.02 (örgü yatış payı)
   *   yalıtım   = π/4 × (dışÇap² − iletkenÇapı²) mm² × yalıtım yoğunluğu
   *   ekran     = π × (çekirdek + duvar) × duvar × 8.89 × 0.45 (örgü doluluk)
   *   kılıf     = π × (ekranDışı + duvar) × duvar × ETFE yoğunluğu
   * Not: 1 mm² kesit × 1 m = 1 cm³ olduğundan mm² × g/cm³ doğrudan g/m verir.
   * Doğrulama: M22759/16-22 için 3.8 g/m hesaplanır; katalog değeri ~4.0 g/m.
   */
  /* Ağırlığı GEOMETRİDEN hesaplanamayan tipler: değeri ya tablodan gelir ya da
   * bilinmez. Koaksiyelde dielektrik + örgü + kılıf katmanları, twinax'ta ayrıca
   * büküm; ikisinde de duvar kalınlıkları şartnamede tek tek verilmez.
   * massFromTable bayrağı, duvar tablosu olmayan TEK DAMARLI aileleri de bu
   * gruba katar (bkz. singleUnknownGeometry).
   * NOT: liste eskiden 'coax' sabitiydi; genişletildi ama mevcut koaksiyel
   * kayıtların davranışı BİREBİR AYNI kaldı. */
  const MASS_FROM_TABLE_KINDS = { coax: true, twinax: true };
  function massIsFromTable(t) {
    return !!(t && (MASS_FROM_TABLE_KINDS[t.kind] || t.massFromTable === true));
  }

  function conductorMass(awg) {
    const a = byAwg(awg);
    return a ? a.mm2 * MATERIALS.CU.densityGcm3 * LAY_FACTOR : null;
  }

  function annulusMass(odMm, idMm, materialKey) {
    const mat = MATERIALS[materialKey];
    if (!mat || odMm == null || idMm == null || odMm <= idMm) return null;
    return (Math.PI / 4) * (odMm * odMm - idMm * idMm) * mat.densityGcm3;
  }

  function massInfo(typeRef, awg) {
    const t = findType(typeRef);
    if (!t) return null;

    if (massIsFromTable(t)) {
      /* Ağırlık tablosu YOK -> bilinmiyor. Uydurulmaz.
       * Dönüş NESNEDİR ama gPerM null'dır: core/mass.js'in massLookup'ı tam
       * olarak bu ayrımı okur ("tipi tanıyorum, ağırlığını bilmiyorum") ve
       * kalemi varsayılan tipe DÜŞÜRMEDEN bilinmeyen sayar. null döndürmek
       * bu bilgiyi yok eder ve kalemi sessizce varsayıma çevirirdi. */
      return { gPerM: t.massGm != null ? t.massGm : null, source: t.massGm != null ? 'tablo' : 'bilinmiyor' };
    }
    if (!supportsAwg(t, awg)) return null;
    const a = byAwg(awg);
    if (!a) return null;

    if (t.kind === 'multi') {
      const base = BY_TYPE[String(t.baseTypeId).toUpperCase()];
      const bm = base ? massInfo(base.id, awg) : null;
      const geo = multiOd(t, awg);
      if (!bm || bm.gPerM == null || !geo) return null;
      const core = geo.coreMm;
      const shieldOd = core + 2 * M27500_SHIELD_WALL_MM;
      const shield = Math.PI * (core + M27500_SHIELD_WALL_MM) * M27500_SHIELD_WALL_MM
        * MATERIALS.CU.densityGcm3 * M27500_SHIELD_FILL;
      const jacket = Math.PI * (shieldOd + M27500_JACKET_WALL_MM) * M27500_JACKET_WALL_MM
        * MATERIALS.ETFE.densityGcm3;
      return {
        gPerM: bm.gPerM * t.conductors + shield + jacket,
        source: 'hesaplanan',
        parts: { conductors: bm.gPerM * t.conductors, shield: shield, jacket: jacket }
      };
    }

    const od = singleOd(t, awg);
    if (!od) return null;
    const cm = conductorMass(awg);
    const im = annulusMass(od.mm, a.condDMm, t.insulation);
    if (cm == null || im == null) return null;
    return { gPerM: cm + im, source: 'hesaplanan', parts: { conductor: cm, insulation: im } };
  }

  function massPerMeter(typeRef, awg) {
    const i = massInfo(typeRef, awg);
    return (i && i.gPerM != null) ? rnd(i.gPerM, 3) : null;
  }

  /* ================= 9) Birleşik sorgu ================= */

  /* spec(parçaNo | tipId, awg) -> tüm türetilmiş değerler, bilinmiyorsa null */
  function spec(ref, awg) {
    const parsed = parsePartNumber(ref);
    const t = findType(ref);
    if (!t) return null;
    const a = normAwg(awg != null && awg !== '' ? awg : (parsed && parsed.awg) || '');
    if (t.awgRange && !supportsAwg(t, a)) return null;

    const oi = odInfo(t.id, a);
    const mi = massInfo(t.id, a);
    const aw = byAwg(a);

    return {
      typeId: t.id,
      family: t.family,
      tr: t.tr,
      spec: t.spec,
      awg: aw ? aw.awg : null,
      conductors: t.conductors,
      shielded: !!t.shielded,
      jacketed: !!t.jacketed,
      insulation: t.insulation,
      plating: t.plating || null,
      tempC: t.tempC != null ? t.tempC : null,
      voltV: t.voltV != null ? t.voltV : null,
      impedanceOhm: t.impedanceOhm != null ? t.impedanceOhm : null,
      areaMm2: aw ? aw.mm2 : null,
      condDMm: aw ? aw.condDMm : null,
      odMm: oi ? rnd(oi.mm, 2) : null,
      odSource: oi ? oi.source : 'bilinmiyor',
      massGm: (mi && mi.gPerM != null) ? rnd(mi.gPerM, 3) : null,
      massSource: mi ? mi.source : 'bilinmiyor',
      ohmKm: aw ? aw.ohmKm : null,
      ampA: aw ? aw.ampA : null,
      note: t.note || '',
      disclaimer: DISCLAIMER
    };
  }

  /* ================= 10) Kılıf / koruma malzemeleri =================
   * id'ler HSchema.SLEEVE_TYPES ile birebir aynıdır.
   *   wallMm      : tek taraf nominal duvar kalınlığı (mm)
   *   odGrowthMm  : demet dış çapına eklenen toplam artış (mm)
   *   fill        : malzemenin hacimce doluluk oranı (örgü/spiral için < 1)
   *   margin      : ölçü seçiminde demet çapına uygulanan emniyet katsayısı
   *   sizesMm     : standart nominal ölçüler (mm)
   * Ağırlık: π × (demetÇapı + duvar) × duvar × yoğunluk × doluluk  [g/m]
   * Kaynak: kılıf üreticilerinin genel katalog duvar/ölçü değerleri; nihai
   * seçim üretici kataloğundan doğrulanmalıdır.
   */
  const SLEEVES = {
    braid: {
      id: 'braid', tr: 'Örgü Kılıf (PET)', material: 'PET',
      wallMm: 0.35, odGrowthMm: 0.70, fill: 0.40, margin: 1.05,
      sizesMm: [3.2, 4.8, 6.4, 9.5, 12.7, 19.1, 25.4, 31.8, 38.1, 50.8],
      note: 'Genişleyebilir örgü; nominal ölçü ±%50 esner.'
    },
    'emi-braid': {
      id: 'emi-braid', tr: 'EMI Ekran Örgüsü (kalaylı bakır)', material: 'CU',
      wallMm: 0.30, odGrowthMm: 0.60, fill: 0.45, margin: 1.05,
      sizesMm: [3.2, 4.8, 6.4, 9.5, 12.7, 19.1, 25.4, 31.8, 38.1, 50.8],
      note: 'Metalik örgü; ağırlığı diğer kılıflara göre çok yüksektir.'
    },
    heatshrink: {
      id: 'heatshrink', tr: 'Isıyla Daralan Makaron (2:1 poliolefin)', material: 'PO',
      wallMm: 0.50, odGrowthMm: 1.00, fill: 1.0, margin: 1.25,
      sizesMm: [1.6, 2.4, 3.2, 4.8, 6.4, 9.5, 12.7, 19.1, 25.4, 38.1, 50.8],
      note: 'Ölçü = büzülmeden önceki iç çap; demet çapından büyük seçilir.'
    },
    spiral: {
      id: 'spiral', tr: 'Spiral Sarım (PA6)', material: 'PA',
      wallMm: 0.80, odGrowthMm: 1.60, fill: 0.50, margin: 1.10,
      sizesMm: [4, 6, 8, 10, 12, 16, 20, 25, 32, 40, 50],
      note: 'Aralıklı sarım; uzunluk başına malzeme yaklaşık yarı yarıyadır.'
    },
    convoluted: {
      id: 'convoluted', tr: 'Konvolüt Boru (PA6 / PA12)', material: 'PA',
      wallMm: 0.60, odGrowthMm: 3.00, fill: 0.65, margin: 1.15,
      sizesMm: [4.5, 6.5, 8.5, 10, 13, 17, 21.2, 25, 29, 36, 48],
      note: 'Ölçü = iç çap. Konvolüsyon nedeniyle dış çap belirgin büyür.'
    },
    tape: {
      id: 'tape', tr: 'Kablo Bandı (%50 bindirmeli)', material: 'PVC',
      wallMm: 0.36, odGrowthMm: 0.72, fill: 1.0, margin: 1.0,
      sizesMm: null,
      note: '%50 bindirme = 2 kat; duvar tek kat bandın (0.18 mm) iki katıdır. Standart ölçü yoktur.'
    }
  };

  function sleeve(id) { return SLEEVES[String(id || '')] || null; }
  function sleeveTypes() { return Object.keys(SLEEVES).map((k) => SLEEVES[k]); }
  function sleeveGrowthMm(id) { const s = sleeve(id); return s ? s.odGrowthMm : null; }
  function sleeveSizes(id) { const s = sleeve(id); return (s && s.sizesMm) ? s.sizesMm.slice() : null; }

  /* Verilen demet dış çapı için kılıfın birim ağırlığı (g/m). */
  function sleeveMassPerMeter(id, bundleOdMm) {
    const s = sleeve(id);
    const d = Number(bundleOdMm);
    if (!s || !isFinite(d) || d <= 0) return null;
    const mat = MATERIALS[s.material];
    if (!mat) return null;
    return rnd(Math.PI * (d + s.wallMm) * s.wallMm * mat.densityGcm3 * s.fill, 3);
  }

  window.HWireSpec = {
    DISCLAIMER, MATERIALS, AWG_TABLE, AWG_LIST, TYPES, SLEEVES,
    CORE_RATIO, LAY_FACTOR,
    byAwg, awgList, areaMm2, resistancePerKm, ampacity, condDiameter,
    cableTypes, typeIds, findType, parsePartNumber, supportsAwg,
    spec, odFor, odInfo, massPerMeter, massInfo, conductorMass,
    sleeve, sleeveTypes, sleeveMassPerMeter, sleeveGrowthMm, sleeveSizes
  };
})();

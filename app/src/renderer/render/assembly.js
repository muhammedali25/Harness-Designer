/* Harness Designer - Harness Montaj (Assembly) Teknik Çizimi
 *
 * MODEL — demet bir AĞAÇ DEĞİL, bir GRAFTIR
 *   Konektörler, dallanma / ek / topraklama noktaları ve hat üstü elemanlar
 *   düğümdür; aralarındaki demet parçaları kenardır. `buildGraph`, telin kayıtlı ara güzergâh noktalarını izler.
 *   Her ardışık nokta çifti bir fiziksel parçadır; aynı parçadan geçen teller
 *   birlikte çizilir. Ara güzergâhı olmayan tel doğrudan iki ucu birleştirir. Graf çevrimli olabilir ve gerçek kablajlarda çoğu zaman öyledir.
 *
 *   ESKİ (v2.4.0 — v2.10.0) MODELİN HATASI: graf bir kapsayan ağaca indiriliyor,
 *   ağaca girmeyen (çevrim kapatan) kenarlar hiç çizilmiyor, o kablolar ağaç
 *   üzerindeki yol boyunca "geçiriliyordu". Bu fiziksel olarak yanlıştır:
 *   örnek projede D1—J3 kablosu 150 mm'lik AYRI bir parçadır, ama ağaç yolu
 *   (D1→BP1→J1→SP1→J3) 980 mm idi ve kablo o yol üzerindeki her parçanın damar
 *   sayısını sahte olarak şişiriyordu. Kullanıcının bildirdiği "diyodun iki
 *   ucu bağlı görünmüyor", "SP/BP gerçekten dallandırmıyor" şikâyetlerinin
 *   kök nedeni buydu.
 *
 *   YENİ MODEL: ağaç yalnızca YERLEŞİM içindir (soldan sağa okunabilir gövde).
 *   Çevrim kapatan kenarlar da GERÇEK PARÇA olarak çizilir; ana gövdenin
 *   üstünde veya altında, kesişme ve sembol engellerine göre seçilen yollarda iki düğümü doğrudan
 *   birleştirirler. Değişmez kural: BLOK ŞEMADAKİ HER KABLO, çizimde uçlarını
 *   fiziksel olarak birleştiren bir parça üzerinde görünür; hiçbir kablo
 *   gerçekte izlemediği bir yoldan geçirilmez.
 *
 *   Bu yüzden çizim:
 *     1) Bağlantı grafiğini kurar,
 *     2) yerleşim için bir kapsayan ağaç seçer (kalanlar geri dönüş parçası),
 *     3) her parçanın damar sayısını = o kenardaki kablo sayısı alır,
 *     4) parçayı damar sayısıyla orantılı KALINLIKTA bir demet olarak çizer,
 *        üzerine tanımlıysa çorap / makaron / örgü desenini işler.
 *
 *   Ana demet kalın, uç dallar ince görünür; tek damarlı dallar tek kablo
 *   olarak çizilir. Teknik çizim kuralları gereği etiketler demetin altında,
 *   referanslar üstünde, ölçüler en altta ayrı bir kuşakta toplanır.
 *
 * ÇİZİM BİLDİRİMLERİ (çizim denetimi ve testler bunları okur)
 *   .as-sym   data-ref/data-kind/data-rear/data-face/data-y — konektör, terminal
 *   .as-part  data-ref/data-kind/data-in/data-out/data-y    — düğüm, bileşen
 *   demet yolu  data-a/data-b (parçanın birleştirdiği iki varlık),
 *               data-stub (sap), data-ret (geri dönüş parçası)
 *   .as-seg-text data-len (gerçek mm) / data-draw (çizilen px) / data-stub /
 *               data-ret / data-a / data-b
 *
 * KONEKTÖRÜN İKİ UCU AYNI DEĞİLDİR
 *   Bir konektörün EŞLEŞME YÜZÜ (mating face) karşı konektöre takılır; oradan
 *   asla kablo çıkmaz. Kablolar yalnızca ARKA taraftan (backshell + buşon)
 *   çıkar. Yani konektör her zaman bir hattın SONUDUR, geçiş elemanı değildir.
 *   Aynı kural terminaller için de geçerlidir: kablo yalnızca kıvırma namlusu
 *   tarafından girer.
 *
 *   Bağlantı ağacında bir konektör/terminal ARA düğüm olarak çıkarsa (birden
 *   çok dalı varsa) çizime olduğu gibi konamaz — konsa demet gövdenin içinden
 *   geçip eşleşme yüzünden çıkardı. Bunun yerine o konektörün ARKASINA bir
 *   dallanma (breakout) noktası konur, demet orada ayrılır ve konektör demetin
 *   üstünde/altında kısa bir SAP ile gösterilir (bkz. stubTree). Diyot, direnç
 *   gibi hat üstü elemanlar ile ek/dallanma noktaları bunun istisnasıdır;
 *   onlar gerçekten iki uçlu geçiş elemanıdır.
 */
(function () {
  const ROOT_X = 190;
  const LANE = 150;            // yatay dal şeridi yüksekliği
  const V_LANE = 240;          // DİKEY sap şeridi: konektör gövdesi + arka aksesuar dik durur
  const MIN_SEG = 170;
  const MAX_SEG = 330;
  const TARGET_RUN = 1150;     // ana hattın hedef çizim genişliği (sayfa payı)
  const RUN_SEG_MAX = 520;     // tek parçalık gövdede bile sağda boşluk kalmasın
  const RUN_SEG_MIN = 110;     // çok uzun zincirlerde parça başına en az pay
  const TREE_GAP = 190;
  const SYM = 1.35;            // konektör sembol ölçeği (çizim ölçeğinde büyük)
  const STUB = 92;             // ara konektörü demete YATAY bağlayan sapın boyu
  const V_STUB = 30;           // dikey sapta konektörün arkası ile gövde arasındaki demet

  /* Ana hattın kaç parçadan geçtiğine göre çizim bandı (parça başına px).
   *
   * ESKİ HALİ sabit [170, 330] idi ve bandın üst sınırı TARGET_RUN / derinlik
   * ile daraltılıyordu. İki yönde de hatalıydı: TEK parçalık bir gövde 330
   * px'te durup sayfanın sağ yarısını boş bırakıyordu (yıldız topolojide sağ
   * boşluk %42 ölçüldü), ALTI parçalık bir zincirde ise alt sınır 230 px
   * olduğu için gövde 1380 px'e çıkıp tuvali taşırıyordu. Bant artık iki
   * yönde de gövdeyi TARGET_RUN'a oturtur. */
  function bandOf(segs) {
    const n = Math.max(1, segs || 1);
    const hi = Math.max(RUN_SEG_MIN, Math.min(RUN_SEG_MAX, TARGET_RUN / n));
    return { lo: Math.min(MIN_SEG, hi * 0.62), hi };
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  const n1 = (v) => Number(v).toFixed(1);

  const TEXT = {
    tr: {
      title: 'HARNESS MONTAJ ÇİZİMİ / HARNESS ASSEMBLY DRAWING',
      aria: 'Kablo demeti montaj çizimi — ölçeksiz',
      empty: 'Bağlantı tanımlanmadı — önce Blok Şema sayfasında konektör ve kablo ekleyin.',
      noDrawable: 'Çizilebilir bağlantı bulunamadı.', separate: 'AYRI DEMET',
      routeTotal: 'GÜZERGÂH PARÇA TOPLAMLARI · KESİM BOYU DEĞİLDİR',
      routeUnknown: 'Hesaplanamadı — parça boylarını kontrol edin',
      routeChoice: 'Birden fazla fiziksel yol var; kayıtlı dalı açarak güzergâhı doğrulayın.',
      noLength: 'Boy girilmemiş', missingLength: 'Boy eksik', longestWire: 'En uzun tel: ',
      conductors: (n) => n + ' damar', twisted: (n) => n + ' bükümlü damar',
      twistGroup: 'bükümlü grup',
      bundleGroup: 'demet',
      sharedCover: 'ortak kaplama',
      fanoutLead: 'ortak gövde',
      fanoutLeg: 'ayrılan kol',
      fanoutLength: 'ortak kaplama boyu',
      fanoutLengthMissing: (ref) => ref + ' · Ortak kaplama boyunu demet ayarlarında girin.',
      fanoutOverlap: (ref, shown) => ref + ' · Ortak çıkış ' + shown + ' ile çakışıyor. Her demet için ortak güzergâhı kaydedin.',
      fanoutOverlapNote: 'Çakışan demetlerin tümü gösterilemedi. Güzergâh ve kaplama yerlerini imalat öncesi doğrulayın.',
      fanoutNote: 'Ortak demet gövdesi ve ayrılma noktası yerleşim simgesidir. Uç bağlantılarını değiştirmez.',
      noSharedRoute: (ref) => ref + ' · Demet üyeleri kayıtlı bir güzergâh parçasını paylaşmıyor.',
      sharedLengthMissing: (ref) => ref + ' · Ortak kaplama boyu için güzergâh ölçülerini tamamlayın.',
      missing: (n) => n + ' demet parçasının boyu eksik. Eksik yollarda toplam uzunluk verilmez.',
      mixed: (n) => n + ' parçada farklı tel uzunlukları var. En uzun tel gösterildi; kesin demet boyu için parça uzunluğu tanımlayın.',
      omitted: (n) => n + ' tel, geçerli iki bağlantı ucu olmadığı için çizilemedi.',
      split: (n) => 'Proje ' + n + ' ayrı demet içeriyor. Her biri çizimde ayrı gösterildi.',
      overlap: (refs) => 'Elle yerleşimde üst üste gelen parçalar: ' + refs + '.',
      obstructed: (refs) => 'Elle yerleşimde sembol üzerinden geçen bağlantı: ' + refs + '.',
      corridorUnavailable: (refs) => 'Seçilen çizim koridoru kullanılamadı: ' + refs + '.',
      units: (tol) => "Ölçüler mm'dir." + (tol ? ' Tolerans ' + tol + ' mm.' : ''),
      scale: 'Ölçeksizdir; yazılı ölçüler geçerlidir.',
      thickness: 'Demet kalınlığı damar sayısına göre çizilmiştir; gerçek dış çapı göstermez.',
      lengths: 'Güzergâh toplamları gösterilen yolu izler; konektör gövde boylarını ve kesim paylarını içermez.',
      crossingNote: 'Çizgi kesişimleri bağlantı göstermez. Ek ve dallanma noktaları kendi referanslarıyla işaretlenir.',
      twistNote: 'Örgü sembolü bükümlü damarları gösterir; çizilen sarım aralığı gerçek büküm adımı değildir.',
      shieldNote: 'Ekran bağlantıları proje talimatına göre yapılacaktır; arka kapak tek başına topraklama bağlantısını doğrulamaz.',
      guide: 'KABLO / DEMET KAPLAMA KILAVUZU',
      covers: ['TEK KABLO / KORUMASIZ', 'KORUMASIZ DEMET', 'ISIYLA DARALAN MAKARON',
        'KÖRÜKLÜ KORUMA BORUSU', 'ÖRGÜ KORUMA KILIFI', 'EMI EKRAN ÖRGÜSÜ', 'SPİRAL SARIM', 'KABLO BANDI']
    },
    en: {
      title: 'HARNESS ASSEMBLY DRAWING',
      aria: 'Harness assembly drawing — not to scale',
      empty: 'No connections defined. Add connectors and wires to the block diagram first.',
      noDrawable: 'No drawable connections found.', separate: 'SEPARATE HARNESS',
      routeTotal: 'ROUTE SEGMENT TOTALS · NOT CUT LENGTHS',
      routeUnknown: 'Unavailable. Check the segment lengths.',
      routeChoice: 'Multiple physical paths are possible. Open a recorded branch to verify its route.',
      crossingNote: 'Line crossings indicate no connection. Splices and breakouts carry their own references.',
      noLength: 'Length not entered', missingLength: 'Length missing', longestWire: 'Longest wire: ',
      conductors: (n) => n + ' conductor' + (n === 1 ? '' : 's'),
      twisted: (n) => n + ' twisted conductor' + (n === 1 ? '' : 's'), twistGroup: 'twisted group',
      bundleGroup: 'bundle',
      sharedCover: 'shared covering',
      fanoutLead: 'shared trunk',
      fanoutLeg: 'fan-out leg',
      fanoutLength: 'shared covering length',
      fanoutLengthMissing: (ref) => ref + ' · Enter the shared covering length in the bundle settings.',
      fanoutOverlap: (ref, shown) => ref + ' · The shared exit overlaps ' + shown + '. Record the common route for each bundle.',
      fanoutOverlapNote: 'Some overlapping bundle trunks could not be drawn. Verify routes and covering locations before assembly.',
      fanoutNote: 'The shared bundle trunk and breakout point depict the layout. Endpoint connections are unchanged.',
      noSharedRoute: (ref) => ref + ' · The bundle members have no recorded route segment in common.',
      sharedLengthMissing: (ref) => ref + ' · Complete the route measurements for the shared covering length.',
      missing: (n) => 'Segments with missing lengths: ' + n + '. Totals are omitted for incomplete routes.',
      mixed: (n) => 'Segments with differing wire lengths: ' + n + '. The longest wire is shown. Enter a segment length for an exact total.',
      omitted: (n) => 'Wires omitted because two valid connection endpoints are required: ' + n + '.',
      split: (n) => 'The project contains ' + n + ' separate harnesses, shown individually.',
      overlap: (refs) => 'Parts overlap in the manual layout: ' + refs + '.',
      obstructed: (refs) => 'A manual layout connection crosses a symbol: ' + refs + '.',
      corridorUnavailable: (refs) => 'The chosen drawing corridor could not be used: ' + refs + '.',
      units: (tol) => 'Dimensions are in mm.' + (tol ? ' Tolerance: ' + tol + ' mm.' : ''),
      scale: 'Not to scale. Written dimensions govern.',
      thickness: 'Bundle line weight represents the number of conductors, not the actual outside diameter.',
      lengths: 'Route totals follow the illustrated path and exclude connector body lengths and cutting allowances.',
      twistNote: 'The twist symbol identifies twisted conductors. Its spacing does not represent the actual twist pitch.',
      shieldNote: 'Terminate shields as specified by the project instructions. A backshell alone does not establish a ground connection.',
      guide: 'WIRE AND BUNDLE COVERING GUIDE',
      covers: ['SINGLE WIRE / UNCOVERED', 'UNCOVERED BUNDLE', 'HEAT SHRINK TUBE',
        'CONVOLUTED TUBING', 'BRAIDED SLEEVING', 'EMI SHIELDING BRAID', 'SPIRAL WRAP', 'HARNESS TAPE']
    }
  };

  /* ================= Demet kalınlığı ================= */

  /* Damar sayısından yarı kalınlık. Tek damar ince kablo, çok damar kalın demet. */
  function halfWidth(count) {
    if (count <= 1) return 0;                       // tek damar: düz kablo çizgisi
    return Math.min(15, 2.6 + Math.sqrt(count) * 2.3);
  }

  /* ================= Kaplama (çorap) desenleri ================= */
  /* Hepsi yatay bir demet parçası üzerine işlenir: (x1..x2, y, hw) */

  function hatchBraid(x1, x2, y, hw, repeatLimit = Infinity) {
    const step = Math.max(7, hw * 1.1, (x2 - x1) / repeatLimit);
    let s = '';
    for (let x = x1; x < x2; x += step) {
      const xe = Math.min(x + step, x2);
      s += '<line x1="' + n1(x) + '" y1="' + n1(y - hw) + '" x2="' + n1(xe) + '" y2="' + n1(y + hw) + '" class="as-cover-braid" />';
      s += '<line x1="' + n1(x) + '" y1="' + n1(y + hw) + '" x2="' + n1(xe) + '" y2="' + n1(y - hw) + '" class="as-cover-braid" />';
    }
    return s;
  }

  function hatchConvoluted(x1, x2, y, hw, repeatLimit = Infinity) {
    const step = Math.max(6, (x2 - x1) / repeatLimit);
    let s = '';
    for (let x = x1 + 4; x < x2 - 1; x += step) {
      s += '<line x1="' + n1(x) + '" y1="' + n1(y - hw) + '" x2="' + n1(x) + '" y2="' + n1(y + hw) + '" class="as-cover-rib" />';
    }
    return s;
  }

  function hatchSpiral(x1, x2, y, hw, repeatLimit = Infinity) {
    const step = Math.max(11, (x2 - x1) / repeatLimit);
    let s = '';
    for (let x = x1; x < x2 - 5; x += step) {
      s += '<path d="M ' + n1(x) + ' ' + n1(y + hw) + ' Q ' + n1(x + 5.5) + ' ' + n1(y - hw * 1.5) +
        ' ' + n1(x + 11) + ' ' + n1(y + hw) + '" class="as-cover-braid" />';
    }
    return s;
  }

  function hatchTape(x1, x2, y, hw, repeatLimit = Infinity) {
    const step = Math.max(13, (x2 - x1) / repeatLimit);
    let s = '';
    for (let x = x1; x < x2; x += step) {
      s += '<line x1="' + n1(x) + '" y1="' + n1(y + hw) + '" x2="' + n1(Math.min(x + 9, x2)) + '" y2="' + n1(y - hw) + '" class="as-cover-rib" />';
    }
    return s;
  }

  /* Isıyla daralan makaron: uçlarda daralma konileri */
  function hatchHeatShrink(x1, x2, y, hw) {
    const t = Math.min(9, (x2 - x1) * 0.14);
    return '<path d="M ' + n1(x1) + ' ' + n1(y - hw * 0.55) + ' L ' + n1(x1 + t) + ' ' + n1(y - hw) +
      ' M ' + n1(x1) + ' ' + n1(y + hw * 0.55) + ' L ' + n1(x1 + t) + ' ' + n1(y + hw) +
      ' M ' + n1(x2) + ' ' + n1(y - hw * 0.55) + ' L ' + n1(x2 - t) + ' ' + n1(y - hw) +
      ' M ' + n1(x2) + ' ' + n1(y + hw * 0.55) + ' L ' + n1(x2 - t) + ' ' + n1(y + hw) +
      '" class="as-cover-line" />';
  }

  /* ================= Büküm gösterimi =================
   *
   * Montaj çiziminde büküm, o demet parçasının İÇİNDEKİ iki (veya daha çok)
   * damarın birbirine sarıldığını anlatır. Demet zaten tek bir gövde olarak
   * çizildiği için damarların tamamı ayrı ayrı gösterilemez; standart çözüm,
   * parçanın üstünde kısa bir ÖRGÜ SEMBOLÜ (iki karşıt fazlı iplik) çizip
   * ayrıntıyı parça etiketine yazmaktır ("… · bükümlü çift (TP1)").
   */
  function twistMark(x1, x2, y, hw) {
    const w = Math.min(96, (x2 - x1) * 0.6);
    if (!(w >= 30)) return '';
    const cx = (x1 + x2) / 2;
    const x0 = cx - w / 2;
    const amp = Math.max(3, Math.min(hw * 0.66, 6.5));
    /* Sarım boyu genliğin ~7 katı: yuvarlak "zincir" değil, yatık örgü. */
    const turns = Math.max(2, Math.round(w / (amp * 7)));
    const steps = turns * 12;
    const strand = (phase) => {
      let d = '';
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        d += (i ? ' L ' : 'M ') + n1(x0 + w * t) + ' ' + n1(y + amp * Math.sin(2 * Math.PI * turns * t + phase));
      }
      return d;
    };
    return '<path d="' + strand(0) + '" class="as-twist" />' +
      '<path d="' + strand(Math.PI) + '" class="as-twist" />';
  }

  /* Parçadan geçen bükümlü gruplar + grubu olmayan (eski) bükümlü damarlar */
  function twistInfo(state, wires) {
    const seen = {}, groups = [];
    let loose = 0;
    (wires || []).forEach((w) => {
      if (!w) return;
      const gs = (typeof HSchema !== 'undefined' && HSchema.groupsOfWire)
        ? HSchema.groupsOfWire(state, w.id).filter((g) => HSchema.isTwistedGroupType(g.type)) : [];
      if (!gs.length) { if (w.twisted) loose++; return; }
      gs.forEach((g) => { if (!seen[g.id]) { seen[g.id] = true; groups.push(g); } });
    });
    return { groups: groups, loose: loose, any: groups.length > 0 || loose > 0 };
  }

  /* "bükümlü çift (TP1, TP2)" biçiminde etiket parçası */
  function twistLabel(tw, lang) {
    if (!tw || !tw.any) return '';
    const t = lang === 'en' ? TEXT.en : TEXT.tr;
    if (tw.groups.length) {
      const byType = {};
      tw.groups.forEach((g) => {
        const def = (typeof HSchema !== 'undefined' && HSchema.wireGroupType) ? HSchema.wireGroupType(g.type) : null;
        const label = def && (lang === 'en' && def.en ? def.en : def.tr);
        const name = label ? label.split(' (')[0].toLocaleLowerCase(lang === 'en' ? 'en' : 'tr') : t.twistGroup;
        (byType[name] = byType[name] || []).push(g.refDes || '—');
      });
      return Object.keys(byType).map((k) => k + ' (' + byType[k].join(', ') + ')').join(' · ');
    }
    return t.twisted(tw.loose);
  }

  const HATCH = {
    'braid': hatchBraid, 'emi-braid': hatchBraid, 'convoluted': hatchConvoluted,
    'spiral': hatchSpiral, 'tape': hatchTape, 'heatshrink': hatchHeatShrink
  };

  /* Demet gövdesi: koyu dış hat + açık iç dolgu (eğrilerde de çalışır).
   * `attrs`: parçanın hangi iki varlığı birleştirdiğini bildiren data-*
   * özellikleri. Sınıf adı d'den hemen sonra gelmelidir (çizim denetimi ve
   * testler yolu bu kalıpla ayrıştırır), bu yüzden ek özellikler SONA eklenir. */
  function bundleBody(pathD, hw, attrs) {
    const a = attrs || '';
    if (hw <= 0) {
      return '<path d="' + pathD + '" class="as-wire"' + a + ' />';
    }
    return '<path d="' + pathD + '" class="as-bundle-edge" stroke-width="' + n1(hw * 2) + '"' + a + ' />' +
      '<path d="' + pathD + '" class="as-bundle-fill" stroke-width="' + n1(hw * 2 - 2.6) + '" />';
  }

  /* Yatay parça: gövde + çorap deseni */
  function drawRun(x1, x2, y, hw, sleeve, attrs) {
    if (x2 - x1 < 3) return '';
    const d = 'M ' + n1(x1) + ' ' + n1(y) + ' L ' + n1(x2) + ' ' + n1(y);
    let s = bundleBody(d, hw, attrs);
    const fn = HATCH[sleeve];
    if (fn && hw > 0) s += fn(x1, x2, y, hw);
    else if (fn && hw === 0) s += fn(x1, x2, y, 3.2);
    if (sleeve === 'emi-braid') {
      s += '<line x1="' + n1(x1) + '" y1="' + n1(y - hw - 4) + '" x2="' + n1(x2) + '" y2="' + n1(y - hw - 4) + '" class="as-emi-line" />';
    }
    return s;
  }

  /* ================= Ölçü / balon / etiket ================= */

  function arrowHead(x, y, dir) {
    const d = dir > 0 ? 1 : -1;
    return '<path d="M ' + n1(x) + ' ' + n1(y) + ' L ' + n1(x - d * 8) + ' ' + n1(y - 2.9) +
      ' L ' + n1(x - d * 8) + ' ' + n1(y + 2.9) + ' Z" class="as-dim-arrow" />';
  }

  /* Ölçü çizgisi. Uzantı çizgileri geometriden KOPMA BOŞLUĞU bırakarak başlar. */
  function dimLine(x1, x2, y, text, fromY1, fromY2) {
    let s = '';
    const GAP = 8;
    if (fromY1 != null) s += '<line x1="' + n1(x1) + '" y1="' + n1(fromY1 + GAP) + '" x2="' + n1(x1) + '" y2="' + n1(y + 6) + '" class="as-ext" />';
    if (fromY2 != null) s += '<line x1="' + n1(x2) + '" y1="' + n1(fromY2 + GAP) + '" x2="' + n1(x2) + '" y2="' + n1(y + 6) + '" class="as-ext" />';
    s += '<line x1="' + n1(x1) + '" y1="' + n1(y) + '" x2="' + n1(x2) + '" y2="' + n1(y) + '" class="as-dim" />';
    s += arrowHead(x1, y, -1) + arrowHead(x2, y, 1);
    const mid = (x1 + x2) / 2;
    const w = String(text).length * 7 + 12;
    s += '<rect x="' + n1(mid - w / 2) + '" y="' + n1(y - 12) + '" width="' + n1(w) + '" height="15" class="as-dim-bg" />';
    s += '<text x="' + n1(mid) + '" y="' + n1(y - 1) + '" text-anchor="middle" class="as-dim-text">' + esc(text) + '</text>';
    return s;
  }

  /* Parça numarası balonu.
   *
   * BİLDİRİLEN HATA: "kırmızı balonlar doğru yerlerde değiller". İki nedeni
   * vardı: (1) kılavuz çizgi balonun MERKEZİNDEN başlıyordu ve daireyi
   * kesiyordu, (2) çizginin ucu varlığın kendisine değil, referans YAZI
   * BLOĞUNUN kenarına gidiyordu — yerleştirici bloğu kaydırdığında balon
   * hiçbir şeyi göstermez hale geliyordu.
   *
   * Şimdi: çizgi dairenin KENARINDAN başlar, gösterdiği öğenin GÖVDESİNDE
   * biter ve ucuna ISO 128 uyarınca dolu bir nokta konur. Böylece balon her
   * zaman ait olduğu parçayı işaret eder. */
  const BALLOON_R = 13.5;
  function balloon(x, y, n, target) {
    let s = '';
    if (target) {
      const dx = target.x - x, dy = target.y - y;
      const L = Math.sqrt(dx * dx + dy * dy) || 1;
      s += '<line x1="' + n1(x + dx / L * BALLOON_R) + '" y1="' + n1(y + dy / L * BALLOON_R) +
        '" x2="' + n1(target.x) + '" y2="' + n1(target.y) + '" class="as-leader" />';
      s += '<circle cx="' + n1(target.x) + '" cy="' + n1(target.y) + '" r="2.4" class="as-leader-dot" />';
    }
    s += '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + BALLOON_R + '" class="as-balloon" />';
    s += '<text x="' + n1(x) + '" y="' + n1(y + 4.8) + '" text-anchor="middle" class="as-balloon-text">' + n + '</text>';
    return s;
  }

  /* ================= Bağlantı grafiği ve fiziksel ağaç ================= */

  const keyOf = (end) => end.kind + ':' + end.refId;
  const kindOf = (key) => key.slice(0, key.indexOf(':'));
  function entityOf(state, key) {
    const i = key.indexOf(':');
    return HSchema.findEntity(state, key.slice(0, i), key.slice(i + 1));
  }

  function assemblyGroups(state) {
    const groups = Array.isArray(state.wireGroups) ? state.wireGroups : [];
    return groups.filter((group) => group &&
      (group.type === 'bundle' || Object.hasOwn(HATCH, group.sleeveType))).map((group) => ({
      ref: group.refDes || '—',
      count: new Set(group.wireIds || []).size,
      covering: HSchema.groupCovering(state, group),
      sleeve: Object.hasOwn(HATCH, group.sleeveType) ? group.sleeveType : '',
      terminations: Array.isArray(group.shieldTerminations) ? group.shieldTerminations : []
    }));
  }

  function buildGraph(state, groups = assemblyGroups(state)) {
    const adj = {}, edges = {}, nodes = {};
    const paths = new Map();
    state.wires.forEach((w) => {
      if (!w.endA || !w.endB) return;
      // The saved route is physical geometry, not an optional display hint.
      // Never divide a whole wire length among unspecified route segments.
      const path = HSchema.wireSegmentPath(state, w);
      if (path.length) paths.set(w.id, {
        keys: [keyOf(path[0].fromRef), ...path.map(step => keyOf(step.toRef))],
        edgeKeys: path.map(step => step.key)
      });
      const seen = new Set();
      for (const { fromRef, toRef, segment, duplicate } of path) {
        const ka = keyOf(fromRef), kb = keyOf(toRef);
        if (ka === kb || !entityOf(state, ka) || !entityOf(state, kb)) continue;
        const id = ka < kb ? ka + '|' + kb : kb + '|' + ka;
        if (seen.has(id)) continue;
        seen.add(id);
        if (!edges[id]) {
          const mm = Number(segment && segment.lengthMm);
          edges[id] = { id, a: ka < kb ? ka : kb, b: ka < kb ? kb : ka, wires: [],
            lengthMm: Number.isFinite(mm) && mm > 0 ? mm : 0,
            explicit: Boolean(segment || duplicate), unknown: false, lengths: [],
            sleeve: segment && segment.sleeveType || 'none' };
          (adj[ka] = adj[ka] || []).push(id);
          (adj[kb] = adj[kb] || []).push(id);
        }
        const e = edges[id];
        e.wires.push(w);
        if (!e.explicit) {
          const mm = path.length === 1 ? HSchema.effectiveWireLength(state, w) : null;
          if (Number.isFinite(mm) && mm > 0) {
            e.lengths.push(mm);
            e.lengthMm = Math.max(e.lengthMm, mm);
          } else e.unknown = true;
        } else if (!(e.lengthMm > 0)) e.unknown = true;
        if (!e.explicit && w.sleeveType && w.sleeveType !== 'none' && e.sleeve === 'none') e.sleeve = w.sleeveType;
        nodes[ka] = true; nodes[kb] = true;
      }
    });
    Object.values(edges).forEach((e) => {
      e.ambiguous = !e.explicit && new Set(e.lengths).size > 1;
      e.known = e.lengthMm > 0 && !e.unknown && !e.ambiguous;
    });
    groups.forEach((entry) => {
      entry.covering.keys.forEach((key) => {
        const edge = edges[key];
        if (!edge) return;
        (edge.groups ||= []).push(entry);
        // A wire's own sleeve cannot stand in for the grouped outer layer.
        if (entry.sleeve && !edge.explicit) edge.sleeve = 'none';
      });
    });
    const physical = { adj, edges, nodes: Object.keys(nodes), paths };
    for (const keys of Object.values(adj)) keys.sort();
    const drawing = applyBundleFanouts(physical, groups);
    if (drawing !== physical) for (const keys of Object.values(drawing.adj)) keys.sort();
    return drawing;
  }

  function planBundleFanouts(groups) {
    const candidates = groups.filter((entry) => entry.covering.fanout).sort((a, b) =>
      Number(Boolean(b.sleeve)) - Number(Boolean(a.sleeve)) || b.count - a.count ||
      a.covering.fanout.key.localeCompare(b.covering.fanout.key));
    const accepted = [];
    const conflicts = new Map();
    const claimed = new Map();
    for (const entry of candidates) {
      const fanout = entry.covering.fanout;
      const keys = [...new Set(fanout.legs.map((leg) => leg.edgeKey))];
      const overlaps = [...new Set(keys.map((key) => claimed.get(key)).filter(Boolean))];
      if (overlaps.length) {
        conflicts.set(fanout.key, overlaps.map((group) => group.ref));
      } else {
        accepted.push({ entry, keys });
        keys.forEach((key) => claimed.set(key, entry));
      }
    }
    return { accepted, conflicts };
  }

  /* A grouped trunk is a drawing junction. The physical graph still contains
     the recorded wire paths and is the source for route totals. */
  function applyBundleFanouts(physical, groups) {
    const { accepted, conflicts } = planBundleFanouts(groups);
    if (!accepted.length) return physical;
    const fanouts = Object.create(null);
    const edges = { ...physical.edges };
    for (const { entry, keys } of accepted) {
      const fanout = entry.covering.fanout;
      const memberIds = new Set(fanout.legs.map((leg) => leg.wireId));
      if (keys.length < 2 || keys.some((key) => !edges[key] ||
          edges[key].wires.some((wire) => !memberIds.has(wire.id)))) continue;

      const chosen = { ...fanout, ref: entry.ref, traceKeys: keys };
      fanouts[chosen.key] = chosen;
      const wires = new Map();
      for (const key of keys) {
        const edge = edges[key];
        const neighbor = edge.a === chosen.sourceKey ? edge.b : edge.a;
        edge.wires.forEach((wire) => wires.set(wire.id, wire));
        delete edges[key];
        const id = [chosen.key, neighbor].sort().join('|');
        edges[id] = { ...edge, id, a: chosen.key, b: neighbor,
          physicalKey: key, fanoutLeg: chosen };
      }
      const id = [chosen.sourceKey, chosen.key].sort().join('|');
      edges[id] = { id, a: chosen.sourceKey, b: chosen.key, wires: [...wires.values()],
        groups: [entry], sleeve: 'none', lengthMm: 0, known: true, drawLen: 150,
        fanoutTrunk: chosen };
    }
    if (!Object.keys(fanouts).length) return physical;

    const adj = {};
    for (const edge of Object.values(edges)) {
      (adj[edge.a] ||= []).push(edge.id);
      (adj[edge.b] ||= []).push(edge.id);
    }
    return { adj, edges, nodes: [...physical.nodes, ...Object.keys(fanouts)], physical, fanouts, fanoutConflicts: conflicts };
  }

  /* ================= ANA HAT (gövde) seçimi =================
   *
   * ESKİ KURAL (v2.4.0 — v2.11.2): kök = EN ÇOK BAĞLANTILI konektör; ağaç
   * oradan BFS ile kurulur. Sonucu ölçüldüğünde kullanıcının bildirdiği tabloya
   * birebir uyuyordu: TEK öğe (kök) solda, DİĞER HERKES sağda; ek/dallanma
   * noktaları sayfanın %38–56 bandında birikiyor, sağda geniş bir boşluk
   * kalıyordu. Nedeni basit: çizimdeki x konumu KÖKE UZAKLIKTIR (derinlik), ve
   * bir yıldızın merkezinden ölçülen derinlik her zaman küçüktür. Örnek projede
   * kökten en uzak düğüm 2 adımdı; demetin gerçek en uzun koşusu ise 4 adım.
   *
   * YENİ KURAL: ana hat demetin EN UZUN KOŞUSUDUR. Kök, bu koşunun bir ucudur;
   * öteki uç ağacın en derin yaprağıdır ve yerleşim ana hattı oraya kadar
   * izler. Böylece gövde sayfaya yayılır, ek/dallanma noktaları da doğal
   * yerlerinde — hattın ORTASINDA — kalır; sağa itilmezler.
   *
   * Uzunluk ölçütü ADIM (parça) sayısıdır, mm değil: çizimde bir parçanın
   * kapladığı yatay yer bandın parça payıdır, gerçek mm değil. İki uç arasında
   * beraberlik varsa sırasıyla (a) iki ucu da HAT SONU olan (konektör /
   * terminal) çift, (b) toplam mm'si büyük olan, (c) etiket sırası tercih edilir
   * — yerleşim deterministik kalmalıdır.
   */
  const KIND_RANK = { connector: 3, terminal: 2, node: 1, component: 0 };

  /* Bir düğümden graf üzerinde genişlik-öncelikli mesafeler (adım ve mm). */
  function bfsFrom(g, start) {
    const hop = {}, mm = {}, prev = {};
    hop[start] = 0; mm[start] = 0;
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i];
      (g.adj[cur] || []).forEach((eid) => {
        const e = g.edges[eid];
        const other = e.a === cur ? e.b : e.a;
        const steps = hop[cur] + 1;
        const distance = mm[cur] + (Number(e.lengthMm) || 0);
        if (hop[other] === undefined) {
          hop[other] = steps;
          mm[other] = distance;
          prev[other] = cur;
          queue.push(other);
        } else if (hop[other] === steps && (distance > mm[other] ||
            (distance === mm[other] && cur < prev[other]))) {
          mm[other] = distance;
          prev[other] = cur;
        }
      });
    }
    return { hop, mm, prev };
  }

  /* { root, far, path } — ana hattın iki ucu ve aradaki düğüm dizisi. */
  function trunkFrom(g, root, candidates) {
    const { hop, mm, prev } = bfsFrom(g, root);
    let far = root;
    for (const key of candidates) {
      if (hop[key] === undefined || kindOf(key) === 'fanout') continue;
      if (hop[key] > hop[far] || (hop[key] === hop[far] &&
          ((isEndpointKind(key) && !isEndpointKind(far)) ||
            (isEndpointKind(key) === isEndpointKind(far) && mm[key] > mm[far])))) far = key;
    }
    const path = [far];
    while (path[path.length - 1] !== root) path.push(prev[path[path.length - 1]]);
    return { root, far, path: path.reverse() };
  }

  function possibleTrunkEnds(g, list) {
    const allowed = new Set(list);
    const visited = new Set();
    const ends = new Set();
    for (const seed of list) {
      if (visited.has(seed)) continue;
      const connected = [seed];
      visited.add(seed);
      let degreeSum = 0;
      let outside = false;
      for (let i = 0; i < connected.length; i++) {
        const key = connected[i];
        const edges = g.adj[key] || [];
        degreeSum += edges.length;
        for (const edgeId of edges) {
          const edge = g.edges[edgeId];
          const neighbor = edge.a === key ? edge.b : edge.a;
          if (!allowed.has(neighbor)) { outside = true; continue; }
          if (visited.has(neighbor)) continue;
          visited.add(neighbor);
          connected.push(neighbor);
        }
      }
      // Both endpoints of a diameter lie at leaves of a complete tree.
      const tree = !outside && connected.length > 1 && degreeSum === 2 * (connected.length - 1);
      for (const key of connected) if (!tree || g.adj[key].length === 1) ends.add(key);
    }
    return list.filter(key => ends.has(key));
  }

  function pickTrunk(state, g, candidates, startKey = state.assemblyLayout?.startKey) {
    const collator = new Intl.Collator('en', { numeric: true });
    const tags = new Map((candidates || []).map(key => [key, entityOf(state, key)?.refDes || key]));
    const list = (candidates || []).slice().sort((a, b) =>
      collator.compare(tags.get(a), tags.get(b)) || (a < b ? -1 : a === b ? 0 : 1));
    if (!list.length) return null;
    if (list.includes(startKey) && kindOf(startKey) === 'connector') {
      return trunkFrom(g, startKey, list);
    }
    const idx = {};
    list.forEach((k, i) => { idx[k] = i; });
    const rank = (k) => (KIND_RANK[kindOf(k)] != null ? KIND_RANK[kindOf(k)] : 0);
    const deg = (k) => (g.adj[k] || []).length;

    let best = null;
    const endpoints = possibleTrunkEnds(g, list);
    endpoints.forEach((u) => {
      const d = bfsFrom(g, u);
      endpoints.forEach((v) => {
        if (v === u || d.hop[v] === undefined) return;
        /* Sol uç: hat sonu olanlar önce, sonra çok bağlantılı olan, sonra sıra.
         * (Gövdenin solunda ana konektörün durması teknik resim alışkanlığıdır.) */
        const ends = [u, v].sort((a, b) =>
          (rank(b) - rank(a)) || (deg(b) - deg(a)) || (idx[a] - idx[b]));
        const cand = {
          hops: d.hop[v],
          bothEnds: (rank(u) >= 2 && rank(v) >= 2) ? 1 : 0,
          mm: d.mm[v],
          root: ends[0], far: ends[1],
          sequence: idx[ends[0]] * list.length + idx[ends[1]]
        };
        const better = !best || cand.hops > best.hops ||
          (cand.hops === best.hops && (cand.bothEnds > best.bothEnds ||
            (cand.bothEnds === best.bothEnds && (cand.mm > best.mm ||
              (cand.mm === best.mm && cand.sequence < best.sequence)))));
        if (better) best = cand;
      });
    });
    if (!best) return { root: list[0], far: list[0], path: [list[0]] };

    const component = bfsFrom(g, best.root);
    const connectors = list.filter((key) => kindOf(key) === 'connector' && component.hop[key] !== undefined);
    const fanoutSource = Object.values(g.fanouts || {})
      .filter((fanout) => connectors.includes(fanout.sourceKey))
      .sort((a, b) => b.legs.length - a.legs.length)[0]?.sourceKey;
    const leaves = list.filter((key) => key !== connectors[0] &&
      component.hop[key] !== undefined && deg(key) === 1);
    const looseEnds = leaves.length && leaves.every((key) =>
      kindOf(key) === 'terminal' && entityOf(state, key)?.type === 'loose');
    /* Serbest uçlar tek konektörlü demetin çıkışıdır. Diğer montajlarda
       ölçülü ana hat ve kayıtlı başlangıç tercihi geçerlidir. */
    if (fanoutSource || (connectors.length === 1 && looseEnds)) {
      return trunkFrom(g, fanoutSource || connectors[0], list);
    }
    const back = component.prev;
    const path = [];
    let cur = best.far;
    while (cur !== undefined) {
      path.push(cur);
      if (cur === best.root) break;
      cur = back[cur];
    }
    path.reverse();
    return { root: best.root, far: best.far, path };
  }

  function pickRoot(state, g, candidates) {
    const tr = pickTrunk(state, g, candidates);
    return tr ? tr.root : null;
  }

  /* YERLEŞİM ağacı (kapsayan ağaç). Ağaca girmeyen kenarlar `extra` dizisine
   * düşer; onlar da GERÇEK demet parçalarıdır ve geri dönüş şeridinde çizilir
   * (bkz. drawTree → geri dönüş parçaları). */
  function buildTree(g, rootKey, visited) {
    const children = {}, parent = {}, parentEdge = {}, depth = {}, order = [];
    const extra = new Set();
    const queue = [rootKey];
    visited[rootKey] = true;
    children[rootKey] = [];
    depth[rootKey] = 0;

    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i];
      order.push(cur);
      (g.adj[cur] || []).forEach((eid) => {
        const e = g.edges[eid];
        const other = e.a === cur ? e.b : e.a;
        if (visited[other]) {
          if (parentEdge[cur] !== eid && parentEdge[other] !== eid) extra.add(eid);
          return;
        }
        visited[other] = true;
        children[other] = [];
        parent[other] = cur;
        parentEdge[other] = eid;
        depth[other] = depth[cur] + 1;
        children[cur].push({ key: other, edge: e });
        queue.push(other);
      });
    }
    return { rootKey, children, parent, parentEdge, depth, order, extra: [...extra] };
  }

  /* İki düğüm arasındaki ağaç yolundaki düğüm anahtarları (uçlar dahil).
   * NOT: kablo yönlendirmede ARTIK KULLANILMIYOR (her kablonun kendi parçası
   * var); yerleşim/tanı amaçlı bir yardımcı olarak durur. */
  function treePath(tree, a, b) {
    const pa = [], pb = [];
    let x = a, y = b;
    while (tree.depth[x] > tree.depth[y]) { pa.push(x); x = tree.parent[x]; }
    while (tree.depth[y] > tree.depth[x]) { pb.push(y); y = tree.parent[y]; }
    while (x !== y) {
      pa.push(x); x = tree.parent[x];
      pb.push(y); y = tree.parent[y];
      if (x === undefined || y === undefined) break;
    }
    pa.push(x);
    return pa.concat(pb.reverse());
  }

  /* Her çizim parçasının damar sayısı, kılıfı ve boyu.
   *
   * MODEL: bir parçanın damar sayısı = O KENARDAKİ kablo sayısıdır. `buildGraph`
   * kayıtlı güzergâhtaki ardışık noktaları birleştirir; bir tel birden çok
   * gerçek parçadan geçebilir. Yerleşim ağacı fiziksel güzergâhı değiştirmez. (Eski kod kabloları ağaç yolu boyunca geçiriyor, çevrim kapatan
   * kenarları ise hiç çizmiyordu — bkz. dosya başındaki MODEL notu.)
   *
   * SAP (stub) istisnası: ara konektör çizimde arkasındaki dallanma noktasına
   * kısa bir sapla asılır. O sap, konektörde SONLANAN bütün kabloları taşır;
   * bu yüzden yükü, konektöre gelen tüm kenarların toplamıdır.
   *
   * Anahtar kümeleri çakışmaz (kenar kimliği '|' içerir, düğüm anahtarı içermez):
   *   ağaç parçası        -> çocuk düğüm anahtarı
   *   geri dönüş parçası  -> kenar kimliği (tree.extra üyesi)
   */
  function loadSegments(state, g, tree) {
    const load = {};
    const entryOf = (edge) => ({
      count: edge.wires.length, sleeve: edge.sleeve,
      lengthMm: edge.lengthMm, wires: edge.wires.slice(), groups: edge.groups || [], edge
    });

    /* Konektörde sonlanan tüm kablolar sapı doldurur. */
    const stubEntry = (key) => {
      let wires = [], sleeve = 'none';
      (g.adj[key] || []).forEach((eid) => {
        const e = g.edges[eid];
        wires = wires.concat(e.wires);
        if (e.sleeve && e.sleeve !== 'none' && sleeve === 'none') sleeve = e.sleeve;
      });
      return { count: wires.length, sleeve, lengthMm: 0, wires, edge: null };
    };

    tree.order.forEach((k) => {
      (tree.children[k] || []).forEach((c) => {
        load[c.key] = c.edge.stub ? stubEntry(c.key) : entryOf(c.edge);
      });
    });

    (tree.extra || []).forEach((eid) => {
      const e = g.edges[eid];
      if (e) load[eid] = entryOf(e);
    });
    return load;
  }

  function leafCount(tree, key, memo) {
    memo = memo || {};
    if (memo[key] != null) return memo[key];
    const kids = tree.children[key] || [];
    const v = kids.length ? kids.reduce((a, c) => a + leafCount(tree, c.key, memo), 0) : 1;
    memo[key] = v;
    return v;
  }

  /* Bir düğümün altındaki EN UZUN KOŞU (parça sayısı). Saplar sayılmaz: sap
   * gerçek bir demet parçası değildir, gövdeyi uzatmaz. Ana hat seçimi bu
   * ölçüyü kullanır — "en çok yapraklı dal" değil, "en uzun koşu" gövdedir. */
  function chainHeight(tree, key, memo) {
    memo = memo || {};
    if (memo[key] != null) return memo[key];
    memo[key] = 0;                       /* çevrimsel çağrıya karşı emniyet */
    let v = 0;
    (tree.children[key] || []).forEach((c) => {
      const step = c.edge.drawLen != null ? 0 : 1;
      v = Math.max(v, chainHeight(tree, c.key, memo) + step);
    });
    memo[key] = v;
    return v;
  }

  /* ================= Eşleşme yüzü korumalı çizim ağacı =================
   * Konektör ve terminaller hattın SONUDUR. Bağlantı ağacında ara düğüm olan
   * bir konektör, çizim ağacında yerini sanal bir DALLANMA noktasına bırakır;
   * kendisi o noktaya kısa bir sapla yaprak olarak asılır. Böylece demet
   * konektörün ARKASINDA dallanır, eşleşme yüzü serbest kalır.
   *
   *   önce:  … ─── J2 ─── J3          (demet J2'nin pin yüzünden çıkıyordu)
   *   sonra: … ───┬─────── J3
   *               └── J2              (sap; J2'nin arkası demete bakar)
   */

  const VIRT = '$bo:';
  const isVirtual = (key) => String(key).indexOf(VIRT) === 0;

  /* Konektörün arkasındaki aksesuar boyu — sap en az bu kadar uzun olmalı ki
   * buşon/backshell demetin üstüne binmesin. */
  function rearLenOf(state, key) {
    if (kindOf(key) !== 'connector') return 0;
    const e = entityOf(state, key);
    const acc = e && e.accessories;
    if (!acc) return 0;
    const b = HSymbols.BOOT_SYMBOLS[acc.boot && acc.boot.type];
    const s = HSymbols.BACKSHELL_SYMBOLS[acc.backshell && acc.backshell.type];
    return ((b ? b.len : 0) + (s ? s.len : 0)) * SYM;
  }

  /* Eşleşme yüzü olan (hat sonu) varlık mı? */
  function isEndpointKind(key) {
    const k = kindOf(key);
    return k === 'connector' || k === 'terminal';
  }

  /* Ara konektörler, arka kablo girişini koruyan ayrı bir yatay dala alınır.
   * Semboller ana hat üzerinde olsalar da dik çevrilmez. */
  function stubTree(state, g, tree) {
    const children = {}, parent = {}, parentEdge = {}, depth = {}, order = [];
    const virtual = { ...g.fanouts };
    const stubOf = {};           /* konektör anahtarı -> arkasındaki dallanma noktası */
    const vertical = {};         /* dik sapla asılan konektörler */
    let vi = 0;

    const add = (p, k, edge) => {
      (children[p] = children[p] || []).push({ key: k, edge });
      children[k] = children[k] || [];
    };
    children[tree.rootKey] = [];

    /* Çevrim kapatan kenarlar da o konektörden çıkan gerçek dallardır; sap
     * kararına girmezlerse geri dönüş hattı doğrudan eşleşme yüzünün olduğu
     * gövdeye bağlanmış gibi görünürdü. */
    const extraDeg = {};
    (tree.extra || []).forEach((eid) => {
      const e = g.edges[eid];
      if (!e) return;
      extraDeg[e.a] = (extraDeg[e.a] || 0) + 1;
      extraDeg[e.b] = (extraDeg[e.b] || 0) + 1;
    });

    /* Kök zaten doğru yönde çizilir (eşleşme yüzü dışa, kablolar arkadan). */
    const needsStub = (k) =>
      k !== tree.rootKey && isEndpointKind(k) &&
      ((tree.children[k] || []).length + (extraDeg[k] || 0)) > 0;

    (function walk(orig, drawParent) {
      (tree.children[orig] || []).forEach((c) => {
        if (!needsStub(c.key)) {
          add(drawParent, c.key, c.edge);
          walk(c.key, c.key);
          return;
        }
        const vk = VIRT + (vi++);
        virtual[vk] = true;
        stubOf[c.key] = vk;
        /* Prefer horizontal connector faces, including trunk branches.
         * The separate branch lane still connects only to the cable rear. */
        add(drawParent, vk, c.edge);      /* demet dallanma noktasına kadar gider */
        walk(c.key, vk);                  /* konektörün diğer dalları da oradan ayrılır */
        add(vk, c.key, {                  /* konektörün kendisi en sona: sapta yaprak */
          id: 'stub' + VIRT + c.key, a: vk, b: c.key, wires: [],
          lengthMm: 0, sleeve: 'none', stub: true, vertical: false,
          drawLen: STUB + rearLenOf(state, c.key)
        });
      });
    })(tree.rootKey, tree.rootKey);

    depth[tree.rootKey] = 0;
    const queue = [tree.rootKey];
    while (queue.length) {
      const cur = queue.shift();
      order.push(cur);
      (children[cur] || []).forEach((c) => {
        parent[c.key] = cur;
        parentEdge[c.key] = c.edge.id;
        depth[c.key] = depth[cur] + 1;
        queue.push(c.key);
      });
    }
    return {
      rootKey: tree.rootKey, children, parent, parentEdge, depth, order,
      extra: tree.extra, virtual, stubOf, vertical
    };
  }

  /* ================= Yerleşim ================= */

  /* `onTrunk`: ana hat üzerindeki (çizim ağacı) anahtarlar. Verilirse gövde
   * onların dizisidir; verilmezse en uzun koşu gövde sayılır. */
  function layoutTree(tree, baseY, onTrunk, vGeom, balanced = false, compareKeys) {
    const memo = {}, hmemo = {};
    const trunk = onTrunk || {};
    const vg = vGeom || { offset: {}, band: V_LANE };
    const isVert = (k) => !!(tree.vertical && tree.vertical[k]);
    const vOff = (k) => (vg.offset[k] != null ? vg.offset[k] : V_LANE / 2);
    /* Dal sıralaması: (1) ana hat, (2) DİK saplar — gövdeye en yakın yuvayı
     * alsınlar ki dik sap başka bir dalın şeridini kesmesin, (3) en uzun koşu,
     * (4) en çok yaprak. Sıralama kararlıdır: aynı proje → aynı çizim. */
    Object.keys(tree.children).forEach((k) => {
      if (balanced && compareKeys) {
        tree.children[k].sort((a, b) => compareKeys(a.key, b.key));
        return;
      }
      tree.children[k].sort((c1, c2) =>
        ((trunk[c2.key] ? 1 : 0) - (trunk[c1.key] ? 1 : 0)) ||
        ((isVert(c2.key) ? 1 : 0) - (isVert(c1.key) ? 1 : 0)) ||
        (chainHeight(tree, c2.key, hmemo) - chainHeight(tree, c1.key, hmemo)) ||
        (leafCount(tree, c2.key, memo) - leafCount(tree, c1.key, memo)));
    });

    const y = {};
    let up = 0, down = 0, flip = true;

    /* Dik sap yaprağı, gövdesi ve arka aksesuarı dik durduğu için normal bir
     * yaprakdan daha yüksek bir şerit ister. */
    const laneOf = (k) => (isVert(k) ? V_LANE : LANE);
    /* Alt ağacın toplam şerit yüksekliği (yaprak sayısı değil — yaprakların
     * şerit yükseklikleri toplamı). */
    function spanH(key, smemo) {
      if (smemo[key] != null) return smemo[key];
      const kids = tree.children[key] || [];
      smemo[key] = kids.length
        ? kids.reduce((a, c) => a + spanH(c.key, smemo), 0)
        : laneOf(key);
      return smemo[key];
    }
    const smemo = {};

    function tidy(key, cursor) {
      const kids = tree.children[key] || [];
      if (!kids.length) {
        y[key] = cursor.v + laneOf(key) / 2;
        cursor.v += laneOf(key);
        return y[key];
      }
      const ys = kids.map((c) => tidy(c.key, cursor));
      y[key] = (ys[0] + ys[ys.length - 1]) / 2;
      return y[key];
    }

    // Equal-width sibling lanes mirror about their parent's cable axis.
    if (balanced) {
      const center = tidy(tree.rootKey, { v: 0 });
      for (const key of tree.order) {
        y[key] += baseY - center;
        up = Math.max(up, baseY - y[key]);
        down = Math.max(down, y[key] - baseY);
      }
      return { y, up, down };
    }

    const mainPath = [];
    let cur = tree.rootKey;
    while (cur) {
      mainPath.push(cur);
      y[cur] = baseY;
      const kids = tree.children[cur] || [];
      cur = kids.length ? kids[0].key : null;
    }

    /* Her dal, kendisine ayrılan h yüksekliğindeki ŞERİT YUVASINA ortalanır.
     *
     * DÜZELTİLEN HATA: eski kod dalın KÖKÜNÜ yuvanın üst kenarına göre
     * hesaplıyordu (`target = baseY + down - h + (h - span) / 2`). Tek yapraklı
     * dallarda bu doğru sonuç veriyordu, ama ÇOK yapraklı bir dalda kök,
     * bandın ortasında olduğu için tüm band (h - LANE) / 2 kadar yukarı
     * kayıyordu; ilk alt dalın en üst yaprağı tam ana hattın (baseY) üzerine
     * düşüyor ve demet, o hattaki konektörün EŞLEŞME YÜZÜNDEN geçiyormuş gibi
     * çiziliyordu. Artık bandın gerçek alt/üst sınırı ölçülüp yuvaya ortalanır.
     * (Zincirli dallarda kök bandın tam ortasında olmayabilir; bu yüzden
     * yaprak sayısı değil, ölçülen band kullanılır.) */
    /* DİK SAPLAR gövdenin hemen üstünde / altında TEK bir bantta durur. Şerit
     * bütçesinden pay ALMAZLAR: yatayda farklı x'lerde oldukları için
     * birbirlerini kesmezler ve her birine ayrı şerit vermek, uzun bir zinciri
     * (her ara konektör bir sap) giderek açılan bir zikzağa çevirirdi —
     * 7 halkalı zincirde konektörler ±343 px'e savruluyordu. Yatay dalların
     * şeritleri bu bandın DIŞINDAN başlar, böylece çakışma da olamaz. */
    const vStubs = [];
    mainPath.forEach((m) => {
      (tree.children[m] || []).slice(1).forEach((b) => { if (isVert(b.key)) vStubs.push(b); });
    });
    if (vStubs.length) {
      up = down = (vg.band > 0 ? vg.band : V_LANE);
    }
    let vFlip = true;
    vStubs.forEach((b) => {
      y[b.key] = baseY + (vFlip ? -1 : 1) * vOff(b.key);
      vFlip = !vFlip;
    });

    mainPath.forEach((m) => {
      (tree.children[m] || []).slice(1).forEach((branch) => {
        if (isVert(branch.key)) return;              /* dik sap yukarıda yerleşti */
        const h = spanH(branch.key, smemo);
        const cursor = { v: 0 };
        tidy(branch.key, cursor);

        const subKeys = [];
        const stack = [branch.key];
        while (stack.length) {
          const k = stack.pop();
          subKeys.push(k);
          (tree.children[k] || []).forEach((c) => stack.push(c.key));
        }
        let lo = Infinity, hi = -Infinity;
        subKeys.forEach((k) => { lo = Math.min(lo, y[k]); hi = Math.max(hi, y[k]); });
        const span = Math.max(hi - lo, 0);

        let slotTop;
        if (flip) { up += h; slotTop = baseY - up; }
        else { down += h; slotTop = baseY + down - h; }
        flip = !flip;

        const delta = (slotTop + (h - span) / 2) - lo;
        subKeys.forEach((k) => { y[k] += delta; });
      });
    });

    return { y, mainPath, up, down };
  }

  /* ================= Boy ölçeği (gerçek mm → çizim px) =================
   *
   * SORUN (kullanıcı bildirimi): 450 mm'lik bir kablaj, çizimde 290 mm'likten
   * daha KISA görünüyordu. İki nedeni vardı:
   *   1) Her parça tek tek [MIN_SEG, MAX_SEG] arasına KIRPILIYORDU. Kırpma,
   *      farklı gerçek boyları aynı çizim boyuna indiriyordu (üstteki örnekte
   *      ikisi de 330 px).
   *   2) Bir parçanın GÖRÜNEN boyu, çizim mesafesinden uçlardaki sembol
   *      paylarının (buşon + backshell + gövde) düşülmesiyle kalan kısımdır.
   *      İki parça aynı mesafeye kırpılınca, ucunda kalın backshell olan
   *      (uzun) parça, ucu çıplak olan (kısa) parçadan kısa görünüyordu.
   *
   * ÇÖZÜM: kırpma yerine SIKIŞTIRICI ama KESİN ARTAN bir eşleme + sembol
   * paylarının çizim mesafesine geri EKLENMESİ (bkz. layoutX).
   *
   * Eşleme:
   *   1) Gerçek boylar tekilleştirilip küçükten büyüğe sıralanır,
   *   2) üssü 1'den küçük bir kuvvet eğrisiyle [lo, hi] bandına yayılır —
   *      böylece kısa parçalar payından fazla yer alıp okunabilir kalır,
   *      uzun parçalar ise bandı (dolayısıyla sayfayı) taşırmaz,
   *   3) birbirine çok yakın iki farklı boy arasına en az `minStep` piksel
   *      fark konur; taşma olursa bant yeniden sıkıştırılır (sıra korunur).
   *
   * GARANTİ: La > Lb ise çizim(A) > çizim(B) (kesin eşitsizlik).
   * Bu fonksiyon DOM'suzdur ve test edilebilmesi için dışa açılmıştır.
   */
  function segmentDrawLengths(lengths, opts) {
    const o = opts || {};
    const lo = o.lo != null && isFinite(o.lo) ? Number(o.lo) : MIN_SEG;
    let hi = o.hi != null && isFinite(o.hi) ? Number(o.hi) : MAX_SEG;
    if (hi < lo + 1) hi = lo + 1;                       /* bant hep pozitif genişlikte */
    const power = o.power > 0 ? Number(o.power) : 0.55;
    /* Boy girilmemiş (null / 0 / geçersiz) parça 0 sayılır: en kısa gruba düşer. */
    const list = (lengths || []).map((v) => {
      const n = Number(v);
      return isFinite(n) && n > 0 ? n : 0;
    });
    if (!list.length) return [];

    const uniq = list.slice().sort((a, b) => a - b).filter((v, i, arr) => i === 0 || v !== arr[i - 1]);
    const k = uniq.length;
    /* Tek parça ya da tüm boylar eşit: sıralanacak bir şey yok, bandın ortası. */
    if (k === 1) return list.map(() => (lo + hi) / 2);

    const f = (v) => Math.pow(v, power);
    const f0 = f(uniq[0]), f1 = f(uniq[k - 1]);
    const span = f1 - f0 || 1;
    /* Ardışık iki farklı boy arasındaki en az fark; çok sayıda farklı boy
     * varsa banda sığsın diye küçültülür (yine de kesin artan kalır). */
    const step = Math.min(o.minStep > 0 ? Number(o.minStep) : 8, (hi - lo) / (k - 1));

    const val = {};
    let prev = -Infinity;
    uniq.forEach((v, i) => {
      let d = lo + (hi - lo) * ((f(v) - f0) / span);
      if (i > 0 && d < prev + step) d = prev + step;
      prev = d;
      val[v] = d;
    });
    /* En az fark kuralı bandı aştıysa hepsini geri sıkıştır — sıra bozulmaz. */
    const last = val[uniq[k - 1]];
    if (last > hi) {
      const kf = (hi - lo) / (last - lo);
      uniq.forEach((v) => { val[v] = lo + (val[v] - lo) * kf; });
    }
    return list.map((v) => val[v]);
  }

  /* Gerçek mm → çizim px arama tablosu. Aynı sayfadaki TÜM demetler bunu
   * paylaşır; böylece ayrı demetlerdeki eşit boylar eşit çizilir. */
  function lengthScaleOf(lengths, band) {
    const b = (band && band.hi != null) ? band : bandOf(1);
    const uniq = [];
    const seen = {};
    (lengths || []).forEach((v) => {
      const n = Number(v);
      const q = isFinite(n) && n > 0 ? n : 0;
      if (!seen[q]) { seen[q] = true; uniq.push(q); }
    });
    const px = segmentDrawLengths(uniq, { lo: b.lo, hi: b.hi });
    const map = {};
    uniq.forEach((v, i) => { map[v] = px[i]; });
    return function (mm) {
      const n = Number(mm);
      const q = isFinite(n) && n > 0 ? n : 0;
      return map[q] != null ? map[q] : (b.lo + b.hi) / 2;
    };
  }

  /* offsets: key -> { entry, exit } — sembolün çapa noktasına göre soldaki
   * (giriş) ve sağdaki (çıkış/arka) payı. Verilirse çizim mesafesine eklenir,
   * böylece GÖRÜNEN demet boyu sembol boyutlarından etkilenmez.
   * lenScale: ortak mm→px eşlemesi; verilmezse yalnız bu ağaca göre kurulur. */
  function layoutX(tree, rootX, offsets, lenScale) {
    const off = offsets || {};
    const pay = (k) => off[k] || { entry: 0, exit: 0 };

    /* Kökten en uzak yaprağa kaç GERÇEK parça var? Bandın üst sınırı buna
     * göre daraltılır: uzun zincirler TARGET_RUN'ı gereksiz yere aşmasın. */
    let maxSegs = 1;
    const segsTo = {};
    segsTo[tree.rootKey] = 0;
    tree.order.forEach((k) => {
      (tree.children[k] || []).forEach((c) => {
        segsTo[c.key] = (segsTo[k] || 0) + (c.edge.drawLen != null ? 0 : 1);
        maxSegs = Math.max(maxSegs, segsTo[c.key]);
      });
    });
    const band = bandOf(maxSegs);

    /* Saplar (stub) sabit boyludur: gerçek demet parçası olmadıkları için
     * ölçeğe hiç girmezler ve monotonluk garantisinin DIŞINDADIR. */
    const segs = [];
    tree.order.forEach((k) => {
      (tree.children[k] || []).forEach((c) => { if (c.edge.drawLen == null) segs.push(c); });
    });
    const scale = lenScale || lengthScaleOf(segs.map((c) => c.edge.lengthMm), band);
    const drawnOf = {};
    segs.forEach((c) => { drawnOf[c.key] = scale(c.edge.lengthMm); });

    const cum = {}, cumKnown = {};
    cum[tree.rootKey] = 0;
    cumKnown[tree.rootKey] = true;
    const x = {}, segLen = {};
    x[tree.rootKey] = rootX;
    tree.order.forEach((k) => {
      (tree.children[k] || []).forEach((c) => {
        /* Ölçü YAZILARI daima gerçek mm'dir; sıkıştırma yalnızca çizimdedir. */
        cum[c.key] = (cum[k] || 0) + (c.edge.lengthMm || 0);
        cumKnown[c.key] = cumKnown[k] && (c.edge.stub || c.edge.known !== false);
        const drawn = c.edge.fanoutTrunk
          ? c.edge.drawLen + pay(k).exit + pay(c.key).entry
          : c.edge.drawLen != null
            ? c.edge.drawLen
            : drawnOf[c.key] + pay(k).exit + pay(c.key).entry;
        segLen[c.key] = drawn;
        x[c.key] = x[k] + drawn;
      });
    });
    return { x, segLen, cum, cumKnown };
  }

  /* ================= Varlık çizimi ================= */

  /* Konektör / terminal sembolünü izlenebilir bir gruba sarar:
   *   data-rear / data-rear-y  kablonun bağlandığı ARKA UÇ (tek geçerli nokta)
   *   data-face / data-face-y  eşleşme yüzü — buradan asla demet çıkmaz
   *   data-axis  'h' yatay, 'v' DİK duran (yukarı / aşağı bakan) sembol
   *   data-y     sembolün görünür ortası
   *   data-box   sembolün sınır kutusu "x1 y1 x2 y2"
   * Çizim denetimi (ve testler) bu değerleri okuyarak kuralı doğrulayabilir.
   * Yatay sembolde data-rear-y = data-face-y = data-y'dir; eski okuyucular
   * yalnız data-rear / data-face / data-y ile çalışmaya devam eder. */
  function symGroup(refDes, kind, geo, svg, editAttrs) {
    return '<g class="as-sym" data-ref="' + esc(refDes) + '" data-kind="' + esc(kind) +
      '" data-rear="' + n1(geo.rearX) + '" data-face="' + n1(geo.faceX) +
      '" data-y="' + n1(geo.cy) + '" data-axis="' + (geo.axis || 'h') +
      '" data-rear-y="' + n1(geo.rearY) + '" data-face-y="' + n1(geo.faceY) +
      '" data-box="' + n1(geo.box.x1) + ' ' + n1(geo.box.y1) + ' ' +
      n1(geo.box.x2) + ' ' + n1(geo.box.y2) + '"' + editAttrs + '>' + svg + '</g>';
  }

  /* Düğüm (dallanma / ek / topraklama) ve hat üstü eleman: eşleşme yüzü yoktur,
   * gerçekten çok uçlu geçiş elemanıdır. Yine de konumunu bildirir; çapraz
   * denetim "blok şemadaki her varlık çizimde var mı", "derecesi kadar dal
   * çıkıyor mu" sorularını bu bildirimle yanıtlar. */
  function partGroup(refDes, kind, inX, outX, y, box, svg, editAttrs) {
    return '<g class="as-part" data-ref="' + esc(refDes) + '" data-kind="' + esc(kind) +
      '" data-in="' + n1(inX) + '" data-out="' + n1(outX) + '" data-y="' + n1(y) +
      '" data-box="' + n1(box.x1) + ' ' + n1(box.y1) + ' ' + n1(box.x2) + ' ' + n1(box.y2) +
      '"' + editAttrs + '>' + svg + '</g>';
  }

  /* Bir varlığın çizimdeki YÖNELİMİ.
   *
   *   'left'   eşleşme yüzü solda  — gövdenin SOL ucu
   *   'right'  eşleşme yüzü sağda  — gövdenin sağ ucu ve yatay dal uçları
   *   'up'     eşleşme yüzü yukarı — gövdeden YUKARI çıkan dik sap
   *   'down'   eşleşme yüzü aşağı  — gövdeden AŞAĞI inen dik sap
   *
   * "Bir konektör solda, gerisi sağda" diye bir kural YOKTUR: gövdenin İKİ ucu
   * da dışa bakar. Döndürme yalnız gerekince yapılır — yatay bir dalın ucundaki
   * konektör yatay kalır (bkz. stubTree: dik sap yalnız gövde üstündeki ara
   * konektörlere verilir). */
  function drawEntity(state, key, x, y, dir, lang, editable) {
    const editAttrs = editable ? ' data-assembly-key="' + esc(key) +
      '" data-assembly-x="' + n1(x) + '" data-assembly-y="' + n1(y) + '"' +
      (isEndpointKind(key) ? ' data-assembly-direction="' + esc(dir) + '"' : '') : '';
    const kind = kindOf(key);
    const e = entityOf(state, key);
    const bos = { svg: '', entryX: x, exitX: x, faceX: x, desc: '?', refDes: '?', h: 0,
      axis: 'h', rearY: y, faceY: y, cx: x, cy: y, box: { x1: x, y1: y, x2: x, y2: y } };
    if (!e) return bos;

    const vert = dir === 'up' || dir === 'down';
    /* Yatay sembolde sınır kutusu: uçların arası × sembol yüksekliği. */
    const hBox = (x1, x2, h) => ({
      x1: Math.min(x1, x2), y1: y - Math.max(h / 2, 18),
      x2: Math.max(x1, x2), y2: y + Math.max(h / 2, 18)
    });

    if (kind === 'connector' || kind === 'terminal') {
      const sym = kind === 'connector'
        ? (e.symbol || 'circular-plug') : HSymbols.symbolForTerminal(e.type);
      const bootT = kind === 'connector' ? e.accessories.boot.type : 'none';
      const bsT = kind === 'connector' ? e.accessories.backshell.type : 'none';
      const desc = kind === 'connector'
        ? ([e.name, e.partNumber].find((label) => label && label !== e.refDes) || '')
        : (e.signal || HSchema.labelIn(HSchema.TERMINAL_TYPES, e.type, lang));

      if (vert) {
        /* DİK sembol: önce (0,0) çevresinde yatay çizilir (eşleşme yüzü +X,
         * arka -X), sonra bütün grup çeyrek tur döndürülüp yerine taşınır.
         * Semboller değiştirilmez; yalnız sarmalayıcı dönüştürülür. */
        const boot = HSymbols.renderBoot(bootT, 0, 0, SYM, true);
        const back = HSymbols.renderBackshell(bsT, -boot.len, 0, SYM, true);
        const body = HSymbols.renderConnector(sym, 0, 0, SYM, true);
        const rearLen = boot.len + back.len;
        const s = dir === 'up' ? -1 : 1;          /* eşleşme yüzünün yönü */
        const rot = dir === 'up' ? -90 : 90;
        const faceY = y + s * body.len;
        const rearY = y - s * rearLen;
        const halfW = Math.max(body.h / 2, 10);
        const box = {
          x1: x - halfW, y1: Math.min(faceY, rearY),
          x2: x + halfW, y2: Math.max(faceY, rearY)
        };
        const svg = '<g transform="translate(' + n1(x) + ',' + n1(y) + ') rotate(' + rot + ')">' +
          boot.svg + back.svg + body.svg + '</g>';
        const geo = { rearX: x, faceX: x, rearY, faceY, axis: 'v',
          cy: (faceY + rearY) / 2, box };
        return {
          svg: symGroup(e.refDes, kind, geo, svg, editAttrs),
          entryX: x, exitX: x, faceX: x,
          axis: 'v', rearX: x, rearY, faceY, cx: x, cy: geo.cy, box,
          desc, refDes: e.refDes, h: Math.abs(faceY - rearY)
        };
      }

      if (dir === 'left') {
        /* Gövdenin sol ucu: eşleşme yüzü SOLA, kablolar sağdan (arkadan) çıkar. */
        const body = HSymbols.renderConnector(sym, x, y, SYM, false);
        const back = HSymbols.renderBackshell(bsT, x, y, SYM, false);
        const boot = HSymbols.renderBoot(bootT, x + back.len, y, SYM, false);
        const rear = x + back.len + boot.len, face = x - body.len;
        const box = hBox(face, rear, body.h);
        return {
          svg: symGroup(e.refDes, kind,
            { rearX: rear, faceX: face, rearY: y, faceY: y, axis: 'h', cy: y, box },
            body.svg + back.svg + boot.svg, editAttrs),
          entryX: face, exitX: rear, faceX: face,
          axis: 'h', rearX: rear, rearY: y, faceY: y, cx: (face + rear) / 2, cy: y, box,
          desc, refDes: e.refDes, h: body.h
        };
      }
      /* Sağa bakan uç: kablo soldan (arkadan) girer. Ara konumdaki konektörler
       * stubTree sayesinde buraya hep yaprak olarak gelir. */
      const boot = HSymbols.renderBoot(bootT, x, y, SYM, true);
      const back = HSymbols.renderBackshell(bsT, x - boot.len, y, SYM, true);
      const body = HSymbols.renderConnector(sym, x, y, SYM, true);
      const rear = x - boot.len - back.len, face = x + body.len;
      const box = hBox(rear, face, body.h);
      return {
        svg: symGroup(e.refDes, kind,
          { rearX: rear, faceX: face, rearY: y, faceY: y, axis: 'h', cy: y, box },
          boot.svg + back.svg + body.svg, editAttrs),
        entryX: rear, exitX: rear, faceX: face,
        axis: 'h', rearX: rear, rearY: y, faceY: y, cx: (rear + face) / 2, cy: y, box,
        desc, refDes: e.refDes, h: body.h
      };
    }

    if (kind === 'node' || kind === 'component') {
      const m = kind === 'node'
        ? HSymbols.renderNode(e.type, x, y, SYM)
        : HSymbols.renderComponent(e.type, x, y, SYM);
      const half = m.w / 2;
      const box = hBox(x - half, x + half, m.h);
      return {
        svg: partGroup(e.refDes, kind, x - half, x + half, y, box, m.svg, editAttrs),
        entryX: x - half, exitX: x + half, faceX: x + half,
        axis: 'h', rearY: y, faceY: y, cx: x, cy: y, box,
        desc: kind === 'node'
          ? HSchema.labelIn(HSchema.NODE_TYPES, e.type, lang)
          : [e.value, HSchema.labelIn(HSchema.COMPONENT_TYPES, e.type, lang)].filter(Boolean).join(' '),
        refDes: e.refDes, h: m.h
      };
    }
    return bos;
  }

  /* ================= Çakışma önleyici yerleştirici =================
   * Teknik çizimde hiçbir yazı başka bir yazının, demetin veya sembolün
   * üstüne binmemelidir. Çizilen her nesnenin sınır kutusu ayrılır; sonra
   * eklenen etiketler boş bir konum bulana kadar kaydırılır. */
  function Placer() {
    const boxes = [], broad = [], columns = new Map();
    const size = 160;
    const cellBounds = (x1, y1, x2, y2) =>
      [Math.floor(x1 / size), Math.floor(y1 / size), Math.floor(x2 / size), Math.floor(y2 / size)];
    let top = Infinity, left = Infinity, bottom = -Infinity, right = -Infinity;
    const overlaps = (a, b) =>
      a.x2 > b.x1 && a.x1 < b.x2 && a.y2 > b.y1 && a.y1 < b.y2;
    return {
      reserve(x1, y1, x2, y2) {
        const box = { x1, y1, x2, y2 };
        boxes.push(box);
        top = Math.min(top, y1); left = Math.min(left, x1);
        bottom = Math.max(bottom, y2); right = Math.max(right, x2);
        const [firstX, firstY, lastX, lastY] = cellBounds(x1, y1, x2, y2);
        if ((lastX - firstX + 1) * (lastY - firstY + 1) > 48) broad.push(box);
        else for (let x = firstX; x <= lastX; x++) {
          if (!columns.has(x)) columns.set(x, new Map());
          const rows = columns.get(x);
          for (let y = firstY; y <= lastY; y++) {
            if (!rows.has(y)) rows.set(y, []);
            rows.get(y).push(box);
          }
        }
      },
      hits(b) {
        const [firstX, firstY, lastX, lastY] = cellBounds(b.x1, b.y1, b.x2, b.y2);
        if ((lastX - firstX + 1) * (lastY - firstY + 1) > 48) return boxes.some((o) => overlaps(b, o));
        if (broad.some((o) => overlaps(b, o))) return true;
        for (let x = firstX; x <= lastX; x++) {
          const rows = columns.get(x);
          if (!rows) continue;
          for (let y = firstY; y <= lastY; y++) {
            if (rows.get(y)?.some((o) => overlaps(b, o))) return true;
          }
        }
        return false;
      },
      /* Kutuyu tercih edilen konumdan başlayarak dir yönünde kaydırır. */
      place(b, dir, step, maxTries) {
        let t = 0;
        const s = step || 15;
        while (this.hits(b) && t < (maxTries || 14)) {
          b.y1 += dir * s; b.y2 += dir * s; t++;
        }
        // A busy sheet must grow, rather than silently accepting overlap.
        if (this.hits(b)) {
          const h = b.y2 - b.y1;
          b.y1 = dir < 0 ? this.top() - h - s : this.bottom() + s;
          b.y2 = b.y1 + h;
        }
        this.reserve(b.x1, b.y1, b.x2, b.y2);
        return b;
      },
      /* place ile aynı arama, ama sonucu AYIRMAZ. İki yönü deneyip yakın olanı
       * seçmek için kullanılır (balon, gösterdiği parçadan uzaklaşmasın). */
      probe(b, dir, step, maxTries) {
        const t0 = { x1: b.x1, y1: b.y1, x2: b.x2, y2: b.y2 };
        let t = 0;
        const s = step || 15;
        while (this.hits(t0) && t < (maxTries || 14)) {
          t0.y1 += dir * s; t0.y2 += dir * s; t++;
        }
        return { box: t0, tries: t, free: !this.hits(t0) };
      },
      near(b, dir) {
        let best = null, score = Infinity;
        [0, -36, 36, -72, 72, -120, 120, -180, 180, -260, 260].forEach((dx) => {
          [dir, -dir].forEach((d) => {
            const p = this.probe({ x1: b.x1 + dx, y1: b.y1, x2: b.x2 + dx, y2: b.y2 }, d, 14, 18);
            if (!p.free) return;
            const cost = Math.hypot(dx, p.box.y1 - b.y1) + (d === dir ? 0 : 12);
            if (cost < score) { best = p.box; score = cost; }
          });
        });
        if (!best) return this.place(b, dir, 14, 18);
        this.reserve(best.x1, best.y1, best.x2, best.y2);
        return best;
      },
      bottom() { return bottom; },
      top() { return top; },
      left() { return left; },
      right() { return right; }
    };
  }

  /* Arial SVG metrics are approximated consistently in Node and browsers.
     Wide glyphs need their own allowance so a long W/M label stays inside. */
  function labelWidth(text, fs) {
    let em = 0;
    for (const ch of String(text)) {
      if ('MWmw@%&…'.includes(ch) || ch.codePointAt(0) > 0x2ff) em += 1.07;
      else if (' .,;:!-|ijlI1'.includes(ch)) em += 0.47;
      else em += /[A-ZÇĞİÖŞÜ]/.test(ch) ? 0.8 : 0.63;
    }
    return em * fs;
  }

  const textBox = (cx, cy, text, fs, anchor) => {
    const w = labelWidth(text, fs) + 8;
    const x1 = anchor === 'start' ? cx - 3 : (anchor === 'end' ? cx - w + 3 : cx - w / 2);
    return { x1, y1: cy - fs * 0.85, x2: x1 + w, y2: cy + fs * 0.4 };
  };

  /* Dal eğrisini örten KÜÇÜK kutular. Tek bir sınır kutusu, eğrinin hiç
   * geçmediği geniş bir alanı da doldurur ve etiketleri gereksiz yere
   * çizimin dışına iterdi; bu yüzden eğri örneklenerek kaplanır. */
  function curveBoxes(x0, y0, x1, y1, x2, y2, x3, y3, hw) {
    const N = 10, boxes = [];
    const at = (t) => {
      const u = 1 - t;
      return {
        x: u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
        y: u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3
      };
    };
    let a = at(0);
    for (let i = 1; i <= N; i++) {
      const b = at(i / N);
      boxes.push({
        x1: Math.min(a.x, b.x) - 1, y1: Math.min(a.y, b.y) - hw - 3,
        x2: Math.max(a.x, b.x) + 1, y2: Math.max(a.y, b.y) + hw + 3
      });
      a = b;
    }
    return boxes;
  }

  /* ================= Bir demetin çizimi ================= */

  /* Sample our absolute M/L/Q/C bundle paths for geometric routing costs. */
  function routePoints(d) {
    const tokens = d.match(/[MLQC]|-?\d+(?:\.\d+)?/g) || [];
    const out = [];
    let i = 0, p = { x: 0, y: 0 };
    const point = () => ({ x: Number(tokens[i++]), y: Number(tokens[i++]) });
    while (i < tokens.length) {
      const cmd = tokens[i++];
      if (cmd === 'M' || cmd === 'L') { p = point(); out.push(p); }
      else if (cmd === 'C' || cmd === 'Q') {
        const a = p, b = point(), c = point(), z = cmd === 'C' ? point() : c;
        for (let j = 1; j <= 12; j++) {
          const t = j / 12, u = 1 - t;
          out.push(cmd === 'C'
            ? { x: u*u*u*a.x + 3*u*u*t*b.x + 3*u*t*t*c.x + t*t*t*z.x,
              y: u*u*u*a.y + 3*u*u*t*b.y + 3*u*t*t*c.y + t*t*t*z.y }
            : { x: u*u*a.x + 2*u*t*b.x + t*t*c.x, y: u*u*a.y + 2*u*t*b.y + t*t*c.y });
        }
        p = z;
      } else throw new Error('Unsupported assembly route command: ' + cmd);
    }
    return out;
  }

  /* Cover markings follow the existing centerline, including bends. Only a
     covering that contains the entire drawn edge gets a full-width pattern. */
  function drawSharedCover(d, hw, ld, refA, refB) {
    const covers = (ld.groups || []).filter((entry) => entry.sleeve);
    if (!covers.length) return '';
    const a = covers[0];
    const wrap = covers.length === 1 && a.count === ld.count && ld.sleeve === 'none';
    const title = covers.map((entry) => entry.ref).join(', ');
    let svg = '<g class="as-shared-cover" data-cover-groups="' + esc(title) +
      '" data-cover-a="' + esc(refA) + '" data-cover-b="' + esc(refB) + '" data-cover-scope="' + (wrap ? 'full' : 'marked') + '">';
    if (!wrap) {
      // This edge also carries other wires or layers. A single centerline
      // marker locates the group(s) without defining their radial placement.
      return svg + '<path d="' + d + '" class="as-shared-cover-scope" /></g>';
    }

    const points = routePoints(d);
    let total = 0;
    const spans = [];
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1], to = points[i];
      const len = Math.hypot(to.x - from.x, to.y - from.y);
      if (!len) continue;
      spans.push({ from, to, start: total, len });
      total += len;
    }
    if (!spans.length) return '';
    let spanIndex = 0;
    const pointAt = (distance) => {
      while (spanIndex < spans.length - 1 && distance > spans[spanIndex].start + spans[spanIndex].len) spanIndex++;
      const span = spans[spanIndex];
      const f = (distance - span.start) / span.len;
      return { x: span.from.x + (span.to.x - span.from.x) * f, y: span.from.y + (span.to.y - span.from.y) * f };
    };

    const hwPattern = Math.max(1.6, hw - 1.3);
    svg += '<path d="' + d + '" class="as-shared-cover-fill" stroke-width="' + n1(hwPattern * 2) + '" />';
    if (a.sleeve === 'heatshrink') {
      const cap = (p, q) => {
        const angle = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
        const span = Math.min(total / 3, 8);
        return '<path d="M 0 ' + n1(-hwPattern * 0.52) + ' L ' + n1(span) + ' ' + n1(-hwPattern) +
          ' M 0 ' + n1(hwPattern * 0.52) + ' L ' + n1(span) + ' ' + n1(hwPattern) +
          '" class="as-cover-line" transform="translate(' + n1(p.x) + ' ' + n1(p.y) + ') rotate(' + n1(angle) + ')" />';
      };
      const taper = Math.min(total / 3, 4);
      const start = pointAt(0), startInside = pointAt(taper);
      const endInside = pointAt(total - taper), end = pointAt(total);
      svg += cap(start, startInside) + cap(end, endInside);
    } else {
      const pitch = Math.max(9, hw * 1.4, total / 80);
      const hatch = HATCH[a.sleeve];
      for (let left = 0; left < total - 2; left += pitch) {
        const p = pointAt(left), q = pointAt(Math.min(left + pitch, total));
        const angle = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
        svg += '<g transform="translate(' + n1(p.x) + ' ' + n1(p.y) + ') rotate(' + n1(angle) + ')">' +
          hatch(0, Math.hypot(q.x - p.x, q.y - p.y), 0, hwPattern, 6) + '</g>';
      }
    }
    if (a.sleeve === 'emi-braid') svg += '<path d="' + d + '" class="as-shared-cover-scope" />';
    return svg + '</g>';
  }

  function routeCrosses(p, q, u, v, ends) {
    if (Math.max(p.x,q.x) < Math.min(u.x,v.x) || Math.max(u.x,v.x) < Math.min(p.x,q.x) ||
        Math.max(p.y,q.y) < Math.min(u.y,v.y) || Math.max(u.y,v.y) < Math.min(p.y,q.y)) return false;
    const dx=q.x-p.x, dy=q.y-p.y, ex=v.x-u.x, ey=v.y-u.y;
    const den=dx*ey-dy*ex, ux=u.x-p.x, uy=u.y-p.y;
    if (Math.abs(den)<1e-7) {
      if (Math.abs(ux*dy-uy*dx)>1e-5) return false;
      const axis=Math.abs(dx)>=Math.abs(dy)?'x':'y';
      return Math.min(Math.max(p[axis],q[axis]),Math.max(u[axis],v[axis])) -
        Math.max(Math.min(p[axis],q[axis]),Math.min(u[axis],v[axis])) > 7;
    }
    const t=(ux*ey-uy*ex)/den, s=(ux*dy-uy*dx)/den;
    if(t < -1e-6 || t > 1.000001 || s < -1e-6 || s > 1.000001) return false;
    const x=p.x+t*dx,y=p.y+t*dy;
    return !(ends||[]).some(e=>Math.hypot(x-e.x,y-e.y)<9);
  }

  function layoutCrossings(paths) {
    const lines = paths.map((d, index) => ({ points: routePoints(d), index })).filter(({ points }) =>
      points.length > 1 && points.every(point => Number.isFinite(point.x) && Number.isFinite(point.y))).map(({ points, index }) => {
      const xs = points.map(point => point.x), ys = points.map(point => point.y);
      return { index, points, left: Math.min(...xs), right: Math.max(...xs),
        top: Math.min(...ys), bottom: Math.max(...ys) };
    }).sort((a, b) => a.left - b.left);
    const counts = new Map();
    let pairs = 0;
    for (const [index, a] of lines.entries()) {
      for (let j = index + 1; j < lines.length; j++) {
        const b = lines[j];
        if (b.left > a.right) break;
        if (b.bottom < a.top || b.top > a.bottom) continue;
        const endpoints = [a.points[0], a.points.at(-1), b.points[0], b.points.at(-1)];
        const conflict = a.points.some((p, i) => i > 0 && b.points.some((q, k) =>
          k > 0 && routeCrosses(a.points[i - 1], p, b.points[k - 1], q, endpoints)));
        if (!conflict) continue;
        pairs++;
        for (const id of [a.index, b.index]) counts.set(id, (counts.get(id) || 0) + 1);
      }
    }
    const highest = Math.max(0, ...counts.values());
    return { pairs, dense: [...counts.keys()].filter(key => counts.get(key) === highest) };
  }

  function lineHitsBox(a, b, box) {
    // Clip against the interior; touching the cable port on its boundary is valid.
    const lo={x:box.x1+1,y:box.y1+1}, hi={x:box.x2-1,y:box.y2-1};
    if(lo.x>=hi.x || lo.y>=hi.y) return false;
    let t0=0,t1=1;
    for(const axis of ['x','y']) {
      const d=b[axis]-a[axis];
      if(Math.abs(d)<1e-7) { if(a[axis]<=lo[axis] || a[axis]>=hi[axis]) return false; }
      else { const s=(lo[axis]-a[axis])/d,t=(hi[axis]-a[axis])/d;
        t0=Math.max(t0,Math.min(s,t));t1=Math.min(t1,Math.max(s,t));if(t0>=t1) return false; }
    }
    return t1>t0;
  }

  function simplifyRoute(route) {
    const points=route.filter((p,i,ps)=>!i || Math.hypot(p.x-ps[i-1].x,p.y-ps[i-1].y)>0.01);
    for(let i=1;i<points.length-1;) {
      const p=points[i-1],q=points[i],z=points[i+1];
      const cross=(q.x-p.x)*(z.y-q.y)-(q.y-p.y)*(z.x-q.x);
      const dot=(q.x-p.x)*(z.x-q.x)+(q.y-p.y)*(z.y-q.y);
      if(Math.abs(cross)<0.01 && dot>=0)points.splice(i,1);else i++;
    }
    return points;
  }

  // Round every corner without changing the chosen path's endpoints.
  function roundedRoute(points) {
    let d='M '+n1(points[0].x)+' '+n1(points[0].y);
    for(let i=1;i<points.length-1;i++) {
      const p=points[i-1],q=points[i],z=points[i+1];
      const l1=Math.hypot(p.x-q.x,p.y-q.y),l2=Math.hypot(z.x-q.x,z.y-q.y),r=Math.min(13,l1/2,l2/2);
      d+=' L '+n1(q.x+(p.x-q.x)*r/l1)+' '+n1(q.y+(p.y-q.y)*r/l1)+
        ' Q '+n1(q.x)+' '+n1(q.y)+' '+n1(q.x+(z.x-q.x)*r/l2)+' '+n1(q.y+(z.y-q.y)*r/l2);
    }
    const last=points[points.length-1];d+=' L '+n1(last.x)+' '+n1(last.y);
    return d;
  }

  /* Prefer short paths and clear symbols, retaining a lead outside each
     rear face. The points are diagram coordinates, never manufacturing lengths. */
  function planManualRoute(a, b, obstacles, boxes, hw, corridor) {
    const leadLength = Math.max(20, hw + 13);
    const lead = (port) => ({
      x: port.x + (port.dx || 0) * leadLength,
      y: port.y + (port.dy || 0) * leadLength
    });
    const u = lead(a);
    const v = lead(b);
    const candidates = [
      [{ x: v.x, y: u.y }],
      [{ x: u.x, y: v.y }]
    ];
    const relevant = boxes.filter((box) =>
      box.x1 <= Math.max(u.x, v.x) + 80 && box.x2 >= Math.min(u.x, v.x) - 80 &&
      box.y1 <= Math.max(u.y, v.y) + 80 && box.y2 >= Math.min(u.y, v.y) - 80);
    const margin = hw + 24;
    const ys = [
      (u.y + v.y) / 2,
      Math.min(u.y, v.y, ...relevant.map((box) => box.y1)) - margin,
      Math.max(u.y, v.y, ...relevant.map((box) => box.y2)) + margin
    ];
    const xs = [
      (u.x + v.x) / 2,
      Math.min(u.x, v.x, ...relevant.map((box) => box.x1)) - margin,
      Math.max(u.x, v.x, ...relevant.map((box) => box.x2)) + margin
    ];
    for (const y of ys) candidates.push([{ x: u.x, y }, { x: v.x, y }]);
    for (const x of xs) candidates.push([{ x, y: u.y }, { x, y: v.y }]);
    // An outer U needs an extra elbow when both leads occupy the same row.
    for (const x of xs.slice(1)) {
      for (const y of ys.slice(1)) candidates.push([
        { x: u.x, y }, { x, y }, { x, y: v.y }
      ]);
    }

    const axis = corridor === 'upper' || corridor === 'lower' ? 'y' : 'x';
    const before = corridor === 'upper' || corridor === 'left';
    const index = before ? 1 : 2;
    const level = (axis === 'y' ? ys : xs)[index];
    if (corridor) {
      // Separate approach and departure lanes also let a path go around the
      // far side of a symbol when both cable ports lie on the same line.
      if (axis === 'x') {
        candidates.push([{ x: u.x, y: ys[1] }, { x: level, y: ys[1] },
          { x: level, y: ys[2] }, { x: v.x, y: ys[2] }]);
        candidates.push([{ x: u.x, y: ys[2] }, { x: level, y: ys[2] },
          { x: level, y: ys[1] }, { x: v.x, y: ys[1] }]);
      } else {
        candidates.push([{ x: xs[1], y: u.y }, { x: xs[1], y: level },
          { x: xs[2], y: level }, { x: xs[2], y: v.y }]);
        candidates.push([{ x: xs[2], y: u.y }, { x: xs[2], y: level },
          { x: xs[1], y: level }, { x: xs[1], y: v.y }]);
      }
    }
    let best;
    for (const offsets of candidates) {
      const initial = [a, u, ...offsets, v, b];
      const points = initial.filter((p, i) => !i || Math.hypot(p.x - initial[i-1].x, p.y - initial[i-1].y) > 0.01);
      if (points.length < 2) continue;
      let score = 0;
      let hits = 0;
      for (let i = 1; i < points.length; i++) {
        const p = points[i - 1], q = points[i];
        score += Math.hypot(p.x - q.x, p.y - q.y);
        for (const box of boxes) if (lineHitsBox(p, q, box)) hits++;
        for (const line of obstacles) if (routeCrosses(p, q, line[0], line[1], [a, b])) score += 300;
        for (let j = 1; j < i - 1; j++) if (routeCrosses(p, q, points[j - 1], points[j], [])) score += 2000;
      }
      const matches = !corridor || points.some((p) => before ? p[axis] <= level : p[axis] >= level);
      let reversals = 0;
      if (corridor) {
        for (let i = 1; i + 1 < points.length; i++) {
          const p = points[i - 1], q = points[i], r = points[i + 1];
          const cross = (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x);
          const dot = (q.x - p.x) * (r.x - q.x) + (q.y - p.y) * (r.y - q.y);
          if (Math.abs(cross) < 0.01 && dot < 0) reversals++;
        }
      }
      score += hits * 100000 + points.length * 7;
      const blocked = hits + reversals;
      const priority = corridor ? blocked * 2 + (matches ? 0 : 1) : 0;
      if (!best || priority < best.priority || (priority === best.priority && score < best.score)) {
        best = { points, score, hits, matches, priority };
      }
    }
    const points = simplifyRoute(best?.points || [a, b]);
    return { d: roundedRoute(points), points, hits: best?.hits || 0, matches: best?.matches };
  }

  /* Both sides and short lateral escapes compete; a crossing is much more
     expensive than a little extra length. No changes to saved wire routes. */
  function planReturnRoute(a, b, obstacles, boxes, limits) {
    const low=Math.min(a.y,b.y), high=Math.max(a.y,b.y);
    const shifts = p => p.side ? [0,p.side*24,p.side*48] : [0,-24,24];
    let best=null;
    function assess(points) {
      let crosses=0,hits=0,length=0;
      for(let i=1;i<points.length;i++) {
        const p=points[i-1],q=points[i];length+=Math.hypot(q.x-p.x,q.y-p.y);
        boxes.forEach(box=>{if(lineHitsBox(p,q,box))hits++;});
        obstacles.forEach(line=>{if(routeCrosses(p,q,line[0],line[1],[a,b]))crosses++;});
        for(let j=1;j<i-1;j++)if(routeCrosses(p,q,points[j-1],points[j],[]))hits++;
      }
      const score=hits*100000+crosses*4000+length;
      if(!best || score<best.score)best={points,score,crosses,hits};
    }
    const lanes=[];
    [48,80,112,160].forEach(gap=>{lanes.push(a.y-gap,a.y+gap,b.y-gap,b.y+gap);});
    lanes.push(limits.top-48,limits.bottom+48);
    if(high-low>100)lanes.push((low+high)/2);
    [...new Set(lanes)].forEach(y=>shifts(a).forEach(da=>shifts(b).forEach(db=>{
      if(Math.abs(y-a.y)<32 || Math.abs(y-b.y)<32)return;
      let ax=a.x+da,bx=b.x+db;
      if(Math.abs(bx-ax)<26){ax-=20;bx+=20;}
      assess([a,{x:ax,y:a.y+Math.sign(y-a.y)*16},{x:ax,y},
        {x:bx,y},{x:bx,y:b.y+Math.sign(y-b.y)*16},b]);
    })));
    // A single U-shaped lane may force a crossing. Try a side corridor with
    // separate departure/arrival heights around the intervening symbol.
    if(best.crosses || best.hits) {
      const nearby=boxes.filter(o=>o.y2>=low && o.y1<=high &&
        o.x2>=Math.min(a.x,b.x)-200 && o.x1<=Math.max(a.x,b.x)+400);
      const spines=[Math.max(a.x,b.x,...nearby.map(o=>o.x2))+44,
        Math.min(a.x,b.x,...nearby.map(o=>o.x1))-44];
      const escape = p => p.side ? [0,p.side*48,p.side*96] : [0,-48,48,96];
      spines.forEach(x=>[-48,48,-80,80].forEach(ga=>[-48,48,-80,80].forEach(gb=>{
        const ya=a.y+ga,yb=b.y+gb;
        if(Math.abs(ya-yb)<28)return;
        escape(a).forEach(da=>escape(b).forEach(db=>{
          const ax=a.x+da,bx=b.x+db;
          assess([a,{x:ax,y:a.y+Math.sign(ga)*16},{x:ax,y:ya},
            {x,y:ya},{x,y:yb},{x:bx,y:yb},{x:bx,y:b.y+Math.sign(gb)*16},b]);
        }));
      })));
    }
    const points = simplifyRoute(best.points);
    best.d = roundedRoute(points);
    let run=0;
    for(let i=1;i<points.length;i++) {
      const p=points[i-1],q=points[i];
      if(Math.abs(p.y-q.y)<0.1 && Math.abs(p.x-q.x)>run) {
        run=Math.abs(p.x-q.x);best.x1=Math.min(p.x,q.x)+13;
        best.x2=Math.max(p.x,q.x)-13;best.y=p.y;
      }
    }
    return best;
  }

  function drawTree(state, g, baseTree, baseY, ctx, lenScale, lang) {
    const t = TEXT[lang];
    /* Ana hat: demetin en uzun koşusu (bkz. pickTrunk). Çizim ağacının
     * anahtarlarına çevrilir — gövdedeki ara konektörün yerini arkasındaki
     * dallanma noktası alır. */
    const trunkKeys = baseTree.trunk && baseTree.trunk.length
      ? baseTree.trunk : null;
    /* Eşleşme yüzünden demet çıkmasın diye ara konektörler sapa alınır. */
    const tree = stubTree(state, g, baseTree);
    const onTrunk = {};
    (trunkKeys || []).forEach((k) => { onTrunk[tree.stubOf[k] || k] = true; });
    /* Parçanın hangi iki varlığı birleştirdiğini çizime yazarız; çapraz denetim
     * (blok şema ↔ montaj) bu bildirim üzerinden yapılır. */
    const fanouts = g.fanouts || {};
    const refOfKey = (k) => {
      const e = entityOf(state, k);
      return e ? e.refDes : fanouts[k]?.ref || String(k);
    };
    const segAttrs = (a, b, flag, segmentKey, pathStart) => {
      const base = ' data-a="' + esc(a) + '" data-b="' + esc(b) + '"' + (flag || '');
      if ((!ctx.trace && !ctx.editable) || !segmentKey) return base;
      const edge = g.edges[segmentKey];
      const trunk = edge?.fanoutTrunk;
      const leg = edge?.fanoutLeg;
      if (trunk || leg) {
        const source = (trunk || leg).sourceKey;
        const from = trunk ? source : leg.key;
        const keys = trunk ? trunk.traceKeys : [edge.physicalKey];
        const physical = leg ? ' data-segment-key="' + esc(edge.physicalKey) + '"' : '';
        return base + physical + ' data-fanout-keys="' + esc(JSON.stringify(keys)) +
          '" data-segment-from="' + esc(source) + '" data-fanout-order="' + (trunk ? 0 : 1) +
          '" data-fanout-reverse="' + (pathStart === from ? '0' : '1') + '"';
      }
      return base + ' data-segment-key="' + esc(segmentKey) +
        '" data-segment-from="' + esc(pathStart) + '"';
    };

    /* Dik sapların gerçek ölçüsü: konektörün arka aksesuarı + sap demeti +
     * gövde boyu. Bant buna göre kurulur — sabit bir pay, arka aksesuarı
     * olmayan çıplak konektörlerde çizimi gereksiz yere uzatıyordu. */
    const vGeom = { offset: {}, band: 0 };
    tree.order.forEach((k) => {
      if (!(tree.vertical && tree.vertical[k])) return;
      const m = drawEntity(state, k, 0, 0, 'up', lang);
      const rearLen = Math.abs(m.rearY);          /* 'up': rearY = +arka pay */
      const bodyLen = Math.abs(m.faceY);          /* 'up': faceY = -gövde boyu */
      const off = Math.max(rearLen + V_STUB, 58);
      vGeom.offset[k] = off;
      vGeom.band = Math.max(vGeom.band, off + bodyLen + 22);
    });
    const balanced = ctx.strategy === 'balanced' || Object.values(g.fanouts || {})
      .some((fanout) => fanout.sourceKey === tree.rootKey);
    const collator = balanced && new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
    const lay = layoutTree(tree, baseY, onTrunk, vGeom, balanced,
      collator && ((a, b) => collator.compare(refOfKey(a), refOfKey(b))));

    /* Yönelim: gövdenin sol ucu sola, dik saptaki konektör şeridin bulunduğu
     * yöne, geri kalan her şey sağa bakar (bkz. drawEntity). */
    const autoDir = (k) => {
      if (k === tree.rootKey) return 'left';
      if (tree.vertical && tree.vertical[k]) {
        return lay.y[k] < lay.y[tree.parent[k]] ? 'up' : 'down';
      }
      return 'right';
    };
    const dirOf = (k) => isEndpointKind(k) && DIRECTIONS.includes(ctx.directions[k])
      ? ctx.directions[k] : autoDir(k);
    const turned = new Set(tree.order.filter((k) => dirOf(k) !== autoDir(k)));
    const corridorOf = (edge) => {
      if (edge.stub || edge.fanoutTrunk) return '';
      const value = ctx.routes[edge.physicalKey || edge.id];
      return CORRIDORS.includes(value) ? value : '';
    };
    /* Sembol payları önce ölçülür (x'ten bağımsızdırlar: sıfır noktasında
     * çizilip uçları okunur). layoutX bu payları çizim mesafesine ekler ki
     * kalın backshell'li bir konektör, parçayı görsel olarak kısaltmasın. */
    const offs = {};
    tree.order.forEach((k) => {
      if (tree.virtual[k]) { offs[k] = { entry: 0, exit: 0 }; return; }
      const m = drawEntity(state, k, 0, 0, dirOf(k), lang);
      offs[k] = { entry: Math.max(0, -m.entryX), exit: Math.max(0, m.exitX) };
    });
    const xs = layoutX(tree, ROOT_X, offs, lenScale);
    const pinned = new Set();
    const fanoutBases = tree.order.filter((key) => fanouts[key]).map((key) => {
      const source = fanouts[key].sourceKey;
      return { key, source, x: xs.x[source], y: lay.y[source] };
    });
    tree.order.forEach((key) => {
      if ((tree.virtual[key] && !fanouts[key]) || !Object.prototype.hasOwnProperty.call(ctx.positions, key)) return;
      const pos = ctx.positions[key];
      if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return;
      if (Math.hypot(xs.x[key] - pos.x, lay.y[key] - pos.y) > 0.05) pinned.add(key);
      xs.x[key] = pos.x;
      lay.y[key] = pos.y;
    });
    // Keep the shared trunk with its source when that connector is moved.
    for (const { key, source, x, y } of fanoutBases) {
      if (!pinned.has(source) || Object.prototype.hasOwnProperty.call(ctx.positions, key)) continue;
      xs.x[key] += xs.x[source] - x;
      lay.y[key] += lay.y[source] - y;
      pinned.add(key);
    }
    const adjusted = new Set([...pinned, ...turned]);
    const hasManualPaths = adjusted.size > 0 || Object.keys(ctx.routes).length > 0;
    const load = loadSegments(state, g, tree);
    /* Katmanlar: gövde en altta, ölçü kuşağı ortada, yazılar en üstte —
     * böylece ölçü uzantı çizgileri yazıların üzerinden geçmez. */
    let out = '';
    let anno = '';

    const geom = {};
    tree.order.forEach((k) => {
      if (tree.virtual[k]) {
        /* Sanal dallanma noktası: demet burada ayrılır, sembolü yoktur. */
        const vx = xs.x[k], vy = lay.y[k];
        geom[k] = { svg: '', entryX: vx, exitX: vx, faceX: vx, desc: '', refDes: '', h: 0,
          axis: 'h', rearY: vy, faceY: vy, cx: vx, cy: vy,
          box: { x1: vx, y1: vy, x2: vx, y2: vy }, virtual: true };
        return;
      }
      geom[k] = drawEntity(state, k, xs.x[k], lay.y[k], dirOf(k), lang, ctx.editable);
    });

    const symbols = Object.entries(geom).filter(([, value]) => !value.virtual)
      .map(([key, value]) => ({
        box: value.box, ref: value.refDes, pinned: pinned.has(key), adjusted: adjusted.has(key)
      }));
    const routeBoxes = symbols.map(({ box }) => box);
    const movedBoxes = symbols.filter((symbol) => symbol.adjusted).map(({ box }) => box);
    const obstructed = [];
    const unavailableCorridors = [];
    const routeObstacles = [];
    const rememberPath = (d) => {
      const points = routePoints(d);
      for (let i = 1; i < points.length; i++) routeObstacles.push([points[i - 1], points[i]]);
    };

    function portOf(key, outgoing) {
      const item = geom[key];
      const y = lay.y[key];
      if (item.virtual) return { x: item.entryX, y };
      if (isEndpointKind(key)) {
        return {
          x: item.rearX, y: item.rearY,
          dx: Math.sign(item.rearX - item.faceX),
          dy: Math.sign(item.rearY - item.faceY)
        };
      }
      return { x: outgoing ? item.exitX : item.entryX, y, dx: outgoing ? 1 : -1 };
    }

    function meetsMovedSymbol(d) {
      if (!movedBoxes.length) return false;
      const points = routePoints(d);
      return movedBoxes.some((box) => points.slice(1).some((p, i) => lineHitsBox(points[i], p, box)));
    }

    function obstructsFanoutCurve(d) {
      const points = routePoints(d);
      const ends = [points[0], points[points.length - 1]];
      return points.slice(1).some((q, i) => {
        const p = points[i];
        return routeBoxes.some((box) => lineHitsBox(p, q, box)) ||
          routeObstacles.some(([u, v]) => routeCrosses(p, q, u, v, ends));
      });
    }

    function drawManualPath(a, b, hw, ld, at, stub, tw, refA, refB, len, ret, corridor) {
      const route = planManualRoute(a, b, routeObstacles, routeBoxes, hw, corridor);
      if (corridor) {
        if (route.matches) at += ' data-route-corridor="' + esc(corridor) + '"';
        else unavailableCorridors.push(refA + '–' + refB);
      }
      const points = route.points;
      if (route.hits) obstructed.push(refA + '–' + refB);
      const longest = points.slice(1).reduce((best, end, i) => {
        const start = points[i];
        const length = Math.hypot(end.x - start.x, end.y - start.y);
        return !best || length > best.length ? { start, end, length } : best;
      }, null);
      if (!longest) return;
      const midX = (longest.start.x + longest.end.x) / 2;
      const midY = (longest.start.y + longest.end.y) / 2;
      const orient = Math.atan2(longest.end.y - longest.start.y, longest.end.x - longest.start.x) * 180 / Math.PI;
      const run = Math.max(0, longest.length - 26);
      const hatch = HATCH[ld.sleeve];
      const patternWidth = hw > 0 ? hw : 3.2;
      let pattern = hatch && run > 6 ? hatch(-run / 2, run / 2, 0, patternWidth, 96) : '';
      if (ld.sleeve === 'emi-braid' && run > 6) {
        pattern += '<line x1="' + n1(-run / 2) + '" x2="' + n1(run / 2) + '" y1="' +
          n1(-hw - 4) + '" y2="' + n1(-hw - 4) + '" class="as-emi-line" />';
      }
      if (tw?.any && run > 6) pattern += twistMark(-run / 2, run / 2, 0, hw);
      out += bundleBody(route.d, hw, at);
      if (pattern) out += '<g transform="translate(' + n1(midX) + ' ' + n1(midY) + ') rotate(' +
        n1(orient) + ')">' + pattern + '</g>';
      out += drawSharedCover(route.d, hw, ld, refA, refB);
      rememberPath(route.d);
      const samples = routePoints(route.d);
      segInfo.push({
        x: midX, x1: midX, x2: midX, y: midY, hw, ld, len, stub, tw, refA, refB, ret, span: longest.length,
        curve: samples.slice(1).map((p, i) => {
          const q = samples[i];
          return { x1: Math.min(p.x, q.x) - hw - 3, y1: Math.min(p.y, q.y) - hw - 3,
            x2: Math.max(p.x, q.x) + hw + 3, y2: Math.max(p.y, q.y) + hw + 3 };
        })
      });
    }

    /* --- Demet parçaları (damar sayısıyla orantılı kalınlık) ---
     * x1 daima ebeveynin ARKA tarafı, x2 daima çocuğun ARKA tarafıdır. */
    const segInfo = [];
    tree.order.forEach((k) => {
      (tree.children[k] || []).forEach((c) => {
        const p = geom[k], q = geom[c.key];
        const py = lay.y[k], qy = lay.y[c.key];
        const x1 = p.exitX, x2 = q.entryX;
        const ld = load[c.key] || { count: c.edge.wires.length, sleeve: c.edge.sleeve, wires: c.edge.wires };
        const hw = halfWidth(ld.count);
        const stub = !!c.edge.stub;
        const tw = stub ? null : twistInfo(state, ld.wires);
        /* Sap, konektörü kendi dallanma noktasına bağlar: iki ucu da o
         * konektörün kendisidir. Diğer parçalar graf kenarını gerçekler. */
        const refA = stub ? refOfKey(c.key) : refOfKey(c.edge.a);
        const refB = stub ? refOfKey(c.key) : refOfKey(c.edge.b);
        const pathStart = (tree.stubOf[c.edge.a] || c.edge.a) === k ? c.edge.a : c.edge.b;
        const at = segAttrs(refA, refB, stub ? ' data-stub="1"' : '', stub ? '' : c.edge.id, pathStart);

        const corridor = corridorOf(c.edge);
        const adjustedEndpoints = adjusted.has(k) || adjusted.has(c.key);
        // Preserve the fan shape when a moved junction has an unobstructed exit.
        const tryFanoutCurve = adjustedEndpoints && !corridor && c.edge.fanoutLeg &&
          !c.edge.vertical && x2 - x1 >= 90 &&
          (!isEndpointKind(k) || dirOf(k) === 'left') &&
          (!isEndpointKind(c.key) || dirOf(c.key) === 'right');
        const needsDetour = tryFanoutCurve ? obstructsFanoutCurve : meetsMovedSymbol;
        if (corridor || (adjustedEndpoints && !tryFanoutCurve)) {
          drawManualPath(portOf(k, true), portOf(c.key, false), hw, ld, at, stub, tw,
            refA, refB, c.edge.lengthMm, false, corridor);
          return;
        }

        if (c.edge.vertical) {
          /* DİK SAP: konektör dallanma noktasının tam üstünde / altında durur,
           * demet aradaki mesafeyi düz iner. Yatayda hiç yer kaplamadığı için
           * hat üstündeki öğeler sağa doğru sürüklenmez. */
          const vx = xs.x[c.key];
          const d = 'M ' + n1(vx) + ' ' + n1(py) + ' L ' + n1(vx) + ' ' + n1(q.rearY);
          if (meetsMovedSymbol(d)) {
            drawManualPath(portOf(k, true), portOf(c.key, false), hw, ld, at, stub, tw, refA, refB, c.edge.lengthMm, false);
            return;
          }
          if (hasManualPaths) rememberPath(d);
          out += bundleBody(d, hw, at);
          out += drawSharedCover(d, hw, ld, refA, refB);
          out += '<circle cx="' + n1(vx) + '" cy="' + n1(py) + '" r="' +
            n1(Math.max(3.6, hw * 0.5)) + '" class="as-breakout" />';
          segInfo.push({ x: vx, x1: vx, x2: vx, y: (py + q.rearY) / 2, hw, ld,
            len: c.edge.lengthMm, stub, tw, refA, refB, span: 0, vert: true,
            y1: Math.min(py, q.rearY), y2: Math.max(py, q.rearY) });
          return;
        }

        if (Math.abs(py - qy) < 0.5) {
          const d = 'M ' + n1(x1) + ' ' + n1(py) + ' L ' + n1(x2) + ' ' + n1(py);
          if (needsDetour(d)) {
            drawManualPath(portOf(k, true), portOf(c.key, false), hw, ld, at, stub, tw, refA, refB, c.edge.lengthMm, false);
            return;
          }
          out += drawRun(x1, x2, py, hw, ld.sleeve, at);
          if (x2 - x1 >= 3) {
            if (hasManualPaths) rememberPath(d);
            out += drawSharedCover(d, hw, ld, refA, refB);
          }
          if (tw && tw.any) out += twistMark(x1, x2, py, hw);
          segInfo.push({ x: (x1 + x2) / 2, x1, x2, y: py, hw, ld, len: c.edge.lengthMm, stub, tw,
            refA, refB, span: x2 - x1 });
        } else {
          /* Dal: demet gövdesinden ayrılan S eğrisi + düz uç kısmı.
           * Düz uç 6 px'in altına düşüyorsa hiç çizilmez; bu durumda eğri
           * çocuğun ARKA noktasında bitmelidir, yoksa demet varlığa birkaç
           * piksel kala kesilir (fiziksel bağ kopmuş görünür). */
          const flat = Math.min(78, Math.max(0, (x2 - x1) * 0.34));
          const cx = flat > 6 ? x2 - flat : x2;
          const dx = Math.max(36, (cx - x1) * 0.5);
          const d = 'M ' + n1(x1) + ' ' + n1(py) + ' C ' + n1(x1 + dx) + ' ' + n1(py) + ', ' +
            n1(cx - dx) + ' ' + n1(qy) + ', ' + n1(cx) + ' ' + n1(qy);
          const full = d + (flat > 6 ? ' L ' + n1(x2) + ' ' + n1(qy) : '');
          if (needsDetour(full)) {
            drawManualPath(portOf(k, true), portOf(c.key, false), hw, ld, at, stub, tw, refA, refB, c.edge.lengthMm, false);
            return;
          }
          if (hasManualPaths) rememberPath(full);
          out += bundleBody(d, hw, at);
          if (flat > 6) out += drawRun(cx, x2, qy, hw, ld.sleeve, at);
          out += drawSharedCover(full, hw, ld, refA, refB);
          if (tw && tw.any) out += twistMark(cx, x2, qy, hw);
          /* Dallanma noktası işareti ana gövde üzerinde */
          out += '<circle cx="' + n1(x1) + '" cy="' + n1(py) + '" r="' + n1(Math.max(3.6, hw * 0.5)) + '" class="as-breakout" />';
          /* x1 burada EĞRİ SONRASINA kaydırılır (etiket düz uçta dursun diye);
           * parçanın görünen boyu ise eğri dahil tüm yatay açıklıktır. Sıra
           * denetimi bu yüzden x1/x2 değil `span` üzerinden yapılır. */
          segInfo.push({ x: (cx + x2) / 2, x1: cx, x2, y: qy, hw, ld, len: c.edge.lengthMm, stub, tw,
            refA, refB, span: x2 - x1,
            curve: curveBoxes(x1, py, x1 + dx, py, cx - dx, qy, cx, qy, hw) });
        }
      });
    });

    /* --- Çevrim kapatan (geri dönüş) parçaları ------------------------------
     * Bunlar ağaç yerleşimine sığmayan ama FİZİKSEL OLARAK VAR OLAN demet
     * parçalarıdır (örnek projede D1—J3 150 mm, J2—BP1 210 mm, SP1—GND1 280 mm).
     * Yerleşim korunur; ek hatlar üst/alt koridorlar ve gerektiğinde yan
     * koridorlar arasında seçilir. Kesişme ve sembolün içinden geçme maliyeti,
     * küçük bir yol uzamasından daha yüksektir. Bütün hatları alta atma yoktur.
     *
     * Bağlanma noktası fiziksel kurala uyar: konektör/terminalde sap sayesinde
     * ARKADAKİ dallanma noktasına (eşleşme yüzüne asla), düğüm ve hat üstü
     * elemanda serbest olan öteki uca bağlanır — diyodun ikinci ucu böylece
     * gerçekten bir yere gider. */
    const attachOf = (key) => {
      const k2 = tree.stubOf[key] || key;
      const gm = geom[k2];
      const y = lay.y[k2];
      if (gm.virtual) return { x: gm.entryX, y, side: 0 };
      if (k2 === tree.rootKey) return { x: gm.exitX, y, side: 1 };
      if (isEndpointKind(k2)) return { x: gm.entryX, y, side: -1 };
      return { x: gm.exitX, y, side: 1 };
    };

    if (!hasManualPaths) {
      for (const m of out.matchAll(/<path d="([^"]+)" class="(?:as-wire|as-bundle-edge)"/g)) rememberPath(m[1]);
    }
    const limits = {top: Math.min(...routeBoxes.map(b=>b.y1)),bottom: Math.max(...routeBoxes.map(b=>b.y2))};

    (tree.extra || []).forEach((eid) => {
      const e = g.edges[eid];
      if (!e || tree.depth[e.a] === undefined || tree.depth[e.b] === undefined) return;
      const a = attachOf(e.a), b = attachOf(e.b);
      const ld = load[eid] || { count: e.wires.length, sleeve: e.sleeve, wires: e.wires };
      const hw = halfWidth(ld.count);
      const tw = twistInfo(state, ld.wires);
      const corridor = corridorOf(e);
      if (adjusted.size || corridor) {
        const at = segAttrs(refOfKey(e.a), refOfKey(e.b), ' data-ret="1"', e.id, e.a);
        drawManualPath(portOf(tree.stubOf[e.a] || e.a, true), portOf(tree.stubOf[e.b] || e.b, true),
          hw, ld, at, false, tw, refOfKey(e.a), refOfKey(e.b), e.lengthMm, true, corridor);
        return;
      }
      const route = planReturnRoute(a,b,routeObstacles,routeBoxes,limits);
      const d=route.d, laneY=route.y;
      const at = segAttrs(refOfKey(e.a), refOfKey(e.b), ' data-ret="1" data-route-y="' + n1(laneY) +
        '" data-crossings="' + route.crosses + '"', e.id, e.a);
      out += bundleBody(d, hw, at);
      out += drawSharedCover(d, hw, ld, refOfKey(e.a), refOfKey(e.b));
      rememberPath(d);
      limits.top=Math.min(limits.top,laneY);limits.bottom=Math.max(limits.bottom,laneY);

      const lx1 = route.x1, lx2 = route.x2;
      const fn = HATCH[ld.sleeve];
      if (fn && lx2 - lx1 > 6) out += fn(lx1, lx2, laneY, hw > 0 ? hw : 3.2);
      if (tw.any && lx2 - lx1 > 6) out += twistMark(lx1, lx2, laneY, hw);
      /* Her iki uçta dallanma işareti: demet gerçekten orada ayrılıyor. */
      [a, b].forEach((p) => {
        out += '<circle cx="' + n1(p.x) + '" cy="' + n1(p.y) + '" r="' +
          n1(Math.max(3.6, hw * 0.5)) + '" class="as-breakout" />';
      });

      const returnPoints=routePoints(d);
      segInfo.push({
        x: (lx1 + lx2) / 2, x1: lx1, x2: lx2, y: laneY, hw, ld,
        len: e.lengthMm, stub: false, ret: true, tw,
        refA: refOfKey(e.a), refB: refOfKey(e.b),
        span: Math.abs(lx2 - lx1),
        curve: returnPoints.slice(1).map((p,i) => {
          const q=returnPoints[i];
          return {x1:Math.min(p.x,q.x)-hw-3,y1:Math.min(p.y,q.y)-hw-3,
            x2:Math.max(p.x,q.x)+hw+3,y2:Math.max(p.y,q.y)+hw+3};
        })
      });
    });

    /* --- Çizilmiş geometriyi yerleştiriciye tanıt --- */
    const place = Placer();
    segInfo.forEach((si) => {
      if (si.vert) place.reserve(si.x - si.hw - 3, si.y1, si.x + si.hw + 3, si.y2);
      else place.reserve(si.x1, si.y - si.hw - 3, si.x2, si.y + si.hw + 3);
      (si.curve || []).forEach((b) => place.reserve(b.x1, b.y1, b.x2, b.y2));
    });
    tree.order.forEach((k) => {
      const gm = geom[k];
      if (gm.virtual) return;
      /* Sembolün TÜM sınır kutusu ayrılır; dik sembolde kutu dikeydir. */
      place.reserve(gm.box.x1 - 4, gm.box.y1 - 2, gm.box.x2 + 6, gm.box.y2 + 2);
    });

    /* --- Parça bilgisi: demetin ALTINDA (referanslar üstte kalır).
     * Sap gerçek bir demet parçası değildir; ölçü/damar etiketi almaz.
     * Etiket yer bulmak için uzaklaştıysa ait olduğu parçaya kılavuz
     * çizgisiyle bağlanır — teknik resimde etiket sahipsiz kalmaz. --- */
    let segAnno = '';
    let annoMaxX = 0;
    segInfo.forEach((si) => {
      const edge = si.ld.edge;
      if (si.stub || (ctx.compact && !edge?.fanoutTrunk && !si.ld.groups?.length)) return;
      const twTxt = twistLabel(si.tw, lang);
      if (edge?.fanoutLeg && !twTxt && (si.ld.sleeve === 'none' && !si.ld.groups?.length)) return;
      const lengthText = edge?.fanoutTrunk
        ? t.fanoutLead + (edge.fanoutTrunk.lengthMm != null ? ' · ' + t.fanoutLength + ' ' + edge.fanoutTrunk.lengthMm + ' mm' : '')
        : edge?.fanoutLeg ? t.fanoutLeg
        : edge && edge.unknown ? t.missingLength :
          (edge && edge.ambiguous ? t.longestWire + si.len + ' mm' :
            (si.len > 0 ? si.len + ' mm' : t.noLength));
      const groupText = (si.ld.groups || []).map((entry) => {
        const count = entry.count === si.ld.count ? '' : ' (' + entry.count + '/' + t.conductors(si.ld.count) + ')';
        if (!entry.sleeve) return entry.ref + count + ' ' + t.bundleGroup;
        return entry.ref + count + ' ' + t.sharedCover + ': ' +
          HSchema.labelIn(HSchema.SLEEVE_TYPES, entry.sleeve, lang).split(' (')[0];
      });
      const info = lengthText + ' · ' + t.conductors(si.ld.count) +
        (si.ld.sleeve && si.ld.sleeve !== 'none'
          ? ' · ' + HSchema.labelIn(HSchema.SLEEVE_TYPES, si.ld.sleeve, lang).split(' (')[0] : '') +
        (groupText.length ? ' · ' + groupText.join(' · ') : '') +
        (twTxt ? ' · ' + twTxt : '');
      const homeY = si.y + si.hw + 16;
      const b = place.near(textBox(si.x, homeY, info, 10.5, 'middle'), 1);
      const ty = b.y2 - 2;
      const labelX = (b.x1 + b.x2) / 2;
      if (Math.abs(labelX - si.x) > 8 || Math.abs(b.y1 - (homeY - 8)) > 24) {
        segAnno += '<line x1="' + n1(si.x) + '" y1="' + n1(si.y + si.hw + 2) + '" x2="' + n1(labelX) +
          '" y2="' + n1(b.y1) + '" class="as-seg-leader" />';
      }
      segAnno += '<rect x="' + n1(b.x1) + '" y="' + n1(b.y1) + '" width="' + n1(b.x2 - b.x1) +
        '" height="' + n1(b.y2 - b.y1) + '" class="as-dim-bg" />';
      /* data-len / data-draw: gerçek boy (mm) ile o parçanın ÇİZİLDİĞİ genişlik
       * (px). Etiket metni yerleştirici tarafından kaydırılabildiği için
       * koordinatından geri hesaplanamaz; çizim denetimi ve testler boy
       * sırasını (uzun parça daima daha uzun çizilir) buradan doğrular —
       * `.as-sym` üzerindeki data-rear / data-face ile aynı kalıp.
       * Saplar (stub) ve GERİ DÖNÜŞ parçaları (data-ret) sabit / kırık
       * güzergâhlıdır; yatay açıklıkları gerçek boyla orantılı değildir,
       * bu yüzden sıra garantisinin dışındadır. */
      segAnno += '<text x="' + n1((b.x1 + b.x2) / 2) + '" y="' + n1(ty) +
        '" text-anchor="middle" class="as-seg-text" data-len="' + n1(si.len || 0) +
        '" data-draw="' + n1(si.span != null ? si.span : (si.x2 - si.x1)) +
        '" data-stub="' + (si.stub ? '1' : '0') +
        '" data-ret="' + (si.ret ? '1' : '0') +
        '" data-a="' + esc(si.refA || '') + '" data-b="' + esc(si.refB || '') +
        '">' + esc(info) + '</text>';
      annoMaxX = Math.max(annoMaxX, b.x2);
    });

    /* İki satırlık etiket bloğu (referans + açıklama) tek parça yerleştirilir;
     * satırlar birbirinden kopmaz. dir: -1 yukarı, +1 aşağı arar. */
    function placeBlock(x, topY, refDes, desc, anchor, dir, refFs) {
      const fs = refFs || 15;
      /* Tam açıklama balon tablosunda ve SVG başlığında korunur. Çizim
         üstünde iki kısa satır, uzun açıklamanın görünümü küçültmesini önler. */
      const text = String(desc || '');
      const chars = Array.from(text);
      const lines = [];
      if (chars.length <= 36) {
        if (text) lines.push(text);
      } else {
        let cut = chars.slice(0, 37).join('').lastIndexOf(' ');
        if (cut < 12) cut = chars.slice(0, 36).join('').length;
        lines.push(text.slice(0, cut));
        const rest = Array.from(text.slice(cut).trimStart());
        lines.push(rest.length <= 36 ? rest.join('') : rest.slice(0, 35).join('') + '…');
      }
      const lineH = lines.length ? fs + 23 + (lines.length - 1) * 14 : fs + 4;
      const wRef = labelWidth(refDes, fs);
      const wDesc = lines.reduce((w, line) => Math.max(w, labelWidth(line, 10.5)), 0);
      const w = Math.max(wRef, wDesc) + 10;
      const shift = { start: 3, middle: w / 2, end: w - 3 }[anchor];
      const x1 = x - shift;
      const box = place.near({ x1, y1: topY, x2: x1 + w, y2: topY + lineH }, dir);
      const textX = box.x1 + shift;
      const ta = anchor === 'start' ? '' : ' text-anchor="' + anchor + '"';
      let s = '<text x="' + n1(textX) + '" y="' + n1(box.y1 + fs) + '"' + ta +
        ' class="' + (fs >= 14 ? 'as-conn-ref' : 'as-conn-ref-sm') + '">' + esc(refDes) + '</text>';
      const notes = lines.map((line, i) => '<text x="' + n1(textX) + '" y="' + n1(box.y1 + fs + 18 + i * 14) + '"' + ta +
        ' class="as-note">' + esc(line) + '</text>').join('');
      if (lines.length === 2) s += '<g><title>' + esc(text) + '</title>' + notes + '</g>';
      else s += notes;
      return { svg: s, box };
    }

    /* Çakışma araması etiketi gövdeden uzaklaştırdığında refDes'in hangi
       parçaya ait olduğu kaybolmamalı. Gövdeden kaymış bloğa ince kılavuz. */
    function refLeader(gm, block) {
      const b = block.box;
      const tx = gm.axis === 'v' ? gm.cx : gm.faceX;
      const ty = gm.axis === 'v' ? gm.faceY : gm.cy;
      const x = Math.max(b.x1, Math.min(b.x2, tx));
      const y = Math.max(b.y1, Math.min(b.y2, ty));
      if (Math.hypot(x - tx, y - ty) < 60) return '';
      return '<line class="as-ref-leader" data-ref="' + esc(gm.refDes) + '" x1="' + n1(tx) +
        '" y1="' + n1(ty) + '" x2="' + n1(x) + '" y2="' + n1(y) + '" />';
    }

    /* --- Varlıklar + referanslar + balonlar ---
     *
     * BALON KURALI (bildirilen hata: "kırmızı balonlar doğru yerlerde değiller")
     *   1) Balon, ait olduğu varlığın TAM ÜSTÜNDE / ALTINDA, sembolün yatay
     *      ortasında durur; kılavuz çizgi bu yüzden hep dik ve kısadır.
     *   2) Çizginin ucu varlığın GÖVDESİNDEDİR (yazı bloğunun kenarında değil).
     *   3) Yerleştirici balonu yalnız dik eksende kaydırır; kaydırsa bile
     *      çizgi aynı noktayı göstermeye devam eder.
     *   4) Balon dairesinin kutusu ve kılavuz çizgisinin koridoru ayrılır;
     *      böylece ne balonlar birbirine, ne de yazılar çizgiye biner. */
    function drawBalloon(gm, yy, hh, dir, no, blockBox) {
      /* Sembolün görünür ortası; dik duran sembolde de doğru noktayı gösterir. */
      const cx = gm.cx;
      const start = (d, dx) => {
        const y = d < 0
          ? Math.min(yy - hh, blockBox ? blockBox.y1 : Infinity) - 8 - 2 * BALLOON_R
          : Math.max(yy + hh, blockBox ? blockBox.y2 : -Infinity) + 8;
        return { x1: cx + dx - BALLOON_R, y1: y, x2: cx + dx + BALLOON_R, y2: y + 2 * BALLOON_R };
      };
      /* Boş yer araması: önce tercih edilen yön ve dik eksen, sonra ters yön ve
       * küçük yanal kaçışlar. Amaç, balonu gösterdiği parçaya EN YAKIN boş
       * konuma koymak; uzun kılavuz çizgileri çizimin yarısını kat eder ve
       * kullanıcının "balonlar doğru yerde değil" izlenimini doğururdu. */
      let win = null, best = Infinity;
      [dir, -dir].forEach((d) => {
        [0, -30, 30, -60, 60, -92, 92, -124, 124].forEach((dx) => {
          const p = place.probe(start(d, dx), d, 14, 18);
          const dy = Math.abs((p.box.y1 + p.box.y2) / 2 - yy);
          const score = dy + Math.abs(dx) * 0.75 + (p.free ? 0 : 1e6) + (d === dir ? 0 : 6);
          if (score < best) { best = score; win = { box: p.box, d }; }
        });
      });
      let bb = win.box;
      if (place.hits(bb)) bb = place.place(bb, win.d, 14, 18);
      else place.reserve(bb.x1, bb.y1, bb.x2, bb.y2);
      /* Kılavuz ucu: sembolün içinde, balona bakan yarıda (ISO 128: bir
       * görünüşün içinde biten kılavuz çizgisi noktayla sonlanır). */
      const tgt = { x: cx, y: yy + win.d * Math.min(Math.max(hh * 0.5, 5), 12) };
      const bx = (bb.x1 + bb.x2) / 2, by = (bb.y1 + bb.y2) / 2;
      /* Kılavuz çizgisinin koridoru da ayrılır: hiçbir yazı çizginin üstüne
       * binmesin. Eğik çizgi örneklenerek kaplanır (bkz. curveBoxes gerekçesi). */
      for (let i = 0; i < 5; i++) {
        const t1 = i / 5, t2 = (i + 1) / 5;
        const p1x = bx + (tgt.x - bx) * t1, p1y = by + (tgt.y - by) * t1;
        const p2x = bx + (tgt.x - bx) * t2, p2y = by + (tgt.y - by) * t2;
        place.reserve(Math.min(p1x, p2x) - 2.5, Math.min(p1y, p2y) - 2.5,
          Math.max(p1x, p2x) + 2.5, Math.max(p1y, p2y) + 2.5);
      }
      return '<g class="as-callout" data-ref="' + esc(gm.refDes) + '">' + balloon(bx, by, no, tgt) + '</g>';
    }

    const leaves = [];
    tree.order.forEach((k) => {
      const gm = geom[k];
      if (gm.virtual) {
        if (fanouts[k]) {
          const ref = fanouts[k].ref + ' · ' + t.fanoutLead;
          const edit = ctx.editable ? ' data-assembly-key="' + esc(k) +
            '" data-assembly-x="' + n1(gm.cx) + '" data-assembly-y="' + n1(gm.cy) + '"' : '';
          out += '<g class="as-part" data-ref="' + esc(ref) + '"' + edit + '><title>' +
            esc(ref) + '</title><circle cx="' + n1(gm.cx) + '" cy="' + n1(gm.cy) +
            '" r="7" class="as-fanout-junction" /></g>';
        }
        return;
      }
      out += gm.svg;
      const isRoot = k === tree.rootKey;
      const isLeaf = !(tree.children[k] || []).length;
      const yy = gm.cy;
      const hh = Math.max((gm.box.y2 - gm.box.y1) / 2, 18);
      const no = ctx.balloonNo++;
      /* Trunk'ın üstündeki varlıkların etiketi yukarı, altındakilerin aşağı
       * aranır; aksi halde alt daldaki bir etiket tüm çizimi tırmanıp
       * üstteki etiketlerle çakışır. */
      const dir = yy <= baseY ? -1 : 1;

      ctx.labels.push({
        no,
        refDes: gm.refDes,
        text: gm.refDes + (gm.desc ? ' — ' + gm.desc : '') +
          (kindOf(k) === 'connector' ? '  (' + HSchema.signalPins(entityOf(state, k)).length + ' pin)' : '')
      });

      if (ctx.compact) {
        if (isRoot) {
          const x = gm.faceX, y = gm.box.y1 - 12;
          const w = labelWidth(gm.refDes, 15);
          const box = place.near({ x1: x - w / 2, x2: x + w / 2, y1: y - 15, y2: y + 3 }, -1);
          anno += '<text x="' + n1((box.x1 + box.x2) / 2) + '" y="' + n1(box.y2 - 3) +
            '" text-anchor="middle" class="as-conn-ref">' + esc(gm.refDes) + '</text>';
        }
        return;
      }

      if (isLeaf && !isRoot) {
        /* Uç etiketi konektörün eşleşme yüzü tarafında kalır. */
        const blk = gm.axis === 'v'
          ? placeBlock(gm.cx, gm.faceY < gm.rearY ? gm.box.y1 - 38 : gm.box.y2 + 6,
            gm.refDes, gm.desc, 'middle', gm.faceY < gm.rearY ? -1 : 1, 15)
          : dirOf(k) === 'left' && isEndpointKind(k)
            ? placeBlock(gm.faceX - 14, yy - 13, gm.refDes, gm.desc, 'end', dir, 15)
            : placeBlock(gm.faceX + 14, yy - 13, gm.refDes, gm.desc, 'start', dir, 15);
        anno += refLeader(gm, blk) + blk.svg;
        anno += drawBalloon(gm, yy, hh, dir, no, null);
        leaves.push({ key: k, cum: xs.cum[k] || 0, known: xs.cumKnown[k] });
        return;
      }

      /* Kök: referans + ad konektörün üstünde. Hat üstü: yalnızca referans. */
      const anchor = isRoot ? 'start' : 'middle';
      const rx = isRoot ? gm.faceX : xs.x[k];
      const fs = isRoot ? 15 : 12.5;
      const topY = isRoot ? yy - hh - 46 : (dir < 0 ? yy - hh - 22 : yy + hh + 6);
      const blk = placeBlock(rx, topY, gm.refDes, isRoot ? gm.desc : '', anchor, dir, fs);
      anno += refLeader(gm, blk) + blk.svg;

      anno += drawBalloon(gm, yy, hh, dir, no, blk.box);
    });

    /* A route sum is not a face-to-face dimension. Curved branches and
       connector bodies make a conventional dimension arrow misleading. */
    let dims = '';
    let dimY = place.bottom() + 44;
    // A drawn fanout uses one shared trunk. Only recorded physical
    // segments contribute to the route totals, including unknown lengths.
    const physicalTree = g.physical && tree.order.some((key) => fanouts[key])
      ? buildTree(g.physical, tree.rootKey, {}) : null;
    const routeGraph = g.physical || g;
    const ambiguous = (physicalTree || baseTree).extra.length > 0;
    const routes = ambiguous ? [...new Map([...routeGraph.paths.values()].filter(({ keys }) =>
      keys[0] === tree.rootKey || keys.at(-1) === tree.rootKey
    ).map(({ keys, edgeKeys }) => {
      const ordered = keys[0] === tree.rootKey ? keys : keys.slice().reverse();
      const edges = edgeKeys.map(key => routeGraph.edges[key]);
      return [JSON.stringify(ordered), {
        path: ordered.map(refOfKey),
        cum: edges.reduce((sum, edge) => sum + (edge?.lengthMm || 0), 0),
        known: edges.every(edge => edge?.known)
      }];
    })).values()] : leaves.map((leaf) => {
      if (!physicalTree) return {
        path: treePath(tree, tree.rootKey, leaf.key).filter((key) => !geom[key].virtual)
          .map((key) => geom[key].refDes),
        cum: leaf.cum, known: leaf.known
      };
      const keys = treePath(physicalTree, tree.rootKey, leaf.key);
      const edges = keys.slice(1).map((key) => g.physical.edges[physicalTree.parentEdge[key]]);
      return {
        path: keys.map(refOfKey),
        cum: edges.reduce((sum, edge) => sum + edge.lengthMm, 0),
        known: edges.every((edge) => edge.known)
      };
    });
    if (routes.length) {
      dims += '<text x="' + n1(ROOT_X - 40) + '" y="' + n1(dimY) +
        '" class="as-section">' + esc(t.routeTotal) + '</text>';
      annoMaxX = Math.max(annoMaxX, ROOT_X - 40 + labelWidth(t.routeTotal, 12.6));
      dimY += 24;
    }
    if (ambiguous) {
      dims += '<text x="' + n1(ROOT_X - 40) + '" y="' + n1(dimY) +
        '" class="as-route-total">' + esc(t.routeChoice) + '</text>';
      annoMaxX = Math.max(annoMaxX, ROOT_X - 40 + labelWidth(t.routeChoice, 11));
      dimY += 21;
    }
    const routeCollator = new Intl.Collator(lang, { numeric: true });
    routes.sort((a, b) => a.cum - b.cum || routeCollator.compare(a.path.join(' → '), b.path.join(' → ')));
    routes.forEach((route) => {
      const value = route.known ? route.cum + ' mm' : t.routeUnknown;
      const text = route.path.join(' → ') + ' : ' + value;
      dims += '<text x="' + n1(ROOT_X - 40) + '" y="' + n1(dimY) +
        '" class="as-route-total">' + esc(text) + '</text>';
      annoMaxX = Math.max(annoMaxX, ROOT_X - 40 + labelWidth(text, 11));
      dimY += 21;
    });

    /* Parça etiketleri büküm bilgisiyle uzayabilir; tuvale sığmaları için
       genişlik hesabına katılır. */
    let maxX = Math.max(annoMaxX + 14, place.right() + 14);
    tree.order.forEach((k) => {
      const gm = geom[k];
      if (gm.virtual) return;
      maxX = Math.max(maxX, gm.faceX + 40);
    });

    const topY = Math.min(place.top(), baseY - lay.up) - 22;
    const diagramBox = {
      x1: place.left() - 9, y1: place.top() - 9,
      x2: place.right() + 9, y2: place.bottom() + 9
    };
    return { diagram: out + anno + segAnno, totals: dims, diagramBox, symbols, obstructed, unavailableCorridors, ambiguous,
      top: topY, bottom: dimY, minX: Math.min(ROOT_X - 60, place.left() - 20), maxX };
  }

  /* ================= Ana çizim ================= */

  const DIRECTIONS = ['left', 'right', 'up', 'down'];
  const CORRIDORS = ['upper', 'lower', 'left', 'right'];

  /* Aynı fiziksel yolu izleyen damarlar tek dal ayrıntısıdır. Uç yönünün
     değişmesi veya damar sayısının artması bu görünümü çoğaltmaz. */
  function branchDetails(state, lang) {
    const paths = new Map();
    const rootKey = HSchema.assemblyOptions(state).startKey;
    for (const wire of state.wires) {
      if (!wire.endA || !wire.endB || !HSchema.wireRouteValid(state, wire)) continue;
      const refs = HSchema.wirePathRefs(state, wire);
      if (refs.length < 2) continue;
      const keys = refs.map(keyOf);
      const reversed = keys.at(-1) < keys[0];
      const key = JSON.stringify(reversed ? keys.slice().reverse() : keys);
      if (!paths.has(key)) {
        const rank = ref => ref.kind === 'connector' ? 2 : ref.kind === 'terminal' ? 0 : 1;
        const rootAtStart = keys[0] === rootKey;
        const rootAtEnd = keys.at(-1) === rootKey;
        const preferred = rootAtEnd || (!rootAtStart && (rank(refs[0]) < rank(refs.at(-1)) ||
          (rank(refs[0]) === rank(refs.at(-1)) && reversed))) ? refs.slice().reverse() : refs;
        const labels = preferred.map((ref) => entityOf(state, keyOf(ref))?.refDes || ref.refId);
        paths.set(key, { key, label: labels.join(' → '), startKey: keyOf(preferred[0]), wireIds: [] });
      }
      paths.get(key).wireIds.push(wire.id);
    }
    const collator = new Intl.Collator(lang, { numeric: true });
    return [...paths.values()].sort((a, b) => collator.compare(a.label, b.label));
  }

  function sectionRoutes(state, lang) {
    const graph = buildGraph(state);
    const physical = graph.physical || graph;
    const coverTypes = HSchema.SLEEVE_TYPES || [];
    const nameOfCover = type => HSchema.labelIn(coverTypes, type, lang, type);
    const engineering = new Map();
    const routes = state.electricalSettings?.drc?.routes;
    for (const row of Array.isArray(routes) ? routes : []) {
      if (row?.segmentId != null) engineering.set(row.segmentId, engineering.has(row.segmentId) ? null : row);
    }
    const bySegmentKey = new Map();
    for (const segment of Array.isArray(state.segments) ? state.segments : []) {
      if (!segment) continue;
      const key = HSchema.segmentKey(segment);
      if (engineering.has(segment.id)) bySegmentKey.set(key, engineering.get(segment.id));
    }
    const positive = value => {
      const mm = typeof value === 'number' ? value : typeof value === 'string' && /^[0-9]+(?:[.,][0-9]+)?$/.test(value.trim())
        ? Number(value.trim().replace(',', '.')) : NaN;
      return Number.isFinite(mm) && mm > 0 ? mm : null;
    };
    const terminationLabels = refs => [...new Set((Array.isArray(refs) ? refs : []).flatMap(ref => {
      const entity = ref && HSchema.findEntity(state, ref.kind, ref.refId);
      if (!entity) return [];
      const pin = ref.pinId == null ? null : HSchema.findPin(state, ref.kind, ref.refId, ref.pinId);
      if (ref.pinId != null && !pin) return [];
      return [entity.refDes + (pin ? ' · ' + pin.num : '')];
    }))];
    const sections = new Map();
    const wireDetails = edge => edge.wires.map(wire => {
        const color = HSchema.wireColor(state, wire);
        return {
          id: wire.id, label: wire.label || String(wire.id),
          awg: HSchema.wireAwg(state, wire),
          colorLabel: window.HColors?.codeLabel(color) || '',
          fill: window.HColors?.hexOf(color?.base) || '#8996a2',
          stripe: window.HColors?.stripeHexOf(color) || '',
          sleeve: wire.sleeveType && wire.sleeveType !== 'none' ? nameOfCover(wire.sleeveType) : '',
          twistPerMeter: wire.twisted ? positive(wire.twistPerMeter) : null
        };
    }).sort((x, y) => String(x.id).localeCompare(String(y.id), 'en', { numeric: true }));
    const getSection = (edgeKey, a, b) => {
      if (sections.has(edgeKey)) return sections.get(edgeKey);
      const edge = physical.edges[edgeKey];
      if (!edge) return null;
      const wires = wireDetails(edge);
      const covers = [];
      if (edge.explicit && edge.sleeve !== 'none') covers.push({ ref: '', label: nameOfCover(edge.sleeve) });
      for (const entry of edge.groups || []) {
        if (entry.sleeve) covers.push({ ref: entry.ref, label: nameOfCover(entry.sleeve) });
      }
      const label = [a, b].map(key => entityOf(state, key)?.refDes || key).join(' ↔ ');
      const engineeringRow = bySegmentKey.get(edgeKey);
      const dimensions = {
        measured: positive(engineeringRow?.measured?.bendRadiusMm),
        minimum: positive(engineeringRow?.limits?.minBendRadiusMm)
      };
      const shieldPoints = terminationLabels([
        ...edge.wires.flatMap(wire => Array.isArray(wire.shieldTerminations) ? wire.shieldTerminations : []),
        ...(edge.groups || []).flatMap(entry => entry.terminations)
      ]);
      const splices = [a, b].flatMap(key => {
        const part = entityOf(state, key);
        if (kindOf(key) !== 'node' || !part || part.type !== 'splice' || !HSchema.isPhysicalNode(part)) return [];
        const connected = HSchema.wiresAtEntity(state, 'node', part.id);
        if (!connected.length) return [];
        return [{ ref: part.refDes, partNumber: part.partNumber,
          wires: connected.map(wire => wire.label || String(wire.id)) }];
      });
      const twists = twistInfo(state, edge.wires).groups.filter(group => HSchema.isTwistedGroupType(group.type))
        .map(group => ({ ref: group.refDes, members: group.wireIds.filter(id => wires.some(wire => wire.id === id)),
          perMeter: positive(group.twistPerMeter), label: HSchema.labelIn(HSchema.WIRE_GROUP_TYPES, group.type, lang, group.type) }))
        .filter(group => group.members.length > 1);
      const memberIds = new Set(wires.map(wire => wire.id));
      const branches = [a, b].flatMap(key => {
        if (kindOf(key) !== 'node' || entityOf(state, key)?.type !== 'breakout') return [];
        return (physical.adj[key] || []).filter(id => id !== edgeKey).flatMap(id => {
          const candidate = physical.edges[id];
          if (!candidate || !candidate.wires.some(wire => memberIds.has(wire.id))) return [];
          const other = candidate.a === key ? candidate.b : candidate.a;
          return [{ key: id, label: entityOf(state, other)?.refDes || other }];
        });
      });
      const section = { key: edgeKey, label, mm: edge.known && edge.explicit ? edge.lengthMm : null,
        wires, covers, dimensions, shieldPoints, splices, twists,
        branches: branches.length > 1 ? branches : [] };
      sections.set(edgeKey, section);
      return section;
    };
    const virtualTrunks = new Map();
    for (const edge of Object.values(graph.edges).filter(edge => edge.fanoutTrunk)) {
      const trunk = edge.fanoutTrunk;
      const section = {
        key: edge.id, label: trunk.ref + ' · ' + TEXT[lang === 'en' ? 'en' : 'tr'].fanoutLead,
        mm: null, sharedVirtual: true, highlightKeys: trunk.traceKeys,
        wires: wireDetails(edge),
        branches: trunk.traceKeys.map(key => {
          const leg = physical.edges[key];
          const other = leg.a === trunk.sourceKey ? leg.b : leg.a;
          return { key, label: entityOf(state, other)?.refDes || other };
        }),
        shieldPoints: terminationLabels((edge.groups || []).flatMap(entry => entry.terminations)),
        covers: (edge.groups || []).filter(entry => entry.sleeve).map(entry => ({
          ref: entry.ref, label: nameOfCover(entry.sleeve), mm: trunk.lengthMm
        }))
      };
      for (const key of trunk.traceKeys) virtualTrunks.set(key, { section, sourceKey: trunk.sourceKey });
    }
    return branchDetails(state, lang).flatMap(branch => {
      const route = physical.paths.get(branch.wireIds[0]);
      if (!route) return [];
      const order = route.keys[0] === branch.startKey;
      const path = route.edgeKeys.flatMap((key, i) => {
        const segment = getSection(key, route.keys[i], route.keys[i + 1]);
        const shared = virtualTrunks.get(key);
        if (!shared) return [segment];
        return shared.sourceKey === route.keys[i] ? [shared.section, segment] : [segment, shared.section];
      });
      if (path.some(section => !section)) return [];
      return [{ key: branch.key, label: branch.label, sections: order ? path : path.reverse() }];
    });
  }

  function layoutLocks(state) {
    const positions = HSchema.assemblyPositions(state);
    return new Set(Array.isArray(state.assemblyLayout?.lockedKeys)
      ? state.assemblyLayout.lockedKeys.filter(key => Object.hasOwn(positions, key)) : []);
  }

  function setLayoutLock(state, key, point, locked) {
    const keys = layoutLocks(state);
    if (!key || keys.has(key) === locked) return false;
    if (locked) {
      HSchema.setAssemblyPosition(state, key, point);
      if (!HSchema.assemblyPositions(state)[key]) return false;
      keys.add(key);
    } else {
      keys.delete(key);
    }
    const next = { ...state.assemblyLayout };
    if (keys.size) next.lockedKeys = [...keys].sort();
    else delete next.lockedKeys;
    state.assemblyLayout = next;
    return true;
  }

  const layoutPlans = new WeakMap();

  function layoutSignature(state) {
    return JSON.stringify([state.assemblyLayout, state.connectors, state.terminals, state.nodes,
      state.components, state.cables, state.wires, state.segments, state.wireGroups]);
  }

  function rememberLayoutPlan(state, candidate, moved, opts) {
    const plan = { svg: build(candidate, opts).svg, moved };
    layoutPlans.set(plan, { state, signature: layoutSignature(state), next: candidate.assemblyLayout });
    return plan;
  }

  function layoutPlan(state, keys, strategy, opts) {
    const candidate = { ...state };
    const positions = HSchema.assemblyPositions(state);
    const locks = layoutLocks(state);
    const scope = keys == null ? Object.keys(positions) : keys;
    if (strategy?.type === 'mirror') {
      if (!Number.isFinite(strategy.axisX) || !Array.isArray(strategy.points)) return null;
      let moved = 0;
      for (const [key, point] of strategy.points) {
        if (!scope.includes(key) || locks.has(key) || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
        const target = { x: strategy.axisX * 2 - point.x, y: point.y };
        if (Math.abs(target.x - point.x) > .01 && HSchema.setAssemblyPosition(candidate, key, target)) moved++;
      }
      if (!moved) return null;
      return rememberLayoutPlan(state, candidate, moved, opts);
    }
    const moving = scope.filter(key => Object.hasOwn(positions, key) && !locks.has(key));
    if (moving.length) {
      candidate.assemblyLayout = { ...state.assemblyLayout, positions };
      for (const key of moving) delete positions[key];
      if (!Object.keys(positions).length) delete candidate.assemblyLayout.positions;
    }
    const changedStrategy = keys == null && strategy && HSchema.setAssemblyStrategy(candidate, strategy);
    if (!moving.length && !changedStrategy) return null;
    if (candidate.assemblyLayout && !Object.keys(candidate.assemblyLayout).length) delete candidate.assemblyLayout;
    return rememberLayoutPlan(state, candidate, moving.length, opts);
  }

  function commitLayoutPlan(state, plan) {
    const prepared = layoutPlans.get(plan);
    if (!prepared || prepared.state !== state || prepared.signature !== layoutSignature(state)) return false;
    if (prepared.next) state.assemblyLayout = prepared.next;
    else delete state.assemblyLayout;
    layoutPlans.delete(plan);
    return true;
  }

  function build(state, opts) {
    const lang = opts && opts.lang === 'en' ? 'en' : 'tr';
    const t = TEXT[lang];
    const groups = assemblyGroups(state);
    const warnings = [];
    const empty = (msg) => ({
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 200" class="as-svg">' +
        '<text x="450" y="100" text-anchor="middle" class="as-empty">' + esc(msg) + '</text></svg>',
      labels: [], warnings, diagramBounds: null, startKey: '', startOptions: [], routeOptions: []
    });

    if (!state.wires.length) {
      return empty(t.empty);
    }
    const g = buildGraph(state, groups);
    if (!g.nodes.length) return empty(t.noDrawable);
    groups.forEach((entry) => {
      const key = entry.covering.fanout?.key;
      const fanout = g.fanouts?.[key];
      const overlaps = g.fanoutConflicts?.get(key);
      if (overlaps) {
        warnings.push(t.fanoutOverlap(entry.ref, overlaps.join(', ')));
      } else if (fanout) {
        if (entry.sleeve && fanout.lengthMm == null) warnings.push(t.fanoutLengthMissing(entry.ref));
      } else if (!entry.covering.keys.length) warnings.push(t.noSharedRoute(entry.ref));
      else if (entry.sleeve && entry.covering.lengthMm == null) warnings.push(t.sharedLengthMissing(entry.ref));
    });

    const ctx = {
      balloonNo: 1, labels: [], trace: Boolean(opts?.trace), editable: Boolean(opts?.editable),
      compact: Boolean(opts?.compact),
      positions: HSchema.assemblyPositions(state),
      ...HSchema.assemblyOptions(state)
    };
    const physical = g.physical || g;
    const startOptions = physical.nodes.filter((key) => kindOf(key) === 'connector')
      .map((key) => ({ key, refDes: entityOf(state, key).refDes }));
    const graphEdges = Object.values(physical.edges);
    const routeOptions = graphEdges.map((edge) => ({
      key: edge.id, from: entityOf(state, edge.a).refDes, to: entityOf(state, edge.b).refDes
    }));
    const missing = graphEdges.filter((e) => !e.lengthMm || e.unknown).length;
    const mixed = graphEdges.filter((e) => e.ambiguous).length;
    if (missing) warnings.push(t.missing(missing));
    if (mixed) warnings.push(t.mixed(mixed));
    const shownWires = new Set(graphEdges.flatMap((e) => e.wires.map((w) => w.id)));
    const omitted = state.wires.filter((w) => !shownWires.has(w.id)).length;
    if (omitted) warnings.push(t.omitted(omitted));
    const visited = {};
    let diagram = '', summaries = '';
    let cursorY = 300;
    let minTop = Infinity, maxBottom = -Infinity, maxRight = 0, minLeft = ROOT_X - 60;
    let diagramBox = null;
    let multipleRoutes = false;
    const symbolBoxes = [];
    const overlaps = new Set();
    const obstructed = new Set();
    const unavailableCorridors = new Set();

    /* Önce tüm demet ağaçları kurulur: çizim ölçeği (mm → px) sayfadaki TÜM
     * demetler için ORTAK olmalı, yoksa ayrı demetlerdeki eşit boylar farklı
     * çizilir ve yine boy mantığı bozulur. */
    const trees = [];
    while (g.nodes.some((k) => !visited[k])) {
      const pool = g.nodes.filter((k) => !visited[k]);
      const trunk = pickTrunk(state, g, pool, ctx.startKey);
      const tr = buildTree(g, trunk.root, visited);
      tr.trunk = trunk.path;               /* ana hat: gövdenin izleyeceği düğümler */
      trees.push(tr);
    }
    /* En uzun gövde kaç parçadan geçiyorsa bant ona göre kurulur: gövde sayfayı
     * ne taşırır ne de yarısını boş bırakır (bkz. bandOf). */
    let deepest = 1;
    const allLens = [];
    trees.forEach((tr) => {
      Object.keys(tr.depth).forEach((k) => { deepest = Math.max(deepest, tr.depth[k]); });
      tr.order.forEach((k) => (tr.children[k] || []).forEach((c) => allLens.push(c.edge.lengthMm)));
    });
    const lenScale = lengthScaleOf(allLens, bandOf(deepest));

    trees.forEach((tree, index) => {
      const firstLabel = ctx.labels.length;
      const firstBalloon = ctx.balloonNo;
      let res = drawTree(state, g, tree, cursorY, ctx, lenScale, lang);
      if (index > 0) {
        /* Tall disconnected branches must not intrude into the previous
           harness. Move the entire harness once, from its measured bounds. */
        const shift = maxBottom + 64 - res.diagramBox.y1;
        if (shift > 0 && !res.symbols.some((symbol) => symbol.pinned)) {
          ctx.labels.length = firstLabel;
          ctx.balloonNo = firstBalloon;
          res = drawTree(state, g, tree, cursorY + shift, ctx, lenScale, lang);
        }
        const y = res.diagramBox.y1 - 15;
        summaries += '<text x="' + n1(ROOT_X - 40) + '" y="' + n1(y) + '" class="as-section">' +
          esc(t.separate + ' ' + (index + 1)) + '</text>';
      }
      diagram += res.diagram;
      summaries += res.totals;
      multipleRoutes ||= res.ambiguous;
      const b = res.diagramBox;
      diagramBox = diagramBox ? {
        x1: Math.min(diagramBox.x1, b.x1), y1: Math.min(diagramBox.y1, b.y1),
        x2: Math.max(diagramBox.x2, b.x2), y2: Math.max(diagramBox.y2, b.y2)
      } : b;
      minTop = Math.min(minTop, res.top);
      maxBottom = Math.max(maxBottom, res.bottom);
      maxRight = Math.max(maxRight, res.maxX || 0);
      if (Object.keys(ctx.positions).length || Object.keys(ctx.directions).length || Object.keys(ctx.routes).length) {
        for (const current of res.symbols) {
          for (const previous of symbolBoxes) {
            if (!current.adjusted && !previous.adjusted) continue;
            const a = current.box;
            const b = previous.box;
            if (a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1) {
              overlaps.add(previous.ref);
              overlaps.add(current.ref);
            }
          }
          symbolBoxes.push(current);
        }
        res.obstructed.forEach((label) => obstructed.add(label));
      }
      res.unavailableCorridors.forEach((label) => unavailableCorridors.add(label));
      minLeft = Math.min(minLeft, res.minX);
      cursorY = maxBottom + TREE_GAP;
    });

    if (trees.length > 1) warnings.push(t.split(trees.length));
    if (overlaps.size) warnings.push(t.overlap([...overlaps].join(', ')));
    if (obstructed.size) warnings.push(t.obstructed([...obstructed].join(', ')));
    if (unavailableCorridors.size) warnings.push(t.corridorUnavailable([...unavailableCorridors].join(', ')));
    let out = '<g class="as-diagram-content">' + diagram + '</g>' + summaries;

    /* --- Notlar ---
     *
     * Bunlar TEKNİK RESİM NOTUDUR: numaralı, kısa, tek hükümlü. Çizimin nasıl
     * üretildiği anlatılmaz — okuyan imalatçı, yazılımın ölçek algoritmasıyla
     * değil parçanın nasıl yapılacağıyla ilgilenir. ("Ölçeksizdir; yazılı
     * ölçüler geçerlidir" resim tekniğinin yerleşik ifadesidir: çakışma
     * halinde çizimin değil ölçünün esas alınacağını söyler.)
     *
     * Numaralar sabittir ki başka belgelerden "bkz. Not 2" diye atıf yapılabilsin;
     * koşullu notlar (ekran, büküm) sona eklenir ki sabit notların numarası
     * projeden projeye kaymasın. */
    let noteY = maxBottom + 34;
    const tol = (state.meta && state.meta.lengthTolerance) ? state.meta.lengthTolerance : '';
    const notes = [
      { text: t.units(tol) }, { text: t.scale },
      { text: t.thickness }, { text: t.lengths }
    ];
    if (state.wires.some((w) => twistInfo(state, [w]).any)) {
      notes.push({ text: t.twistNote });
    }
    if (state.wires.some((w) => w.shielded)) {
      notes.push({ text: t.shieldNote, warn: true });
    }
    if (g.fanouts) notes.push({ text: t.fanoutNote });
    if (g.fanoutConflicts?.size) notes.push({ text: t.fanoutOverlapNote, warn: true });
    if (multipleRoutes) notes.push({ text: t.crossingNote });

    let noteRight = ROOT_X;
    notes.forEach((note, i) => {
      if (note.warn) {
        out += '<path d="M ' + n1(ROOT_X - 40) + ' ' + n1(noteY - 9) + ' L ' + n1(ROOT_X - 29) + ' ' + n1(noteY + 3) +
          ' L ' + n1(ROOT_X - 51) + ' ' + n1(noteY + 3) + ' Z" class="as-warn" />';
        out += '<text x="' + n1(ROOT_X - 40) + '" y="' + n1(noteY + 1) + '" text-anchor="middle" class="as-warn-text">!</text>';
      }
      /* as-doc-note: belge notu — `as-note` sınıfı varlık açıklamalarında da
       * kullanılıyor, notları ayırt edebilmek için ikinci sınıf verilir
       * (biçim aynı kalır, denetim bu sınıftan yapılır). */
      out += '<text x="' + n1(ROOT_X - 18) + '" y="' + n1(noteY + 2) + '" class="as-note as-doc-note">' +
        esc((i + 1) + '. ' + note.text) + '</text>';
      noteRight = Math.max(noteRight, ROOT_X - 18 + labelWidth((i + 1) + '. ' + note.text, 10.5));
      noteY += 17;
    });

    const top = minTop - 64;
    const height = (noteY + 20) - top;
    const left = minLeft - 24;
    const vbW = Math.max(900, Math.max(maxRight, noteRight) + 40 - left);
    out = '<text x="' + n1(left + vbW / 2) + '" y="' + n1(top + 30) + '" text-anchor="middle" class="as-title">' +
      esc(t.title) + '</text>' + out;

    return {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + n1(left) + ' ' + n1(top) + ' ' + n1(vbW) + ' ' + n1(height) +
        '" class="as-svg" role="img" aria-label="' + esc(t.aria) + '" preserveAspectRatio="xMidYMid meet">' + out + '</svg>',
      labels: ctx.labels,
      startKey: kindOf(trees[0].rootKey) === 'connector' ? trees[0].rootKey : '',
      startOptions, routeOptions, warnings, multipleRoutes,
      diagramBounds: { x: diagramBox.x1, y: diagramBox.y1,
        width: diagramBox.x2 - diagramBox.x1, height: diagramBox.y2 - diagramBox.y1 }
    };
  }

  /* ---------------- Kaplama kılavuzu ---------------- */

  /* Kılavuz, ÇİZİMDE GEÇEN kaplama sembollerini açıklar — sembol açıklaması
   * olduğu için gereklidir, ama projede hiç kullanılmayan tipleri de basmak
   * her belgeye 8 satırlık sabit bir dolgu ekliyordu. `state` verilirse liste
   * fiilen kullanılan tiplere süzülür; verilmezse (eski çağrılar, önizleme)
   * tam liste basılır ve davranış değişmez.
   *
   * "Korumasız" iki satır her hâlükârda kalır: kaplamasız parça hemen her
   * demette bulunur ve kılavuzun okuma anahtarı odur. */
  function buildCoveringGuide(state, opts) {
    const t = opts && opts.lang === 'en' ? TEXT.en : TEXT.tr;
    const all = [
      ['none', 0], ['none', 8], ['heatshrink', 9], ['convoluted', 10],
      ['braid', 10], ['emi-braid', 10], ['spiral', 8], ['tape', 9]
    ].map(([kind, width], i) => [kind, t.covers[i], width]);

    let rows = all;
    if (state && Array.isArray(state.wires)) {
      const used = {};
      state.wires.forEach((w) => { if (w && w.sleeveType) used[w.sleeveType] = true; });
      (state.segments || []).forEach((s) => { if (s && s.sleeveType) used[s.sleeveType] = true; });
      const groups = assemblyGroups(state);
      groups.forEach((entry) => {
        if (entry.sleeve && entry.covering.keys.length) used[entry.sleeve] = true;
      });
      planBundleFanouts(groups).accepted.forEach(({ entry }) => {
        if (entry.sleeve) used[entry.sleeve] = true;
      });
      rows = all.filter((r) => r[0] === 'none' || used[r[0]]);
    }
    const W = 560, rowH = 38, top = 44;
    let s = '<text x="' + (W / 2) + '" y="26" text-anchor="middle" class="as-guide-title">' + esc(t.guide) + '</text>';
    rows.forEach((row, i) => {
      const y = top + i * rowH;
      s += drawRun(40, 230, y, row[2], row[0]);
      s += '<text x="256" y="' + (y + 4) + '" class="as-guide-text">' + esc(row[1]) + '</text>';
    });
    const H = top + rows.length * rowH + 12;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H +
      '" class="as-svg" preserveAspectRatio="xMidYMid meet">' +
      '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" class="as-guide-frame" />' + s + '</svg>';
  }

  const CSS = [
    '.as-svg { width: 100%; height: 100%; display: block; font-family: Arial, sans-serif; }',
    '.as-title { font-size: 18px; font-weight: 700; fill: #14202c; letter-spacing: 0.6px; }',
    '.as-section { font-size: 12px; font-weight: 700; fill: #14202c; letter-spacing: 0.6px; }',
    /* Sembol gövdeleri */
    '.as-body { fill: #ffffff; stroke: #14202c; stroke-width: 1.3; }',
    '.as-body-line { stroke: #14202c; stroke-width: 2; fill: none; }',
    '.as-body-open { fill: none; stroke: #14202c; stroke-width: 1.6; }',
    '.as-hole { fill: #ffffff; stroke: #14202c; stroke-width: 1; }',
    '.as-detail { stroke: #14202c; stroke-width: 0.6; fill: none; }',
    '.as-strand { stroke: #14202c; stroke-width: 1; }',
    '.as-boot { fill: #dfe6ec; stroke: #14202c; stroke-width: 1.2; }',
    '.as-emi-band { fill: #9aa8b5; stroke: #14202c; stroke-width: 0.8; }',
    '.as-emi-line { stroke: #4a5b6b; stroke-width: 0.9; stroke-dasharray: 5 3; }',
    '.as-node-dot { fill: #14202c; stroke: none; }',
    '.as-shield-tie { fill: #ffffff; stroke: #14202c; stroke-width: 1.3; }',
    /* Demet gövdesi */
    '.as-wire { stroke: #14202c; stroke-width: 1.9; fill: none; stroke-linecap: round; }',
    '.as-bundle-edge { stroke: #14202c; fill: none; stroke-linecap: round; }',
    '.as-bundle-fill { stroke: #ffffff; fill: none; stroke-linecap: round; }',
    '.as-cover-line { stroke: #14202c; stroke-width: 1.1; fill: none; }',
    '.as-shared-cover-fill { stroke: #dce8ef; fill: none; stroke-linecap: butt; stroke-linejoin: round; }',
    '.as-shared-cover-scope { stroke: #346177; stroke-width: 2.2; stroke-dasharray: 6 4; fill: none; }',
    '.as-cover-rib { stroke: #58697a; stroke-width: 0.85; }',
    '.as-cover-braid { stroke: #58697a; stroke-width: 0.8; fill: none; }',
    '.as-breakout { fill: #14202c; stroke: none; }',
    '.as-fanout-junction { fill: #fff; stroke: #14202c; stroke-width: 1.8; }',
    /* Büküm sembolü: demetin açık iç dolgusu üzerinde koyu iki iplik */
    '.as-twist { stroke: #14202c; stroke-width: 1.3; fill: none; stroke-linecap: round; }',
    /* Yazılar */
    '.as-conn-ref { font-size: 15px; font-weight: 700; fill: #14202c; }',
    '.as-conn-ref-sm { font-size: 12.5px; font-weight: 700; fill: #14202c; }',
    '.as-leader { stroke: #b93a3a; stroke-width: 1; fill: none; }',
    /* Kılavuz çizgisinin ucundaki dolu nokta (ISO 128: bir görünüşün içinde
     * sonlanan kılavuz çizgisi noktayla biter) */
    '.as-leader-dot { fill: #b93a3a; stroke: none; }',
    '.as-balloon { fill: #ffffff; stroke: #b93a3a; stroke-width: 1.5; }',
    '.as-balloon-text { font-size: 13px; font-weight: 700; fill: #b93a3a; }',
    '.as-dim { stroke: #14202c; stroke-width: 0.9; }',
    '.as-dim-arrow { fill: #14202c; }',
    '.as-ext { stroke: #8a97a3; stroke-width: 0.7; stroke-dasharray: 4 3; }',
    '.as-dim-bg { fill: #ffffff; }',
    '.as-dim-text { font-size: 12.5px; fill: #14202c; font-weight: 600; }',
    '.as-seg-text { font-size: 10.5px; fill: #33465a; }',
    '.as-route-total { font-size: 11px; fill: #14202c; font-variant-numeric: tabular-nums; }',
    '.as-seg-leader { stroke: #8a97a3; stroke-width: 0.7; }',
    '.as-note { font-size: 10.5px; fill: #33465a; }',
    '.as-ref-leader { stroke: #46566a; stroke-width: 0.7; stroke-dasharray: 3 3; fill: none; }',
    '.as-warn { fill: #ffffff; stroke: #14202c; stroke-width: 1.2; }',
    '.as-warn-text { font-size: 9px; fill: #14202c; font-weight: 700; }',
    '.as-empty { font-size: 13px; fill: #8a97a3; }',
    '.as-guide-frame { fill: none; stroke: #14202c; stroke-width: 1.2; }',
    '.as-guide-title { font-size: 15px; font-weight: 700; fill: #14202c; text-decoration: underline; }',
    '.as-guide-text { font-size: 12px; fill: #14202c; letter-spacing: 0.3px; }'
  ].join('\n');

  window.HAssembly = {
    build, branchDetails, sectionRoutes, layoutLocks, setLayoutLock, layoutPlan, commitLayoutPlan,
    buildCoveringGuide, CSS, drawRun, halfWidth, twistMark, twistInfo, twistLabel,
    buildGraph, buildTree, treePath, loadSegments, layoutTree, layoutX, segmentDrawLengths,
    pickRoot, pickTrunk, chainHeight, bandOf, planReturnRoute, routePoints, layoutCrossings
  };
})();

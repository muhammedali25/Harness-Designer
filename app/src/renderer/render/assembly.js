/* Harness Designer - Harness Montaj (Assembly) Teknik Çizimi
 *
 * MODEL — demet bir AĞAÇ DEĞİL, bir GRAFTIR
 *   Konektörler, dallanma / ek / topraklama noktaları ve hat üstü elemanlar
 *   düğümdür; aralarındaki demet parçaları kenardır. `buildGraph` HER kablo
 *   için uçlarını DOĞRUDAN birleştiren bir kenar üretir — yani her kablonun
 *   kendi fiziksel parçası vardır, aynı iki uç arasındaki kablolar tek parçada
 *   toplanır. Graf çevrimli olabilir ve gerçek kablajlarda çoğu zaman öyledir.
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
 *   altındaki ayrılmış "geri dönüş şeritlerinde" iki düğümü doğrudan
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

  /* ================= Demet kalınlığı ================= */

  /* Damar sayısından yarı kalınlık. Tek damar ince kablo, çok damar kalın demet. */
  function halfWidth(count) {
    if (count <= 1) return 0;                       // tek damar: düz kablo çizgisi
    return Math.min(15, 2.6 + Math.sqrt(count) * 2.3);
  }

  /* ================= Kaplama (çorap) desenleri ================= */
  /* Hepsi yatay bir demet parçası üzerine işlenir: (x1..x2, y, hw) */

  function hatchBraid(x1, x2, y, hw) {
    const step = Math.max(7, hw * 1.1);
    let s = '';
    for (let x = x1; x < x2; x += step) {
      const xe = Math.min(x + step, x2);
      s += '<line x1="' + n1(x) + '" y1="' + n1(y - hw) + '" x2="' + n1(xe) + '" y2="' + n1(y + hw) + '" class="as-cover-braid" />';
      s += '<line x1="' + n1(x) + '" y1="' + n1(y + hw) + '" x2="' + n1(xe) + '" y2="' + n1(y - hw) + '" class="as-cover-braid" />';
    }
    return s;
  }

  function hatchConvoluted(x1, x2, y, hw) {
    let s = '';
    for (let x = x1 + 4; x < x2 - 1; x += 6) {
      s += '<line x1="' + n1(x) + '" y1="' + n1(y - hw) + '" x2="' + n1(x) + '" y2="' + n1(y + hw) + '" class="as-cover-rib" />';
    }
    return s;
  }

  function hatchSpiral(x1, x2, y, hw) {
    let s = '';
    for (let x = x1; x < x2 - 5; x += 11) {
      s += '<path d="M ' + n1(x) + ' ' + n1(y + hw) + ' Q ' + n1(x + 5.5) + ' ' + n1(y - hw * 1.5) +
        ' ' + n1(x + 11) + ' ' + n1(y + hw) + '" class="as-cover-braid" />';
    }
    return s;
  }

  function hatchTape(x1, x2, y, hw) {
    let s = '';
    for (let x = x1; x < x2; x += 13) {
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
  function twistLabel(tw) {
    if (!tw || !tw.any) return '';
    if (tw.groups.length) {
      const byType = {};
      tw.groups.forEach((g) => {
        const def = (typeof HSchema !== 'undefined' && HSchema.wireGroupType) ? HSchema.wireGroupType(g.type) : null;
        const name = def ? def.tr.split(' (')[0].toLocaleLowerCase('tr') : 'bükümlü grup';
        (byType[name] = byType[name] || []).push(g.refDes || '—');
      });
      return Object.keys(byType).map((k) => k + ' (' + byType[k].join(', ') + ')').join(' · ');
    }
    return tw.loose + ' bükümlü damar';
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

  function buildGraph(state) {
    const adj = {}, edges = {}, nodes = {};
    state.wires.forEach((w) => {
      if (!w.endA || !w.endB) return;
      const ka = keyOf(w.endA), kb = keyOf(w.endB);
      if (ka === kb) return;
      if (!entityOf(state, ka) || !entityOf(state, kb)) return;
      const id = ka < kb ? ka + '|' + kb : kb + '|' + ka;
      if (!edges[id]) {
        edges[id] = { id, a: ka < kb ? ka : kb, b: ka < kb ? kb : ka, wires: [], lengthMm: 0, sleeve: 'none' };
        (adj[ka] = adj[ka] || []).push(id);
        (adj[kb] = adj[kb] || []).push(id);
      }
      const e = edges[id];
      e.wires.push(w);
      e.lengthMm = Math.max(e.lengthMm, Number(w.lengthMm) || 0);
      if (w.sleeveType && w.sleeveType !== 'none' && e.sleeve === 'none') e.sleeve = w.sleeveType;
      nodes[ka] = true; nodes[kb] = true;
    });
    return { adj, edges, nodes: Object.keys(nodes) };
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
   * terminal) çift, (b) toplam mm'si büyük olan, (c) proje sırası tercih edilir
   * — yerleşim deterministik kalmalıdır.
   */
  const KIND_RANK = { connector: 3, terminal: 2, node: 1, component: 0 };

  /* Bir düğümden graf üzerinde genişlik-öncelikli mesafeler (adım ve mm). */
  function bfsFrom(g, start) {
    const hop = {}, mm = {}, prev = {};
    hop[start] = 0; mm[start] = 0;
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift();
      (g.adj[cur] || []).forEach((eid) => {
        const e = g.edges[eid];
        const other = e.a === cur ? e.b : e.a;
        if (hop[other] !== undefined) return;
        hop[other] = hop[cur] + 1;
        mm[other] = mm[cur] + (Number(e.lengthMm) || 0);
        prev[other] = cur;
        queue.push(other);
      });
    }
    return { hop, mm, prev };
  }

  /* { root, far, path } — ana hattın iki ucu ve aradaki düğüm dizisi. */
  function pickTrunk(state, g, candidates) {
    const list = (candidates || []).slice();
    if (!list.length) return null;
    const idx = {};
    list.forEach((k, i) => { idx[k] = i; });
    const rank = (k) => (KIND_RANK[kindOf(k)] != null ? KIND_RANK[kindOf(k)] : 0);
    const deg = (k) => (g.adj[k] || []).length;

    let best = null;
    list.forEach((u) => {
      const d = bfsFrom(g, u);
      list.forEach((v) => {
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
          seq: idx[ends[0]] * 4096 + idx[ends[1]]
        };
        const better = !best || cand.hops > best.hops ||
          (cand.hops === best.hops && (cand.bothEnds > best.bothEnds ||
            (cand.bothEnds === best.bothEnds && (cand.mm > best.mm ||
              (cand.mm === best.mm && cand.seq < best.seq)))));
        if (better) best = cand;
      });
    });
    if (!best) return { root: list[0], far: list[0], path: [list[0]] };

    const back = bfsFrom(g, best.root).prev;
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
    const extra = [];
    const queue = [rootKey];
    visited[rootKey] = true;
    children[rootKey] = [];
    depth[rootKey] = 0;

    while (queue.length) {
      const cur = queue.shift();
      order.push(cur);
      (g.adj[cur] || []).forEach((eid) => {
        const e = g.edges[eid];
        const other = e.a === cur ? e.b : e.a;
        if (visited[other]) {
          if (parentEdge[cur] !== eid && parentEdge[other] !== eid && extra.indexOf(eid) < 0) extra.push(eid);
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
    return { rootKey, children, parent, parentEdge, depth, order, extra };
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
   * her kablo için uçlarını doğrudan birleştiren bir kenar ürettiği için her
   * kablo tam olarak BİR parçaya düşer; ağaç üzerinde "yol alma" diye bir şey
   * yoktur. (Eski kod kabloları ağaç yolu boyunca geçiriyor, çevrim kapatan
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
      lengthMm: edge.lengthMm, wires: edge.wires.slice(), edge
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

  /* `trunk`: ana hat üzerindeki düğüm anahtarları; `farKey`: gövdenin sağ ucu.
   * Gövdenin ÜZERİNDE duran ara konektörler DİK sapla gösterilir (bkz. drawEntity
   * — yukarı / aşağı bakan konektör). Gövdenin uçları ve daldaki ara konektörler
   * yatay kalır: ihtiyaç yoksa sembol döndürülmez. */
  function stubTree(state, g, tree, trunk, farKey) {
    const children = {}, parent = {}, parentEdge = {}, depth = {}, order = [];
    const virtual = {};
    const stubOf = {};           /* konektör anahtarı -> arkasındaki dallanma noktası */
    const vertical = {};         /* dik sapla asılan konektörler */
    const onTrunk = trunk || {};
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
        /* Gövde üstündeki ara konektör dik durur: sap yatayda hiç yer kaplamaz,
         * konektör dallanma noktasının tam üstünde/altında oturur. Böylece hat
         * boyunca sıralanan öğeler sağa doğru sürüklenmez. */
        const dik = !!onTrunk[c.key] && c.key !== farKey;
        if (dik) vertical[c.key] = true;
        add(drawParent, vk, c.edge);      /* demet dallanma noktasına kadar gider */
        walk(c.key, vk);                  /* konektörün diğer dalları da oradan ayrılır */
        add(vk, c.key, {                  /* konektörün kendisi en sona: sapta yaprak */
          id: 'stub' + VIRT + c.key, a: vk, b: c.key, wires: [],
          lengthMm: 0, sleeve: 'none', stub: true, vertical: dik,
          drawLen: dik ? 0 : STUB + rearLenOf(state, c.key)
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
  function layoutTree(tree, baseY, onTrunk, vGeom) {
    const memo = {}, hmemo = {};
    const trunk = onTrunk || {};
    const vg = vGeom || { offset: {}, band: V_LANE };
    const isVert = (k) => !!(tree.vertical && tree.vertical[k]);
    const vOff = (k) => (vg.offset[k] != null ? vg.offset[k] : V_LANE / 2);
    /* Dal sıralaması: (1) ana hat, (2) DİK saplar — gövdeye en yakın yuvayı
     * alsınlar ki dik sap başka bir dalın şeridini kesmesin, (3) en uzun koşu,
     * (4) en çok yaprak. Sıralama kararlıdır: aynı proje → aynı çizim. */
    Object.keys(tree.children).forEach((k) => {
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

    const cum = {};
    cum[tree.rootKey] = 0;
    const x = {}, segLen = {};
    x[tree.rootKey] = rootX;
    tree.order.forEach((k) => {
      (tree.children[k] || []).forEach((c) => {
        /* Ölçü YAZILARI daima gerçek mm'dir; sıkıştırma yalnızca çizimdedir. */
        cum[c.key] = (cum[k] || 0) + (c.edge.lengthMm || 0);
        const drawn = c.edge.drawLen != null
          ? c.edge.drawLen                       /* sap: sabit boy */
          : drawnOf[c.key] + pay(k).exit + pay(c.key).entry;
        segLen[c.key] = drawn;
        x[c.key] = x[k] + drawn;
      });
    });
    return { x, segLen, cum };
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
  function symGroup(refDes, kind, geo, svg) {
    return '<g class="as-sym" data-ref="' + esc(refDes) + '" data-kind="' + esc(kind) +
      '" data-rear="' + n1(geo.rearX) + '" data-face="' + n1(geo.faceX) +
      '" data-y="' + n1(geo.cy) + '" data-axis="' + (geo.axis || 'h') +
      '" data-rear-y="' + n1(geo.rearY) + '" data-face-y="' + n1(geo.faceY) +
      '" data-box="' + n1(geo.box.x1) + ' ' + n1(geo.box.y1) + ' ' +
      n1(geo.box.x2) + ' ' + n1(geo.box.y2) + '">' + svg + '</g>';
  }

  /* Düğüm (dallanma / ek / topraklama) ve hat üstü eleman: eşleşme yüzü yoktur,
   * gerçekten çok uçlu geçiş elemanıdır. Yine de konumunu bildirir; çapraz
   * denetim "blok şemadaki her varlık çizimde var mı", "derecesi kadar dal
   * çıkıyor mu" sorularını bu bildirimle yanıtlar. */
  function partGroup(refDes, kind, inX, outX, y, box, svg) {
    return '<g class="as-part" data-ref="' + esc(refDes) + '" data-kind="' + esc(kind) +
      '" data-in="' + n1(inX) + '" data-out="' + n1(outX) + '" data-y="' + n1(y) +
      '" data-box="' + n1(box.x1) + ' ' + n1(box.y1) + ' ' + n1(box.x2) + ' ' + n1(box.y2) +
      '">' + svg + '</g>';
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
  function drawEntity(state, key, x, y, dir) {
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
        ? (e.name || e.partNumber || e.refDes)
        : (e.signal || HSchema.labelOf(HSchema.TERMINAL_TYPES, e.type));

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
          svg: symGroup(e.refDes, kind, geo, svg),
          entryX: x, exitX: x, faceX: x,
          axis: 'v', rearY, faceY, cx: x, cy: geo.cy, box,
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
            body.svg + back.svg + boot.svg),
          entryX: face, exitX: rear, faceX: face,
          axis: 'h', rearY: y, faceY: y, cx: (face + rear) / 2, cy: y, box,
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
          boot.svg + back.svg + body.svg),
        entryX: rear, exitX: rear, faceX: face,
        axis: 'h', rearY: y, faceY: y, cx: (rear + face) / 2, cy: y, box,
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
        svg: partGroup(e.refDes, kind, x - half, x + half, y, box, m.svg),
        entryX: x - half, exitX: x + half, faceX: x + half,
        axis: 'h', rearY: y, faceY: y, cx: x, cy: y, box,
        desc: kind === 'node'
          ? HSchema.labelOf(HSchema.NODE_TYPES, e.type)
          : (e.value || '') + ' ' + HSchema.labelOf(HSchema.COMPONENT_TYPES, e.type),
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
    const boxes = [];
    return {
      reserve(x1, y1, x2, y2) { boxes.push({ x1, y1, x2, y2 }); },
      hits(b) {
        return boxes.some((o) => !(b.x2 <= o.x1 || b.x1 >= o.x2 || b.y2 <= o.y1 || b.y1 >= o.y2));
      },
      /* Kutuyu tercih edilen konumdan başlayarak dir yönünde kaydırır. */
      place(b, dir, step, maxTries) {
        let t = 0;
        const s = step || 15;
        while (this.hits(b) && t < (maxTries || 14)) {
          b.y1 += dir * s; b.y2 += dir * s; t++;
        }
        boxes.push(b);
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
      bottom() { return boxes.reduce((m, o) => Math.max(m, o.y2), -Infinity); },
      top() { return boxes.reduce((m, o) => Math.min(m, o.y1), Infinity); }
    };
  }

  const textBox = (cx, cy, text, fs, anchor) => {
    const w = String(text).length * fs * 0.56 + 8;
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

  function drawTree(state, g, baseTree, baseY, ctx, lenScale) {
    /* Ana hat: demetin en uzun koşusu (bkz. pickTrunk). Çizim ağacının
     * anahtarlarına çevrilir — gövdedeki ara konektörün yerini arkasındaki
     * dallanma noktası alır. */
    const trunkKeys = baseTree.trunk && baseTree.trunk.length
      ? baseTree.trunk : null;
    const farKey = trunkKeys ? trunkKeys[trunkKeys.length - 1] : null;
    const onBase = {};
    (trunkKeys || []).forEach((k) => { onBase[k] = true; });
    /* Eşleşme yüzünden demet çıkmasın diye ara konektörler sapa alınır. */
    const tree = stubTree(state, g, baseTree, onBase, farKey);
    const onTrunk = {};
    (trunkKeys || []).forEach((k) => { onTrunk[tree.stubOf[k] || k] = true; });
    /* Parçanın hangi iki varlığı birleştirdiğini çizime yazarız; çapraz denetim
     * (blok şema ↔ montaj) bu bildirim üzerinden yapılır. */
    const refOfKey = (k) => {
      const e = entityOf(state, k);
      return e ? e.refDes : String(k);
    };
    const segAttrs = (a, b, flag) => ' data-a="' + esc(a) + '" data-b="' + esc(b) + '"' + (flag || '');

    /* Dik sapların gerçek ölçüsü: konektörün arka aksesuarı + sap demeti +
     * gövde boyu. Bant buna göre kurulur — sabit bir pay, arka aksesuarı
     * olmayan çıplak konektörlerde çizimi gereksiz yere uzatıyordu. */
    const vGeom = { offset: {}, band: 0 };
    tree.order.forEach((k) => {
      if (!(tree.vertical && tree.vertical[k])) return;
      const m = drawEntity(state, k, 0, 0, 'up');
      const rearLen = Math.abs(m.rearY);          /* 'up': rearY = +arka pay */
      const bodyLen = Math.abs(m.faceY);          /* 'up': faceY = -gövde boyu */
      const off = Math.max(rearLen + V_STUB, 58);
      vGeom.offset[k] = off;
      vGeom.band = Math.max(vGeom.band, off + bodyLen + 22);
    });
    const lay = layoutTree(tree, baseY, onTrunk, vGeom);

    /* Yönelim: gövdenin sol ucu sola, dik saptaki konektör şeridin bulunduğu
     * yöne, geri kalan her şey sağa bakar (bkz. drawEntity). */
    const dirOf = (k) => {
      if (k === tree.rootKey) return 'left';
      if (tree.vertical && tree.vertical[k]) {
        return lay.y[k] < lay.y[tree.parent[k]] ? 'up' : 'down';
      }
      return 'right';
    };
    /* Sembol payları önce ölçülür (x'ten bağımsızdırlar: sıfır noktasında
     * çizilip uçları okunur). layoutX bu payları çizim mesafesine ekler ki
     * kalın backshell'li bir konektör, parçayı görsel olarak kısaltmasın. */
    const offs = {};
    tree.order.forEach((k) => {
      if (tree.virtual[k]) { offs[k] = { entry: 0, exit: 0 }; return; }
      const m = drawEntity(state, k, 0, 0, dirOf(k));
      offs[k] = { entry: Math.max(0, -m.entryX), exit: Math.max(0, m.exitX) };
    });
    const xs = layoutX(tree, ROOT_X, offs, lenScale);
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
      geom[k] = drawEntity(state, k, xs.x[k], lay.y[k], dirOf(k));
    });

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
        const at = segAttrs(refA, refB, stub ? ' data-stub="1"' : '');

        if (c.edge.vertical) {
          /* DİK SAP: konektör dallanma noktasının tam üstünde / altında durur,
           * demet aradaki mesafeyi düz iner. Yatayda hiç yer kaplamadığı için
           * hat üstündeki öğeler sağa doğru sürüklenmez. */
          const vx = xs.x[c.key];
          const d = 'M ' + n1(vx) + ' ' + n1(py) + ' L ' + n1(vx) + ' ' + n1(q.rearY);
          out += bundleBody(d, hw, at);
          out += '<circle cx="' + n1(vx) + '" cy="' + n1(py) + '" r="' +
            n1(Math.max(3.6, hw * 0.5)) + '" class="as-breakout" />';
          segInfo.push({ x: vx, x1: vx, x2: vx, y: (py + q.rearY) / 2, hw, ld,
            len: c.edge.lengthMm, stub, tw, refA, refB, span: 0, vert: true,
            y1: Math.min(py, q.rearY), y2: Math.max(py, q.rearY) });
          return;
        }

        if (Math.abs(py - qy) < 0.5) {
          out += drawRun(x1, x2, py, hw, ld.sleeve, at);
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
          out += bundleBody(d, hw, at);
          if (flat > 6) out += drawRun(cx, x2, qy, hw, ld.sleeve, at);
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
     * KARAR: ağaç yerleşimi bozulmadan korunur, bu kenarlar gövdenin altındaki
     * ayrılmış şeritlerde iki düğümü DOĞRUDAN birleştirir. Gerekçe: (a) soldan
     * sağa okunan gövde, teknik çizimin ana avantajıdır ve çevrim yüzünden
     * feda edilemez; (b) geri dönüş hattı ayrı şeritte olduğu için hangi iki
     * düğümü birleştirdiği tek bakışta görülür; (c) böylece hiçbir kablo,
     * gerçekte izlemediği bir yoldan geçirilmiş olmaz.
     *
     * Bağlanma noktası fiziksel kurala uyar: konektör/terminalde sap sayesinde
     * ARKADAKİ dallanma noktasına (eşleşme yüzüne asla), düğüm ve hat üstü
     * elemanda serbest olan öteki uca bağlanır — diyodun ikinci ucu böylece
     * gerçekten bir yere gider. */
    const attachOf = (key) => {
      const k2 = tree.stubOf[key] || key;
      const gm = geom[k2];
      const y = lay.y[k2];
      if (gm.virtual) return { x: gm.entryX, y };
      if (k2 === tree.rootKey) return { x: gm.exitX, y };      /* kökün arkası sağdadır */
      if (isEndpointKind(k2)) return { x: gm.entryX, y };      /* arka taraf (rear) */
      return { x: gm.exitX, y };                               /* düğüm / bileşen: öteki uç */
    };

    let laneBase = baseY;
    tree.order.forEach((k) => { laneBase = Math.max(laneBase, lay.y[k]); });
    laneBase += 78;

    (tree.extra || []).forEach((eid, i) => {
      const e = g.edges[eid];
      if (!e || tree.depth[e.a] === undefined || tree.depth[e.b] === undefined) return;
      const a = attachOf(e.a), b = attachOf(e.b);
      const laneY = laneBase + i * 48;
      const ld = load[eid] || { count: e.wires.length, sleeve: e.sleeve, wires: e.wires };
      const hw = halfWidth(ld.count);
      const tw = twistInfo(state, ld.wires);
      const at = segAttrs(refOfKey(e.a), refOfKey(e.b), ' data-ret="1"');

      /* İki dikey bacak + şerit koşusu. Uçlar üst üste gelirse bacaklar
       * ayrılır ki hat kendi üstüne kapanmasın. */
      const near = Math.abs(b.x - a.x) < 26;
      const ax = a.x + (near ? -20 : 0), bx = b.x + (near ? 20 : 0);
      const dir = bx >= ax ? 1 : -1;
      const r = Math.min(13, Math.abs(bx - ax) / 2);
      const d = 'M ' + n1(a.x) + ' ' + n1(a.y) +
        ' L ' + n1(ax) + ' ' + n1(a.y + 16) +
        ' L ' + n1(ax) + ' ' + n1(laneY - r) +
        ' Q ' + n1(ax) + ' ' + n1(laneY) + ' ' + n1(ax + dir * r) + ' ' + n1(laneY) +
        ' L ' + n1(bx - dir * r) + ' ' + n1(laneY) +
        ' Q ' + n1(bx) + ' ' + n1(laneY) + ' ' + n1(bx) + ' ' + n1(laneY - r) +
        ' L ' + n1(bx) + ' ' + n1(b.y + 16) +
        ' L ' + n1(b.x) + ' ' + n1(b.y);
      out += bundleBody(d, hw, at);

      const lx1 = Math.min(ax, bx) + r, lx2 = Math.max(ax, bx) - r;
      const fn = HATCH[ld.sleeve];
      if (fn && lx2 - lx1 > 6) out += fn(lx1, lx2, laneY, hw > 0 ? hw : 3.2);
      if (tw.any && lx2 - lx1 > 6) out += twistMark(lx1, lx2, laneY, hw);
      /* Her iki uçta dallanma işareti: demet gerçekten orada ayrılıyor. */
      [a, b].forEach((p) => {
        out += '<circle cx="' + n1(p.x) + '" cy="' + n1(p.y) + '" r="' +
          n1(Math.max(3.6, hw * 0.5)) + '" class="as-breakout" />';
      });

      segInfo.push({
        x: (lx1 + lx2) / 2, x1: lx1, x2: lx2, y: laneY, hw, ld,
        len: e.lengthMm, stub: false, ret: true, tw,
        refA: refOfKey(e.a), refB: refOfKey(e.b),
        span: Math.abs(bx - ax),
        curve: [
          { x1: Math.min(ax, a.x) - hw - 3, y1: a.y, x2: Math.max(ax, a.x) + hw + 3, y2: laneY },
          { x1: Math.min(bx, b.x) - hw - 3, y1: b.y, x2: Math.max(bx, b.x) + hw + 3, y2: laneY }
        ]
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
      if (si.stub) return;
      const twTxt = twistLabel(si.tw);
      const info = si.len + ' mm · ' + si.ld.count + ' damar' +
        (si.ld.sleeve && si.ld.sleeve !== 'none'
          ? ' · ' + HSchema.labelOf(HSchema.SLEEVE_TYPES, si.ld.sleeve).split(' (')[0] : '') +
        (twTxt ? ' · ' + twTxt : '');
      const homeY = si.y + si.hw + 16;
      const b = place.place(textBox(si.x, homeY, info, 9.5, 'middle'), 1, 14, 10);
      const ty = b.y2 - 2;
      if (b.y1 - (homeY - 8) > 24) {
        segAnno += '<line x1="' + n1(si.x) + '" y1="' + n1(si.y + si.hw + 2) + '" x2="' + n1(si.x) +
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
      const lineH = desc ? fs + 15 : fs + 4;
      const wRef = String(refDes).length * fs * 0.58;
      const wDesc = desc ? String(desc).length * 5.9 : 0;
      const w = Math.max(wRef, wDesc) + 10;
      const x1 = anchor === 'start' ? x - 3 : x - w / 2;
      const box = place.place({ x1, y1: topY, x2: x1 + w, y2: topY + lineH }, dir, 16, 12);
      const mid = anchor === 'start' ? x : x;
      const ta = anchor === 'middle' ? ' text-anchor="middle"' : '';
      let s = '<text x="' + n1(mid) + '" y="' + n1(box.y1 + fs) + '"' + ta +
        ' class="' + (fs >= 14 ? 'as-conn-ref' : 'as-conn-ref-sm') + '">' + esc(refDes) + '</text>';
      if (desc) {
        s += '<text x="' + n1(mid) + '" y="' + n1(box.y1 + fs + 13) + '"' + ta +
          ' class="as-note">' + esc(desc) + '</text>';
      }
      return { svg: s, box };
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
      const bb = win.box;
      place.reserve(bb.x1, bb.y1, bb.x2, bb.y2);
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
      return balloon(bx, by, no, tgt);
    }

    const leaves = [];
    tree.order.forEach((k) => {
      const gm = geom[k];
      if (gm.virtual) return;      /* dallanma noktası ayrı bir parça değildir */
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
        text: gm.refDes + ' — ' + gm.desc +
          (kindOf(k) === 'connector' ? '  (' + HSchema.signalPins(entityOf(state, k)).length + ' pin)' : '')
      });

      if (isLeaf && !isRoot) {
        /* Uç: yatay konektörde referans + açıklama eşleşme yüzünün SAĞINDA,
         * dik duran konektörde eşleşme yüzünün ÜSTÜNDE / ALTINDA durur —
         * yazı her hâlükârda sembolün baktığı yönde kalır. */
        const blk = gm.axis === 'v'
          ? placeBlock(gm.cx, gm.faceY < gm.rearY ? gm.box.y1 - 38 : gm.box.y2 + 6,
            gm.refDes, gm.desc, 'middle', gm.faceY < gm.rearY ? -1 : 1, 15)
          : placeBlock(gm.faceX + 14, yy - 13, gm.refDes, gm.desc, 'start', dir, 15);
        anno += blk.svg;
        anno += drawBalloon(gm, yy, hh, dir, no, null);
        leaves.push({ key: k, faceX: gm.axis === 'v' ? gm.cx : gm.faceX, y: yy,
          refDes: gm.refDes, cum: xs.cum[k] || 0 });
        return;
      }

      /* Kök: referans + ad konektörün üstünde. Hat üstü: yalnızca referans. */
      const anchor = isRoot ? 'start' : 'middle';
      const rx = isRoot ? gm.faceX : xs.x[k];
      const fs = isRoot ? 15 : 12.5;
      const topY = isRoot ? yy - hh - 46 : (dir < 0 ? yy - hh - 22 : yy + hh + 6);
      const blk = placeBlock(rx, topY, gm.refDes, isRoot ? gm.desc : '', anchor, dir, fs);
      anno += blk.svg;

      anno += drawBalloon(gm, yy, hh, dir, no, blk.box);
    });

    /* --- Kökten uçlara toplam uzunluk ölçüleri (ayrı kuşak) --- */
    const rootFace = geom[tree.rootKey].faceX;
    let dims = '';
    let dimY = place.bottom() + 56;
    leaves.sort((a, b) => a.cum - b.cum);
    leaves.forEach((lf) => {
      dims += dimLine(rootFace, lf.faceX, dimY, lf.cum + ' mm', null, lf.y + 16);
      dimY += 34;
    });

    /* Parça etiketleri büküm bilgisiyle uzayabilir; tuvale sığmaları için
       genişlik hesabına katılır. */
    let maxX = annoMaxX + 14;
    tree.order.forEach((k) => {
      const gm = geom[k];
      if (gm.virtual) return;
      const isLeaf = !(tree.children[k] || []).length;
      const pad = isLeaf ? Math.max(130, (gm.desc || '').length * 5.6 + 40) : 40;
      maxX = Math.max(maxX, gm.faceX + pad);
    });

    const topY = Math.min(place.top(), baseY - lay.up) - 22;
    /* Katman sırası: ölçü kuşağı → gövde → referans/balon → parça etiketleri.
     * Ölçü uzantı çizgileri en altta kalır; demetin, sembollerin ve beyaz
     * zeminli yazıların ARKASINDAN geçer, hiçbirinin üstüne binmez. */
    return { svg: dims + out + anno + segAnno, top: topY, bottom: dimY, maxX, leaves };
  }

  /* ================= Ana çizim ================= */

  function build(state) {
    const empty = (msg) => ({
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 200" class="as-svg">' +
        '<text x="450" y="100" text-anchor="middle" class="as-empty">' + esc(msg) + '</text></svg>',
      labels: [], warnings: []
    });

    if (!state.wires.length) {
      return empty('Bağlantı tanımlanmadı — önce Blok Şema sayfasında konektör ve kablo ekleyin.');
    }
    const g = buildGraph(state);
    if (!g.nodes.length) return empty('Çizilebilir bağlantı bulunamadı.');

    const ctx = { balloonNo: 1, labels: [] };
    const warnings = [];
    const visited = {};
    let out = '';
    let cursorY = 300;
    let minTop = Infinity, maxBottom = -Infinity, maxRight = 0;
    let treeIndex = 0;

    /* Önce tüm demet ağaçları kurulur: çizim ölçeği (mm → px) sayfadaki TÜM
     * demetler için ORTAK olmalı, yoksa ayrı demetlerdeki eşit boylar farklı
     * çizilir ve yine boy mantığı bozulur. */
    const trees = [];
    while (g.nodes.some((k) => !visited[k])) {
      const pool = g.nodes.filter((k) => !visited[k]);
      const trunk = pickTrunk(state, g, pool);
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

    trees.forEach((tree) => {
      if (treeIndex > 0) {
        out += '<text x="' + n1(ROOT_X - 40) + '" y="' + n1(cursorY - 96) + '" class="as-section">' +
          'AYRI DEMET ' + (treeIndex + 1) + '</text>';
      }

      const res = drawTree(state, g, tree, cursorY, ctx, lenScale);
      out += res.svg;
      minTop = Math.min(minTop, res.top);
      maxBottom = Math.max(maxBottom, res.bottom);
      maxRight = Math.max(maxRight, res.maxX || 0);
      cursorY = res.bottom + TREE_GAP;
      treeIndex++;
    });

    if (treeIndex > 1) {
      warnings.push('Proje ' + treeIndex + ' ayrı demet içeriyor. Her biri çizimde ayrı gösterildi.');
    }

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
      { text: 'Ölçüler mm\'dir.' + (tol ? ' Tolerans ' + tol + ' mm.' : '') },
      { text: 'Ölçeksizdir; yazılı ölçüler geçerlidir.' },
      { text: 'Demet kalınlığı damar sayısına göre çizilmiştir.' }
    ];
    if (state.wires.some((w) => w.twisted)) {
      notes.push({ text: 'Örgü sembolü bükümlü damar bulunan parçaları gösterir. Grup referansı ve büküm adımı parça etiketindedir.' });
    }
    if (state.wires.some((w) => w.shielded)) {
      notes.push({
        text: 'Ekranlar, belirtilen topraklama noktasına veya backshell EMI bandına sonlandırılacaktır.',
        warn: true
      });
    }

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
      noteY += 17;
    });

    const top = Math.min(minTop, 100) - 54;
    const height = (noteY + 20) - top;
    const vbW = Math.max(900, Math.min(1800, maxRight + 60));
    out = '<text x="' + n1(vbW / 2) + '" y="' + n1(top + 30) + '" text-anchor="middle" class="as-title">' +
      'HARNESS MONTAJ ÇİZİMİ / HARNESS ASSEMBLY DRAWING</text>' + out;

    return {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ' + n1(top) + ' ' + n1(vbW) + ' ' + n1(height) +
        '" class="as-svg" preserveAspectRatio="xMidYMid meet">' + out + '</svg>',
      labels: ctx.labels,
      warnings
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
  function buildCoveringGuide(state) {
    const all = [
      ['none', 'TEK KABLO / KORUMASIZ', 0],
      ['none', 'KORUMASIZ DEMET', 8],
      ['heatshrink', 'ISIYLA DARALAN MAKARON', 9],
      ['convoluted', 'KONVOLÜT BORU', 10],
      ['braid', 'ÖRGÜ KILIF (BRAIDING)', 10],
      ['emi-braid', 'EMI EKRAN ÖRGÜSÜ', 10],
      ['spiral', 'SPİRAL SARIM', 8],
      ['tape', 'KABLO BANDI', 9]
    ];

    let rows = all;
    if (state && Array.isArray(state.wires)) {
      const used = {};
      state.wires.forEach((w) => { if (w && w.sleeveType) used[w.sleeveType] = true; });
      (state.segments || []).forEach((s) => { if (s && s.sleeve) used[s.sleeve] = true; });
      rows = all.filter((r) => r[0] === 'none' || used[r[0]]);
    }
    const W = 560, rowH = 38, top = 44;
    let s = '<text x="' + (W / 2) + '" y="26" text-anchor="middle" class="as-guide-title">KABLO / DEMET KAPLAMA KILAVUZU</text>';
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
    '.as-svg { width: 100%; height: 100%; display: block; }',
    '.as-title { font-size: 18px; font-weight: 700; fill: #14202c; text-decoration: underline; }',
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
    '.as-cover-rib { stroke: #58697a; stroke-width: 0.85; }',
    '.as-cover-braid { stroke: #58697a; stroke-width: 0.8; fill: none; }',
    '.as-breakout { fill: #14202c; stroke: none; }',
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
    '.as-seg-text { font-size: 9.5px; fill: #46566a; }',
    '.as-seg-leader { stroke: #8a97a3; stroke-width: 0.7; }',
    '.as-note { font-size: 10.5px; fill: #46566a; }',
    '.as-warn { fill: #ffffff; stroke: #14202c; stroke-width: 1.2; }',
    '.as-warn-text { font-size: 9px; fill: #14202c; font-weight: 700; }',
    '.as-empty { font-size: 13px; fill: #8a97a3; }',
    '.as-guide-frame { fill: none; stroke: #14202c; stroke-width: 1.2; }',
    '.as-guide-title { font-size: 15px; font-weight: 700; fill: #14202c; text-decoration: underline; }',
    '.as-guide-text { font-size: 12px; fill: #14202c; letter-spacing: 0.3px; }'
  ].join('\n');

  window.HAssembly = {
    build, buildCoveringGuide, CSS, drawRun, halfWidth, twistMark, twistInfo, twistLabel,
    buildGraph, buildTree, treePath, loadSegments, layoutTree, layoutX, segmentDrawLengths,
    pickRoot, pickTrunk, chainHeight, bandOf
  };
})();

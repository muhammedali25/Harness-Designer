/* Harness Designer - Blok şema editörü (SVG kanvas)
 *
 * Katman düzeni:
 *   defs      -> renk desenleri (şeritli kablolar)
 *   grid      -> kılavuz ızgara
 *   wires     -> kablolar
 *   entities  -> konektör / terminal / nokta / eleman
 *   overlay   -> çizim halindeki kablo, seçim çerçevesi (render'da silinmez)
 *
 * Görünüm dönüşümü tek bir <g id="viewport"> üzerinde tutulur; yakınlaştırma ve
 * kaydırma yalnızca bu transform'u değiştirir, yeniden çizim gerektirmez.
 */
(function () {
  const SVGNS = 'http://www.w3.org/2000/svg';

  const CONN_W = 230;
  const TITLE_H = 30;
  const PAD_TOP = 12;
  const PAD_BOTTOM = 22;
  const ROW_H = 19;
  const TERM_W = 44;
  const TERM_H = 34;
  const NODE_R = 13;
  const COMP_W = 76;
  const COMP_H = 46;

  /* Demet noktasında kablo çekme halkasının iç/dış yarıçapı. Halkanın içi
   * boştur; oradaki tıklama gövdeye (sürükleme) ulaşır. */
  const NODE_PORT_RI = NODE_R - 2;
  const NODE_PORT_RO = NODE_R + 7;

  /* Sürükleme bu eşiği (ekran pikseli) aşmadan başlamaz; böylece küçük el
   * titremeleri tıklamayı sürüklemeye çevirmez. */
  const DRAG_THRESHOLD = 5;
  /* Kement seçimi bu eşiği aşınca başlar. */
  const MARQUEE_THRESHOLD = 4;
  /* Kaydırma bittikten sonra bu süre içindeki sağ tık menü AÇMAZ (ms).
   * contextmenu, kaydırmayı bitiren mouseup'ın hemen ardından geldiği için
   * kısa bir pencere yeter; insan eli bu sürede yeni bir tıklama üretemez. */
  const CTX_AFTER_PAN_MS = 350;

  const MIN_ZOOM = 0.15;
  const MAX_ZOOM = 4;

  /* ================= Dünya sınırları =================
   *
   * Kanvasın sol ve üst kenarı eskiden SERT BİR DUVARDI: taşıma sırasında
   * koordinatlar `Math.max(0, …)` ile kırpıldığı için öğeler sıfırın soluna
   * ve üstüne hiç götürülemiyordu. Kullanıcı, ekranı kaydırıp boş alana
   * baktığında bile kutuyu oraya taşıyamıyordu.
   *
   * Blok şema dünyası artık NEGATİF koordinat kabul eder. Sınır yalnızca
   * kazara sonsuza sürükleme ve sayısal taşma içindir; pratikte duvara
   * çarpılmaz (±100 000 birim ≈ 200 000 piksellik bir tuval).
   *
   * Negatifin her yerde güvenli olduğu doğrulandı:
   *   · fitToView() sınırları Infinity/-Infinity'den başlayan min/max ile
   *     bulur, işaretten bağımsız çalışır.
   *   · drawGrid() EKRAN uzayında çizer (ızgara katmanı viewport'un dışında),
   *     dünya koordinatının işaretini hiç görmez.
   *   · Kement seçimi normRect() ile normalleştirilir.
   *   · Proje dosyası koordinatı ham sayı olarak saklar; core/schema.js ve
   *     core/migrate.js x/y üzerinde hiçbir kırpma yapmaz — negatif değerler
   *     kaydet/aç turunda birebir korunur.
   *   · Montaj çizimi, wiring diagram ve PDF blok şema koordinatını hiç
   *     okumaz; kendi yerleşimlerini baştan kurar.
   */
  const WORLD_MIN = -100000;
  const WORLD_MAX = 100000;

  function clampWorld(v) {
    return Math.min(WORLD_MAX, Math.max(WORLD_MIN, v));
  }

  let svg, viewport, defsEl, gridEl, wiresEl, entsEl, overlayEl;
  let getState, onChange, onEdit, onSelectionChange;

  let selections = [];           // [{ type, id }, …] — çoklu seçim
  let pendingFrom = null;        // { kind, refId, pinId }
  let drag = null;               // { kind, id, dx, dy, movers, moved, active }
  let marquee = null;            // { x0, y0, x1, y1, base, rect, active }
  let panning = null;            // { sx, sy, px, py }
  let panMoved = false;          // süren kaydırmada eşik aşıldı mı?
  /* Son GERÇEK kaydırmanın bittiği an. Menü kararı bu damgayla verilir; nedeni
   * için aşağıdaki CTX_AFTER_PAN_MS notuna bakınız. */
  let panEndedAt = 0;
  let layoutCache = new Map();

  const view = { zoom: 1, panX: 0, panY: 0, grid: true, snap: true, gridSize: 10 };

  /* ================= Görünüm anahtarları (alt bar) =================
   *
   * Bunlar KULLANICI GÖRÜNÜM TERCİHİDİR, proje verisi değildir: proje dosyasına
   * yazılmaz, localStorage'da tutulur (core/theme.js ile aynı kalıp).
   *
   * Varsayılanlar seçilirken kural şu oldu: bugün zaten çizilen bilgiler (parça
   * numarası, ölçü satırı, pin numarası) AÇIK gelir — anahtar onları kapatmaya
   * yarar; yeni eklenen bilgiler (kaplama, iç kimlik, uyarı rozeti, net
   * vurgusu, kesikli güzergâh) KAPALI gelir ki mevcut çizim görünümü
   * kendiliğinden değişmesin.
   */
  const VIEW_OPT_KEY = 'harness_viewopts_v1';

  /* Liste SIRASI panel düzenidir: aynı 'group' değerini taşıyanlar tek başlık
   * altında görünür (bkz. app.js buildViewMenu).
   *
   * Kanvasın sağ altındaki hızlı erişim çubuğu (app.js buildViewBar) aynı
   * listeden üretilir; ORADA yer alacak anahtarlar 'bar' sırası, 'icon' simge
   * adı ve 'key' tek harflik kısayol taşır. Çubuğa girmeyenler (Izgara,
   * Yapıştır, Ölçüler, Pin Numaraları, Netleri Vurgula, Eleman ID'leri)
   * yalnızca panelden erişilir — çubuk dokuz düğmeyi geçerse kanvası
   * kapatmaya başlıyor. Çubuk kotası doluyken yeni anahtar eklemek, eskisini
   * çıkarmayı gerektirir; ÇIKARILAN ANAHTAR SİLİNMEZ, yalnızca panele iner
   * (kısayolu da çalışmaya devam eder).
   *
   * KISAYOL HARFLERİ: tümü tek harf ve BENZERSİZ; mevcut kısayollarla
   * çakışmazlar (uygulama menüsündeki accelerator'ların hepsi Ctrl'lü ya da
   * işlev tuşu, renderer'daki çıplak tuşlar ise yalnızca Delete, Esc, F1,
   * + ve −). */
  const VIEW_OPTIONS = [
    /* Izgara ve yapıştırma eskiden araç çubuğunda ayrı iki düğmeydi; arayüzü
     * sadeleştirmek için buraya alındılar. Diğer anahtarlardan farkları,
     * çizimi değil kanvas davranışını değiştirmeleri (canvas: true). */
    {
      id: 'showGrid', tr: 'Izgarayı Göster', short: 'Izgara', group: 'Kanvas', canvas: true,
      def: true, hint: 'Kanvas arka planındaki ölçü ızgarası çizilir.'
    },
    {
      id: 'snapToGrid', tr: 'Izgaraya Yapıştır', short: 'Yapıştır', group: 'Kanvas', canvas: true,
      def: true, hint: 'Taşınan öğeler ızgara adımlarına oturur.'
    },
    /* Net vurgusu ÇUBUKTAN İNDİRİLDİ (v2.9.0'da bar: 1 idi): yalnızca fareyle
     * üstüne gelindiğinde çalıştığı için tek tıklık bir anahtara değmiyordu.
     * Özellik silinmedi — panelde ve N kısayolunda duruyor, ayrıca artık
     * SEÇİLİ öğenin netini de vurguluyor (bkz. selectionNet). */
    {
      id: 'highlightNets', tr: 'Netleri Vurgula', short: 'Net', group: 'Vurgulama',
      icon: 'net', key: 'N',
      def: false, hint: 'Seçtiğiniz kablonun, noktanın ya da konektörün netleri vurgulanır; nete dokunmayan kablolar ve kutular soluklaşır.'
    },
    {
      id: 'dashUndefinedRoutes', tr: 'Tanımsız Güzergâhları Kesikli Göster', short: 'Tanımsız',
      group: 'Kablo Gösterimi', bar: 3, icon: 'dashed', key: 'U',
      def: false, hint: 'Uzunluğu girilmemiş veya güzergâhı tanımlanmamış kablolar kesikli çizilir.'
    },
    {
      id: 'showCoverings', tr: 'Kaplamaları Göster', short: 'Kaplama', group: 'Kablo Gösterimi',
      bar: 5, icon: 'covering', key: 'C',
      def: false, hint: 'Kablo kılıfı / örgü / makaron ve ortak ekran kaplamaları kanvasta çizilir.'
    },
    {
      id: 'showPartNumbers', tr: 'Parça Numaralarını Göster', short: 'P/N', group: 'Etiketler',
      bar: 4, icon: 'partNo', key: 'P',
      def: true, hint: 'Konektör, terminal, nokta ve elemanlarda üretici parça numarası ile EHSİM stok numarası görünür.'
    },
    /* Kablo adı, ölçü satırı ve balon numarası aynı etiketin üç katmanıdır;
     * panelde de çubukta da bu sırayla dururlar (üst satır → alt satır → balon). */
    {
      id: 'showWireNames', tr: 'Kablo Adlarını Göster', short: 'Kablo Adı', group: 'Etiketler',
      bar: 1, icon: 'wireLabel', key: 'A',
      def: true, hint: 'Kablonun üstündeki ad kutusu (hesaplanan bağlantı adı) çizilir.'
    },
    {
      id: 'showLengths', tr: 'Uzunlukları Göster', short: 'Ölçü', group: 'Etiketler',
      def: true, hint: 'Kablo etiketinin altındaki uzunluk / AWG / renk satırı gösterilir. Ad kapalıyken bu satır adın yerine çıkar.'
    },
    /* Balon numarası VARSAYILAN AÇIK bırakıldı, çünkü süs değil ATIFTIR:
     * aynı sayı PDF'teki Bağlantı Listesi'nin "#" sütununda ve wiring diagram
     * balonunda da yazıyor (üçü de kablonun proje içindeki sırası). PDF'in blok
     * şema yaprağı kanvas SVG'sinin kopyasıdır; varsayılanı kapatmak, numarasız
     * bir çizimle numaralı bir liste basmak olurdu. Rahatsız eden kullanıcı tek
     * tuşla (B) kapatır, tercih localStorage'da kalıcıdır. */
    {
      id: 'showWireNumbers', tr: 'Kablo Numaralarını Göster', short: 'Numara', group: 'Etiketler',
      bar: 2, icon: 'balloonNo', key: 'B',
      def: true, hint: 'Kablo etiketinin yanındaki kırmızı balon numarası çizilir; bu sayı Bağlantı Listesi\'ndeki "#" sütunuyla aynıdır.'
    },
    {
      id: 'showPinNumbers', tr: 'Pin Numaralarını Göster', short: 'Pin', group: 'Etiketler',
      def: true, hint: 'Konektör ve eleman uçlarındaki pin numarası ile sinyal adı gösterilir.'
    },
    /* Hedef gösterimi kablaj çizimlerinin klasik "from-to" bilgisidir: pinin
     * yanında karşı ucun kısa adı yazılır. Varsayılanı KAPALI, çünkü kalabalık
     * projelerde kutuların içini doldurur. */
    {
      id: 'showDestinations', tr: 'Hedefleri Göster', short: 'Hedef', group: 'Etiketler',
      bar: 6, icon: 'destination', key: 'D',
      def: false, hint: 'Her uca bağlı kablonun karşı ucu, pinin yanında kısa biçimde yazılır (ör. → J2-5).'
    },
    /* Eleman ID'si de çubuktan indirildi: hata ayıklama / dış veri eşleştirme
     * aracı, günlük çizim işinde çevrilmiyor. Kısayolu (I) ve paneldeki yeri
     * duruyor. */
    {
      id: 'showComponentIds', tr: 'Eleman ID\'lerini Göster', short: 'ID', group: 'Etiketler',
      icon: 'hash', key: 'I',
      def: false, hint: 'Ref Des yanında öğenin iç kimliği (id) görünür — hata ayıklama ve dış veri eşleştirmesi için.'
    },
    {
      id: 'showWarnings', tr: 'Uyarıları Göster', short: 'Uyarı', group: 'Uyarılar',
      bar: 7, icon: 'warnCircle', key: 'W',
      def: false, hint: 'Kural denetiminde (DRC) bulgusu olan öğeler kanvasta uyarı rozetiyle işaretlenir.'
    }
  ];

  const VIEW_OPT_BY_ID = {};
  VIEW_OPTIONS.forEach((o) => { VIEW_OPT_BY_ID[o.id] = o; });

  /* Kanvas çubuğunun düğme sırası — 'bar' alanına göre. Sıralama burada
   * yapılır ki arayüz tarafı listeyi olduğu gibi kullanabilsin. */
  const VIEW_BAR = VIEW_OPTIONS.filter((o) => o.bar).sort((a, b) => a.bar - b.bar);

  /* Kısayol harfi -> anahtar kimliği. Aynı harf iki anahtara verilirse İLK
   * tanım kazanır; testte benzersizlik ayrıca doğrulanıyor. */
  const VIEW_KEY_BY_LETTER = {};
  VIEW_OPTIONS.forEach((o) => {
    if (o.key && !VIEW_KEY_BY_LETTER[o.key]) VIEW_KEY_BY_LETTER[o.key] = o.id;
  });

  const viewOpts = {};
  VIEW_OPTIONS.forEach((o) => { viewOpts[o.id] = !!o.def; });

  let viewOptsLoaded = false;

  /* localStorage yoksa / bozuksa varsayılanlarla devam edilir; hiçbir koşulda
   * çökmez (Electron dışı önizleme, gizli pencere, bozuk JSON). */
  function loadViewOptions() {
    if (viewOptsLoaded) return;
    viewOptsLoaded = true;
    let raw = null;
    try { raw = localStorage.getItem(VIEW_OPT_KEY); } catch (e) { raw = null; }
    if (!raw) return;
    let obj = null;
    try { obj = JSON.parse(raw); } catch (e) { obj = null; }
    if (!obj || typeof obj !== 'object') return;
    /* Yalnızca TANINAN anahtarlar okunur: eski/bilinmeyen adlar sessizce atılır. */
    Object.keys(obj).forEach((k) => {
      if (VIEW_OPT_BY_ID[k]) viewOpts[k] = !!obj[k];
    });
  }

  function saveViewOptions() {
    try { localStorage.setItem(VIEW_OPT_KEY, JSON.stringify(viewOpts)); } catch (e) { /* yoksay */ }
  }

  /* Bilinmeyen anahtar adı false döndürür — çağıran taraf çökmez. */
  function getViewOption(id) {
    loadViewOptions();
    return !!viewOpts[id];
  }

  function getViewOptions() {
    loadViewOptions();
    const out = {};
    Object.keys(viewOpts).forEach((k) => { out[k] = !!viewOpts[k]; });
    return out;
  }

  /* Bilinmeyen anahtarda hiçbir şey yapmaz ve false döner. */
  function setViewOption(id, on) {
    loadViewOptions();
    if (!VIEW_OPT_BY_ID[id]) return false;
    const next = !!on;
    if (viewOpts[id] === next) return true;
    viewOpts[id] = next;
    saveViewOptions();
    if (id === 'highlightNets' && !next) clearAllNetHighlight();
    applyCanvasViewOptions();
    render();
    notifyViewOption(id, next);
    return true;
  }

  /* Anahtar nereden çevrilirse çevrilsin (alt bardaki panel, kanvas çubuğu ya
   * da klavye kısayolu) arayüzün TÜM yüzleri aynı durumu göstermeli. Bunun
   * için tek bir olay yayınlanır; app.js dinleyip hem paneli hem çubuğu
   * tazeler. Sahte DOM'lu testlerde CustomEvent bulunmaz — sessizce atlanır. */
  function notifyViewOption(id, on) {
    try {
      if (typeof CustomEvent !== 'function' || !document || !document.dispatchEvent) return;
      document.dispatchEvent(new CustomEvent('harness:viewopt', { detail: { id: id, on: !!on } }));
    } catch (e) { /* yoksay */ }
  }

  /* Kanvas davranışı anahtarlarını görünüm durumuna uygular. Hem anahtar
   * değişince hem de açılışta (kayıtlı tercih) çağrılır. */
  function applyCanvasViewOptions() {
    loadViewOptions();
    view.grid = !!viewOpts.showGrid;
    view.snap = !!viewOpts.snapToGrid;
    /* Izgara ayrı bir katman; render() onu yeniden çizmez, drawGrid() gerekir.
     * Kanvas ölçülemiyorsa (sekme gizli) drawGrid kendi içinde çıkar. */
    if (gridEl && svg) drawGrid();
  }

  function toggleViewOption(id) {
    if (!VIEW_OPT_BY_ID[id]) return false;
    setViewOption(id, !getViewOption(id));
    return getViewOption(id);
  }

  /* Vurgulanan arama sonuçları — 'tur:id' anahtarları */
  let searchKeys = null;
  /* Fare ile vurgulanan net: { wires: Set, ends: Set } */
  let hoverNet = null;
  /* Seçimden gelen net — fare kanvastan çekilince kaybolmaz (bkz. selectionNet). */
  let pinnedNet = null;

  /* ================= Yardımcılar ================= */

  function el(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
    if (parent) parent.appendChild(e);
    return e;
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* Ekran koordinatı -> dünya koordinatı */
  function toWorld(evt) {
    const rect = svg.getBoundingClientRect();
    return {
      x: (evt.clientX - rect.left - view.panX) / view.zoom,
      y: (evt.clientY - rect.top - view.panY) / view.zoom
    };
  }

  function snapVal(v) {
    if (!view.snap) return Math.round(v);
    const g = view.gridSize || 10;
    return Math.round(v / g) * g;
  }

  /* ================= Yerleşim (layout) ================= */

  /* Kaba kutu: kenar atamasından bağımsız, yön tahmini için kullanılır. */
  function baseBox(conn) {
    const rows = Math.max(conn.pins.length, 1);
    return { width: CONN_W, height: TITLE_H + PAD_TOP + rows * ROW_H + PAD_BOTTOM };
  }

  function provisionalCenter(state, kind, obj) {
    if (kind === 'connector') {
      const b = baseBox(obj);
      return { x: obj.x + b.width / 2, y: obj.y + b.height / 2 };
    }
    if (kind === 'terminal') return { x: obj.x + TERM_W / 2, y: obj.y + TERM_H / 2 };
    if (kind === 'component') return { x: obj.x + COMP_W / 2, y: obj.y + COMP_H / 2 };
    return { x: obj.x, y: obj.y };
  }

  function endpointProvisional(state, end) {
    if (!end) return null;
    const e = HSchema.findEntity(state, end.kind, end.refId);
    return e ? provisionalCenter(state, end.kind, e) : null;
  }

  /* Konektörün pinlerini, bağlı oldukları hedefin yönüne göre kenarlara dağıtır. */
  function computeLayout(state, conn) {
    if (layoutCache.has(conn.id)) return layoutCache.get(conn.id);

    const self = provisionalCenter(state, 'connector', conn);
    const sides = { left: [], right: [], top: [], bottom: [] };

    conn.pins.forEach((p) => {
      const wires = HSchema.wiresAtPin(state, 'connector', conn.id, p.id);
      let target = null;
      if (wires.length) {
        const w = wires[0];
        const isA = w.endA.kind === 'connector' && w.endA.refId === conn.id && w.endA.pinId === p.id;
        target = endpointProvisional(state, isA ? w.endB : w.endA);
      }
      if (!target) { sides.right.push(p); return; }
      const dx = target.x - self.x;
      const dy = target.y - self.y;
      if (Math.abs(dx) >= Math.abs(dy)) sides[dx >= 0 ? 'right' : 'left'].push(p);
      else sides[dy >= 0 ? 'bottom' : 'top'].push(p);
    });

    const vRows = Math.max(sides.left.length, sides.right.length, 1);
    const height = TITLE_H + PAD_TOP + vRows * ROW_H + PAD_BOTTOM;
    const hSlots = Math.max(sides.top.length, sides.bottom.length);
    const width = Math.max(CONN_W, hSlots * 74);

    const layout = { width, height, rows: vRows, sides };
    layoutCache.set(conn.id, layout);
    return layout;
  }

  function pinPos(state, conn, pinId) {
    const L = computeLayout(state, conn);
    const s = L.sides;

    const li = s.left.findIndex((p) => p.id === pinId);
    if (li >= 0) return { x: conn.x, y: conn.y + TITLE_H + PAD_TOP + li * ROW_H + ROW_H / 2, side: 'left' };

    const ri = s.right.findIndex((p) => p.id === pinId);
    if (ri >= 0) return { x: conn.x + L.width, y: conn.y + TITLE_H + PAD_TOP + ri * ROW_H + ROW_H / 2, side: 'right' };

    const ti = s.top.findIndex((p) => p.id === pinId);
    if (ti >= 0) return { x: conn.x + (ti + 0.5) * (L.width / s.top.length), y: conn.y, side: 'top' };

    const bi = s.bottom.findIndex((p) => p.id === pinId);
    if (bi >= 0) return { x: conn.x + (bi + 0.5) * (L.width / s.bottom.length), y: conn.y + L.height, side: 'bottom' };

    return { x: conn.x, y: conn.y, side: 'left' };
  }

  function componentPinPos(comp, pinId) {
    const idx = comp.pins.findIndex((p) => p.id === pinId);
    const n = comp.pins.length;
    if (n <= 2) {
      return idx === 0
        ? { x: comp.x, y: comp.y + COMP_H / 2, side: 'left' }
        : { x: comp.x + COMP_W, y: comp.y + COMP_H / 2, side: 'right' };
    }
    /* Çok uçlu (röle vb.): sol ve sağ kolonlara böl */
    const half = Math.ceil(n / 2);
    if (idx < half) return { x: comp.x, y: comp.y + 12 + idx * 14, side: 'left' };
    return { x: comp.x + COMP_W, y: comp.y + 12 + (idx - half) * 14, side: 'right' };
  }

  function endpointPos(state, end) {
    if (!end) return { x: 0, y: 0, side: 'right' };
    const e = HSchema.findEntity(state, end.kind, end.refId);
    if (!e) return { x: 0, y: 0, side: 'right' };
    if (end.kind === 'connector') return pinPos(state, e, end.pinId);
    if (end.kind === 'component') return componentPinPos(e, end.pinId);
    if (end.kind === 'terminal') return { x: e.x, y: e.y + TERM_H / 2, side: 'left' };
    if (end.kind === 'node') return { x: e.x, y: e.y, side: 'left' };
    return { x: 0, y: 0, side: 'right' };
  }

  function normalOf(side) {
    if (side === 'left') return { nx: -1, ny: 0 };
    if (side === 'right') return { nx: 1, ny: 0 };
    if (side === 'top') return { nx: 0, ny: -1 };
    return { nx: 0, ny: 1 };
  }

  /* ================= Geometri yardımcıları ================= */

  /* Bir varlığın dünya koordinatındaki sınır kutusu. */
  function entityBox(state, kind, obj) {
    if (kind === 'connector') {
      const L = computeLayout(state, obj);
      return { x: obj.x, y: obj.y, w: L.width, h: L.height };
    }
    if (kind === 'terminal') return { x: obj.x, y: obj.y, w: TERM_W, h: TERM_H };
    if (kind === 'component') return { x: obj.x, y: obj.y, w: COMP_W, h: COMP_H };
    if (kind === 'node') return { x: obj.x - NODE_R, y: obj.y - NODE_R, w: NODE_R * 2, h: NODE_R * 2 };
    return { x: obj.x, y: obj.y, w: TERM_W, h: TERM_H };
  }

  /* Normalleştirilmiş (x,y,w,h) dikdörtgen */
  function normRect(x0, y0, x1, y1) {
    return {
      x: Math.min(x0, x1), y: Math.min(y0, y1),
      w: Math.abs(x1 - x0), h: Math.abs(y1 - y0)
    };
  }

  function rectsOverlap(a, b) {
    return a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;
  }

  function pointInRect(p, r) {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  /* İki doğru parçası kesişiyor mu? */
  function segsCross(p1, p2, p3, p4) {
    const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
    if (Math.abs(d) < 1e-9) return false;
    const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d;
    const u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }

  function segHitsRect(p1, p2, r) {
    if (pointInRect(p1, r) || pointInRect(p2, r)) return true;
    const c = [
      { x: r.x, y: r.y }, { x: r.x + r.w, y: r.y },
      { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }
    ];
    for (let i = 0; i < 4; i++) {
      if (segsCross(p1, p2, c[i], c[(i + 1) % 4])) return true;
    }
    return false;
  }

  /* Kablonun eğrisi ile drawWire aynı formülü kullanır; kement testi eğriyi
   * örnekleyip parça parça dikdörtgenle kesiştirir. */
  function wireCurve(state, w) {
    const a = endpointPos(state, w.endA);
    const b = endpointPos(state, w.endB);
    const na = normalOf(a.side);
    const nb = normalOf(b.side);
    const dist = Math.max(46, Math.hypot(b.x - a.x, b.y - a.y) * 0.38);
    return {
      a: a, b: b,
      c1: { x: a.x + na.nx * dist, y: a.y + na.ny * dist },
      c2: { x: b.x + nb.nx * dist, y: b.y + nb.ny * dist }
    };
  }

  function wireHitsRect(state, w, r) {
    const cv = wireCurve(state, w);
    let prev = null;
    for (let i = 0; i <= 24; i++) {
      const p = bezierAt(cv.a, cv.c1, cv.c2, cv.b, i / 24);
      if (pointInRect(p, r)) return true;
      if (prev && segHitsRect(prev, p, r)) return true;
      prev = p;
    }
    return false;
  }

  /* ================= Seçim / etkileşim ================= */

  /* Seçim her zaman bir dizidir. Tek öğe API'si (setSelection/getSelection)
   * bu dizinin üzerine ince bir sarmalayıcıdır ve geriye dönük çalışır. */

  function sameSel(a, b) {
    return !!a && !!b && a.type === b.type && a.id === b.id;
  }

  /* Dizi girdilerini temizler: geçersizleri atar, yinelenenleri teker. */
  function normalizeSelections(list) {
    const out = [];
    (Array.isArray(list) ? list : (list ? [list] : [])).forEach((s) => {
      if (!s || !s.type || !s.id) return;
      if (out.some((o) => sameSel(o, s))) return;
      out.push({ type: s.type, id: s.id });
    });
    return out;
  }

  /* Seçim listesini olduğu gibi kurar; değişiklik varsa geri çağrıyı tetikler. */
  function setSelections(list) {
    const next = normalizeSelections(list);
    const changed = next.length !== selections.length || next.some((s, i) => !sameSel(s, selections[i]));
    /* Başka bir şey seçildiyse açık yerinde düzenleme kapanır. Doğrudan
     * sıfırlanır, closeInline() ÇAĞRILMAZ: o da render() çağırdığı için
     * aşağıdaki render ile ikinci kez çizim yapılırdı. */
    if (inlineEdit && !next.some((s) => s.type === 'connector' && s.id === inlineEdit.connId)) {
      inlineEdit = null;
    }
    selections = next;
    if (changed && onSelectionChange) onSelectionChange(selections[0] || null);
    render();
    return selections.slice();
  }

  function getSelections() { return selections.slice(); }

  /* --- Geriye dönük tek öğe API'si --- */

  function setSelection(sel) { setSelections(sel ? [sel] : []); }

  function getSelection() { return selections[0] || null; }

  function isSelected(type, id) {
    return selections.some((s) => s.type === type && s.id === id);
  }

  /* Ctrl/Cmd ile seçime ekler ya da seçimden çıkarır. */
  function toggleSelection(type, id) {
    const found = selections.some((s) => s.type === type && s.id === id);
    if (found) setSelections(selections.filter((s) => !(s.type === type && s.id === id)));
    else setSelections(selections.concat([{ type: type, id: id }]));
  }

  /* Sürüklenmeyen öğelere (kablo, konektör gövdesi) tıklama davranışı:
   *   Ctrl/Cmd basılı -> seçime ekle/çıkar
   *   aksi halde      -> yalnızca bu öğeyi seç
   * Sürüklenebilir varlıklarda grup korunur; bkz. startDrag. */
  function selectFromEvent(evt, type, id) {
    if (evt && (evt.ctrlKey || evt.metaKey)) toggleSelection(type, id);
    else setSelections([{ type: type, id: id }]);
  }

  function selectAll() {
    const state = getState();
    const list = HSchema.placedEntities(state).map((it) => ({ type: it.kind, id: it.obj.id }));
    state.wires.forEach((w) => list.push({ type: 'wire', id: w.id }));
    return setSelections(list);
  }

  function cancelPending() {
    pendingFrom = null;
    clearOverlay();
    render();
  }

  function clearOverlay() {
    while (overlayEl && overlayEl.firstChild) overlayEl.removeChild(overlayEl.firstChild);
  }

  function isPending(kind, refId, pinId) {
    return pendingFrom && pendingFrom.kind === kind && pendingFrom.refId === refId && pendingFrom.pinId === pinId;
  }

  function onPortClick(evt, kind, refId, pinId) {
    /* Kabloyu YALNIZCA sol tuş çizer. Sağ tuş menü (ve kaydırma) tuşudur;
     * eskiden buradan da geçtiği için pine sağ tıklamak görünmeden bir kablo
     * çizimi başlatıyordu: menü kapandıktan sonra ekranda asılı kalan uç,
     * sonraki sol tıklamada istenmeyen bir kablo üretiyordu. Olay burada
     * YUTULMAZ (stopPropagation'dan önce çıkılır), çünkü svg üzerindeki
     * kaydırma ve menü dinleyicilerinin bu tıklamayı görmesi gerekir —
     * .wire-hit dinleyicisi de aynı kalıbı kullanır. */
    if (evt.button !== 0) return;
    evt.stopPropagation();
    evt.preventDefault();
    const state = getState();
    const thisEnd = { kind, refId, pinId: pinId || undefined };

    if (!pendingFrom) {
      pendingFrom = thisEnd;
      render();
      return;
    }
    const same = pendingFrom.kind === thisEnd.kind && pendingFrom.refId === thisEnd.refId && pendingFrom.pinId === thisEnd.pinId;
    if (same) { cancelPending(); return; }

    const wire = HSchema.addWire(state, { endA: pendingFrom, endB: thisEnd });
    inheritWireDefaults(state, wire);
    pendingFrom = null;
    clearOverlay();
    onChange('kablo-ekle');
    setSelection({ type: 'wire', id: wire.id });
  }

  /* Yeni kablonun ekran/büküm özelliklerini uçlardan türet. */
  function inheritWireDefaults(state, wire) {
    const a = HSchema.endpointInfo(state, wire.endA);
    const b = HSchema.endpointInfo(state, wire.endB);
    if (a.isShell || b.isShell) {
      wire.shielded = true;
      wire.cableType = 'shielded-single';
      wire.color = HColors.parse('SR');
      if (!wire.labelOverride) wire.label = '';
    }
    const nodeEnd = [wire.endA, wire.endB].find((e) => e && e.kind === 'node');
    if (nodeEnd) {
      const n = HSchema.findNode(state, nodeEnd.refId);
      if (n && n.type === 'ground') wire.color = HColors.parse('GNYE');
    }
  }

  function startDrag(evt, kind, id) {
    if (evt.button !== 0) return;
    evt.preventDefault();
    evt.stopPropagation();
    const state = getState();
    const obj = HSchema.findEntity(state, kind, id);
    if (!obj) return;

    /* Ctrl/Cmd'li tıklama seçimi değiştirir, sürükleme başlatmaz. */
    if (evt.ctrlKey || evt.metaKey) { toggleSelection(kind, id); return; }

    /* Öğe seçili değilse seçim ona indirgenir; seçiliyse çoklu seçim korunur
     * ve seçili tüm varlıklar birlikte taşınır. */
    if (!isSelected(kind, id)) setSelections([{ type: kind, id: id }]);

    const pt = toWorld(evt);
    const movers = [];
    selections.forEach((s) => {
      if (s.type === 'wire') return;
      const o = HSchema.findEntity(state, s.type, s.id);
      if (o) movers.push({ kind: s.type, id: s.id, ox: o.x, oy: o.y });
    });
    if (!movers.length) movers.push({ kind: kind, id: id, ox: obj.x, oy: obj.y });

    drag = {
      kind: kind, id: id,
      dx: pt.x - obj.x, dy: pt.y - obj.y,
      ox: obj.x, oy: obj.y,
      movers: movers,
      sx: evt.clientX, sy: evt.clientY,
      moved: false, active: false
    };
    document.addEventListener('mousemove', onDragMove);
    document.addEventListener('mouseup', onDragEnd);
  }

  function onDragMove(evt) {
    if (!drag) return;
    /* Eşik aşılmadan sürükleme başlamaz (tıklama ile ayırt etmek için). */
    if (!drag.active) {
      if (Math.hypot(evt.clientX - drag.sx, evt.clientY - drag.sy) < DRAG_THRESHOLD) return;
      drag.active = true;
    }
    const state = getState();
    const pt = toWorld(evt);
    const nx = snapVal(clampWorld(pt.x - drag.dx));
    const ny = snapVal(clampWorld(pt.y - drag.dy));

    /* Birincil öğenin ötelemesi tüm seçime aynen uygulanır; böylece gruptaki
     * göreli konumlar korunur. Grup, dünya sınırına dayandığında TOPLUCA
     * durur — sol/üst artık 0 değil WORLD_MIN'dir, yani sola ve yukarı
     * taşıma serbesttir. */
    let ddx = nx - drag.ox;
    let ddy = ny - drag.oy;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    drag.movers.forEach((m) => {
      minX = Math.min(minX, m.ox); minY = Math.min(minY, m.oy);
      maxX = Math.max(maxX, m.ox); maxY = Math.max(maxY, m.oy);
    });
    if (minX + ddx < WORLD_MIN) ddx = WORLD_MIN - minX;
    if (minY + ddy < WORLD_MIN) ddy = WORLD_MIN - minY;
    if (maxX + ddx > WORLD_MAX) ddx = WORLD_MAX - maxX;
    if (maxY + ddy > WORLD_MAX) ddy = WORLD_MAX - maxY;

    let changed = false;
    drag.movers.forEach((m) => {
      const o = HSchema.findEntity(state, m.kind, m.id);
      if (!o) return;
      const tx = m.ox + ddx;
      const ty = m.oy + ddy;
      if (o.x !== tx || o.y !== ty) changed = true;
      o.x = tx;
      o.y = ty;
    });
    if (changed) drag.moved = true;
    renderSvg();
  }

  function onDragEnd() {
    const d = drag;
    drag = null;
    document.removeEventListener('mousemove', onDragMove);
    document.removeEventListener('mouseup', onDragEnd);
    if (!d) return;
    if (d.moved) { onChange('tasi'); return; }
    /* Taşınmadan bırakıldıysa bu bir tıklamadır: çoklu seçim varken seçim
     * tıklanan öğeye indirgenir (sürükleme grubu bozulmasın diye bu iş
     * mousedown'da değil burada yapılır). */
    if (selections.length > 1) setSelections([{ type: d.kind, id: d.id }]);
  }

  /* ---- Kement (marquee) seçimi ---- */

  /* Boş alanda sol tuşla sürükleme kement seçimini başlatır. Sağ/orta tuş
   * kaydırma için ayrılmıştır ve buraya hiç gelmez. */
  function startMarquee(evt) {
    const pt = toWorld(evt);
    marquee = {
      x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y,
      base: (evt.ctrlKey || evt.metaKey) ? selections.slice() : [],
      rect: null, active: false
    };
    document.addEventListener('mousemove', onMarqueeMove);
    document.addEventListener('mouseup', onMarqueeEnd);
  }

  function marqueeRect() {
    return normRect(marquee.x0, marquee.y0, marquee.x1, marquee.y1);
  }

  function onMarqueeMove(evt) {
    if (!marquee) return;
    const pt = toWorld(evt);
    marquee.x1 = pt.x;
    marquee.y1 = pt.y;
    const r = marqueeRect();
    if (!marquee.active) {
      if (Math.max(r.w, r.h) * view.zoom < MARQUEE_THRESHOLD) return;
      marquee.active = true;
    }

    if (!marquee.rect) marquee.rect = el('rect', { class: 'marquee-rect' }, overlayEl);
    /* Çizgi kalınlığı dünya biriminde tutulur; yakınlaştırmaya bölünerek
     * ekranda her ölçekte aynı incelikte görünür. */
    marquee.rect.setAttribute('style',
      'fill: rgba(47,127,216,0.16); stroke: rgb(47,127,216); stroke-width: ' +
      (1.5 / view.zoom) + '; stroke-dasharray: ' + (5 / view.zoom) + ' ' + (3 / view.zoom) +
      '; pointer-events: none;');
    marquee.rect.setAttribute('x', r.x);
    marquee.rect.setAttribute('y', r.y);
    marquee.rect.setAttribute('width', r.w);
    marquee.rect.setAttribute('height', r.h);

    const next = marquee.base.concat(hitsInRect(r));
    const norm = normalizeSelections(next);
    const same = norm.length === selections.length && norm.every((s, i) => sameSel(s, selections[i]));
    if (!same) setSelections(norm);
  }

  /* Dikdörtgenle kesişen tüm varlık ve kablolar */
  function hitsInRect(r) {
    const state = getState();
    const out = [];
    HSchema.placedEntities(state).forEach((it) => {
      if (rectsOverlap(entityBox(state, it.kind, it.obj), r)) out.push({ type: it.kind, id: it.obj.id });
    });
    state.wires.forEach((w) => {
      if (wireHitsRect(state, w, r)) out.push({ type: 'wire', id: w.id });
    });
    return out;
  }

  function removeMarqueeRect() {
    if (marquee && marquee.rect && marquee.rect.parentNode) marquee.rect.parentNode.removeChild(marquee.rect);
  }

  function onMarqueeEnd() {
    const wasActive = marquee && marquee.active;
    removeMarqueeRect();
    const base = marquee ? marquee.base : [];
    marquee = null;
    document.removeEventListener('mousemove', onMarqueeMove);
    document.removeEventListener('mouseup', onMarqueeEnd);
    /* Sürüklenmeden bırakıldıysa bu bir "boşluğa tıklama"dır: seçimi temizle
     * (Ctrl basılıysa mevcut seçim korunur). */
    if (!wasActive) setSelections(base);
  }

  function cancelMarquee() {
    if (!marquee) return;
    removeMarqueeRect();
    const base = marquee.base;
    marquee = null;
    document.removeEventListener('mousemove', onMarqueeMove);
    document.removeEventListener('mouseup', onMarqueeEnd);
    setSelections(base);
  }

  /* ---- Kaydırma (pan) ve yakınlaştırma (zoom) ---- */

  function applyView() {
    viewport.setAttribute('transform', 'translate(' + view.panX + ',' + view.panY + ') scale(' + view.zoom + ')');
    drawGrid();
    const z = document.getElementById('zoomLabel');
    if (z) z.textContent = Math.round(view.zoom * 100) + '%';
  }

  function zoomAt(clientX, clientY, factor) {
    if (!canMeasure()) return;
    const rect = svg.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    const wx = (cx - view.panX) / view.zoom;
    const wy = (cy - view.panY) / view.zoom;
    const nz = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom * factor));
    view.panX = cx - wx * nz;
    view.panY = cy - wy * nz;
    view.zoom = nz;
    applyView();
  }

  function setZoom(z) {
    if (!canMeasure()) return;
    const rect = svg.getBoundingClientRect();
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, z / view.zoom);
  }

  /* Kanvas gizliyken (başka sekme etkinken) ölçüsü 0×0'dır; bu durumda
   * yapılan sığdırma hesabı yakınlaştırmayı alt sınıra çökertip çizimi
   * ekran dışına atar. Ölçü alınamıyorsa istek ertelenir ve sekme
   * görünür olduğunda uygulanır. */
  let pendingFit = false;

  function canMeasure() {
    const r = svg ? svg.getBoundingClientRect() : null;
    return !!(r && r.width > 20 && r.height > 20);
  }

  /* Sekme yeniden görünür olduğunda çağrılır. */
  function onShown() {
    if (pendingFit) { pendingFit = false; fitToView(); return; }
    if (pendingCenter) {
      const c = pendingCenter;
      pendingCenter = null;
      centerOn(c.box, c.minZoom);
      return;
    }
    applyView();
  }

  /* Tüm içeriği görünüme sığdırır. */
  function fitToView() {
    if (!canMeasure()) { pendingFit = true; return; }
    const state = getState();
    const items = HSchema.placedEntities(state);
    if (!items.length) { view.zoom = 1; view.panX = 40; view.panY = 40; applyView(); return; }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    items.forEach(({ kind, obj }) => {
      const b = entityBox(state, kind, obj);
      /* Konektörün altındaki aksesuar satırı kutunun dışında kalır */
      const h = b.h + (kind === 'connector' ? 26 : 0);
      minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w); maxY = Math.max(maxY, b.y + h);
    });
    const rect = svg.getBoundingClientRect();
    const pad = 60;
    const zx = (rect.width - pad * 2) / Math.max(1, maxX - minX);
    const zy = (rect.height - pad * 2) / Math.max(1, maxY - minY);
    view.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(zx, zy, 1.6)));
    view.panX = pad - minX * view.zoom + (rect.width - pad * 2 - (maxX - minX) * view.zoom) / 2;
    view.panY = pad - minY * view.zoom + (rect.height - pad * 2 - (maxY - minY) * view.zoom) / 2;
    applyView();
  }

  function drawGrid() {
    while (gridEl.firstChild) gridEl.removeChild(gridEl.firstChild);
    if (!view.grid) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const g = (view.gridSize || 10) * view.zoom;
    const step = g < 8 ? g * 5 : g;
    if (step < 6) return;
    const majorEvery = 5;
    const x0 = view.panX % (step * majorEvery);
    const y0 = view.panY % (step * majorEvery);
    let d = '', dm = '';
    for (let i = -majorEvery; x0 + i * step < rect.width; i++) {
      const x = x0 + i * step;
      if (i % majorEvery === 0) dm += 'M ' + x + ' 0 V ' + rect.height + ' ';
      else d += 'M ' + x + ' 0 V ' + rect.height + ' ';
    }
    for (let i = -majorEvery; y0 + i * step < rect.height; i++) {
      const y = y0 + i * step;
      if (i % majorEvery === 0) dm += 'M 0 ' + y + ' H ' + rect.width + ' ';
      else d += 'M 0 ' + y + ' H ' + rect.width + ' ';
    }
    el('path', { d: d, class: 'grid-minor' }, gridEl);
    el('path', { d: dm, class: 'grid-major' }, gridEl);
  }

  /* ================= Çizim ================= */

  /* Parça numarası + EHSİM stok numarası (ikisi de olmayabilir).
   * ehsimStockNo alanı yeni eklendi; eski projelerde tanımsızdır. */
  function partBits(obj) {
    if (!obj || !getViewOption('showPartNumbers')) return [];
    const out = [];
    if (obj.partNumber) out.push(String(obj.partNumber));
    if (obj.ehsimStockNo) out.push('EHSİM ' + String(obj.ehsimStockNo));
    return out;
  }

  /* Ref Des yanında görünen iç kimlik (anahtar kapalıysa boş). */
  function idSuffix(obj) {
    return (obj && getViewOption('showComponentIds')) ? ('  [' + obj.id + ']') : '';
  }

  /* ================= Hedef (destination) etiketleri =================
   *
   * Kablaj çizimlerinin klasik "from-to" gösterimi: bir ucun yanında, oraya
   * bağlı kablonun KARŞI UCU kısaca yazılır (ör. "→ J2-5"). Boşta uçlarda
   * hiçbir şey yazılmaz — boş satır bilgi taşımaz, yalnızca kutuyu doldurur.
   *
   * Etiket metni BURADA ÜRETİLMEZ: HSchema.endpointInfo() zaten her uç için
   * kısa gösterim (refDes-pin) veriyor ve wiring diagram, BOM, kıvırma
   * çizelgesi de onu kullanıyor. İkinci bir etiket mantığı yazmak, aynı ucun
   * iki sayfada farklı adla görünmesi demek olurdu.
   *
   * ÇOKLU BAĞLANTI KARARI: bir uçta birden çok kablo olabilir (özellikle ek
   * noktaları ve şase terminalleri). En fazla İKİ hedef yazılır; üç ve
   * üzerinde satır kutudan taşıp okunmaz hale geldiği için "→ N uç"
   * özetine düşülür. Sayı, kaç kablonun orada birleştiğini yine de söyler;
   * ayrıntı zaten denetçide ve wiring diagram'da duruyor.
   */
  const DEST_MAX = 12;          /* tek bir hedef adının azami karakteri */

  function destShorten(v) {
    const s = String(v == null ? '' : v);
    return s.length > DEST_MAX ? (s.slice(0, DEST_MAX - 1) + '…') : s;
  }

  /* Kablonun "benim olmayan" ucu. Uç kimliği eksikse undefined döner. */
  function otherEndOf(w, kind, refId, pinId) {
    if (!w) return null;
    const mineIsA = !!(w.endA && w.endA.kind === kind && w.endA.refId === refId &&
      (pinId === undefined || w.endA.pinId === pinId));
    return mineIsA ? w.endB : w.endA;
  }

  /* Bozuk / eksik uç referansı çökertmez: okunamayan uç sessizce atlanır. */
  function destinationText(state, kind, refId, pinId) {
    if (!getViewOption('showDestinations')) return '';
    let list = null;
    try {
      list = (pinId === undefined)
        ? HSchema.wiresAtEntity(state, kind, refId)
        : HSchema.wiresAtPin(state, kind, refId, pinId);
    } catch (e) { list = null; }
    if (!list || !list.length) return '';

    const parts = [];
    for (let i = 0; i < list.length && parts.length < 2; i++) {
      const other = otherEndOf(list[i], kind, refId, pinId);
      if (!other || !other.kind) continue;
      let info = null;
      try { info = HSchema.endpointInfo(state, other); } catch (e) { info = null; }
      const s = info && (info.short || info.label);
      if (s && s !== '?') parts.push(destShorten(s));
    }
    if (!parts.length) return '';
    if (list.length > 2) return '→ ' + list.length + ' uç';
    return '→ ' + parts.join(', ');
  }

  /* ================= Kanvas üstü düzenleme =================
   *
   * Konektörü değiştirmek için denetçi paneline gitmek zorunda kalmamak
   * içindir: seçili konektörün ÜSTÜNDE yüzen küçük bir şerit (cinsiyet
   * rozeti + `−  N  +` pin sayacı) ve kutunun kendisinde yerinde (inline)
   * metin düzenleme.
   *
   * NEDEN YALNIZCA SEÇİLİYKEN: bu denetimler her konektörde sürekli dursaydı
   * on beş konektörlük bir şemada otuz düğme birden görünür, çizimin kendisi
   * okunmaz olurdu. Seçim zaten "şu an bununla ilgileniyorum" demektir.
   *
   * NEDEN KARAR MANTIĞI BURADA DEĞİL: pin sayısı sınırları ve bir değişimin
   * neye mal olacağı core/connectorfit.js'in, uygulama ise core/schema.js'in
   * işidir. Burası yalnızca SORAR, GÖSTERİR ve ONAY ALIR. Aynı kuralın iki
   * yerde yazılması, denetçi ile kanvasın farklı davranmasıyla biterdi.
   *
   * MODÜL YOKKEN: HConnectorFit paralel geliştirilmektedir. Yokluğunda kanvas
   * ÇALIŞMAYA DEVAM ETMELİ, yalnızca yeni denetimler görünmemelidir; bu yüzden
   * her giriş noktasında varlık denetimi vardır (canEditPinCount).
   */

  const STRIP_H = 18;          /* yüzen şeridin yüksekliği */
  const STRIP_GAP = 6;         /* kutunun üst kenarıyla şerit arasındaki boşluk */
  const PC_BTN_W = 18;         /* −/+ düğme genişliği */
  const PC_VAL_W = 34;         /* sayı alanının genişliği */
  const GENDER_W = 58;

  /* Açık yerinde düzenleme: { connId, field:'refDes'|'signal'|'num', pinId }
   * ÇİZİM DURUMUNUN PARÇASIDIR, DOM'un değil: her render bunu yeniden çizer.
   * Alternatif (DOM'da tutup render'ı atlatmak) denenmedi — Tab ile sonraki
   * pine geçmek yeniden çizim gerektiriyor, kaçırılan tek bir render kutuyla
   * kutunun üstündeki alanı birbirinden koparırdı. */
  let inlineEdit = null;

  function libEntryOf(conn) {
    if (!window.HLibrary || !conn || !conn.libraryId) return null;
    try { return HLibrary.findById(conn.libraryId); } catch (e) { return null; }
  }

  /* Pin sayacı yalnızca HER İKİ taraf da hazırsa çizilir: kararı veren
   * connectorfit ve işi yapan schema.setPinCount. Yalnız biri varken sayaç
   * göstermek, basınca hiçbir şey olmayan bir düğme demekti. */
  function canEditPinCount() {
    return !!(window.HConnectorFit
      && typeof HConnectorFit.pinCountLimits === 'function'
      && typeof HConnectorFit.pinCountChange === 'function'
      && window.HSchema && typeof HSchema.setPinCount === 'function');
  }

  function pinLimitsOf(conn) {
    const def = { min: 1, max: 256, step: 1, snap: null, fixed: false, reason: '' };
    if (!canEditPinCount()) return def;
    let r = null;
    try { r = HConnectorFit.pinCountLimits(conn, libEntryOf(conn)); } catch (e) { r = null; }
    return Object.assign(def, r || {});
  }

  function clampPin(v, lim) {
    const n = Math.round(Number(v) || 0);
    return Math.max(lim.min || 1, Math.min(lim.max || 256, n));
  }

  /* Bir adımın hedefi.
   *
   * SNAP DİZİSİ NASIL SUNULUYOR — SHIFT + TIK
   *   D-Sub 9/15/25/37 gibi ailelerde ara sayı diye bir şey yoktur; sayacı
   *   birer birer yirmi kez tıklatmak anlamsız. Üç seçenek tartıldı:
   *     (a) sayıya tıklayınca açılan standart-sayı listesi — kanvasta üçüncü
   *         bir açılır katman demekti, sağ tık menüsüyle çakışırdı;
   *     (b) sayacı doğrudan standart sayılara kilitlemek — kütüphane dışı,
   *         elle kurulmuş konektörlerde ara değerleri imkânsız kılardı;
   *     (c) SHIFT + tık standart sayıya atlar, düz tık birer birer ilerler.
   *   (c) seçildi: varsayılan davranışı hiç değiştirmiyor, öğrenilmesi
   *   gereken tek şey ipucu balonunda zaten yazıyor ve Shift, arayüzlerde
   *   "kaba adım" için tanıdık değiştiricidir. */
  function nextPinCount(cur, dir, lim, jump) {
    const snap = Array.isArray(lim.snap) ? lim.snap.slice().sort((a, b) => a - b) : null;
    if (jump && snap && snap.length) {
      const hit = dir > 0
        ? snap.find((v) => v > cur)
        : snap.slice().reverse().find((v) => v < cur);
      return hit == null ? cur : hit;       /* o yönde standart sayı kalmadı */
    }
    return cur + dir * Math.max(1, lim.step || 1);
  }

  /* Kaybedilecek pinin kullanıcıya gösterilecek adı. connectorfit'in ne
   * döndüreceği (pin nesnesi mi, kimlik mi) sözleşmede sabit değil; okuyan
   * taraf savunmacı olmalı. */
  function pinLostLabel(x) {
    if (x == null) return '?';
    if (typeof x === 'string' || typeof x === 'number') return String(x);
    const num = x.num != null ? x.num : (x.pinNum != null ? x.pinNum : x.id);
    const sig = x.signal || x.name || '';
    return String(num) + (sig ? ' — ' + sig : '');
  }

  /* Onay penceresi yoksa (test ortamı, kısıtlı kabuk) İŞLEM YAPILMAZ:
   * kablosu olan pini sessizce silmektense hiç silmemek doğrudur. */
  function askConfirm(msg) {
    if (typeof window.confirm !== 'function') return false;
    return window.confirm(msg);
  }

  /* clearedFields girdileri [{ key, tr, value }] biçimindedir; yalnızca
   * insan okunur adı gösterilir. Eski / sade biçimler (düz dize) de kabul
   * edilir — okuyan taraf savunmacı olmalı. */
  function clearedLabels(list) {
    return (Array.isArray(list) ? list : [])
      .map((f) => (f && f.tr) || (f && f.key) || (f == null ? '' : String(f)))
      .filter(Boolean);
  }

  function applyPinCount(conn, next) {
    if (!canEditPinCount() || !conn) return false;
    const state = getState();
    const cur = HSchema.signalPins(conn).length;
    if (next === cur) return false;

    const entry = libEntryOf(conn);
    let chk = null;
    /* DÖRDÜNCÜ ARGÜMAN ZORUNLU. connectorfit kablolu pinleri ancak proje
     * durumunu görebilirse sayar (resolveState); state verilmezse wiredLost
     * BOŞ döner ve kablolu pin onay sorulmadan silinirdi — sessiz veri
     * kaybının tam da kaçınılmak istenen hâli. */
    try { chk = HConnectorFit.pinCountChange(conn, next, entry, { state: state }); } catch (e) { chk = null; }
    if (!chk) { toast('Pin sayısı değiştirilemedi (uyum modülü yanıt vermedi).', 'warn'); return false; }
    if (chk.allowed === false) {
      toast(chk.warning || 'Bu konektörde pin sayısı değiştirilemiyor.', 'warn');
      return false;
    }

    const wired = Array.isArray(chk.wiredLost) ? chk.wiredLost : [];
    const cleared = clearedLabels(chk.clearedFields);

    /* KABLOSU OLAN PİN SESSİZCE SİLİNMEZ. Kaç kablo koptuğunu ve hangi
     * pinlerin gittiğini kullanıcı ONAYDAN ÖNCE görmelidir; geri alınabilir
     * olması yeterli değil, şaşırtmamalı (bkz. "Aynı Adı Yay" ile aynı ilke).
     *
     * Uyarı CÜMLESİ modülden gelir (chk.warning) — aynı işlem denetçiden
     * yapıldığında kullanıcı farklı bir metin okumamalı. Pin listesi ise
     * buraya özgüdür: onay kutusunda tek tek görülmesi gerekir. */
    if (wired.length) {
      const shown = wired.slice(0, 8).map((x) => '  · ' + pinLostLabel(x)).join('\n');
      const ok = askConfirm(
        (chk.warning || (conn.refDes + ': pin sayısı ' + cur + ' → ' + next)) +
        '\n\nKablosu olan ve silinecek pinler:\n' + shown +
        (wired.length > 8 ? '\n  … (+' + (wired.length - 8) + ')' : '') +
        (cleared.length ? '\n\nAyrıca temizlenecek alanlar: ' + cleared.join(', ') : '') +
        '\n\nDevam edilsin mi?');
      if (!ok) { toast('Pin sayısı değiştirilmedi.'); return false; }
    }

    /* wires yalnızca ONAY ALINDIYSA 'delete' olur. Verilmediğinde şema kendi
     * kapısını kurar (needsConfirm) — iki katmanlı koruma bilerek bırakıldı:
     * buradaki denetim atlanırsa bile kablo sessizce silinmez. */
    const res = HSchema.setPinCount(state, conn, next, {
      entry: entry,
      detach: chk.detach,
      wires: wired.length ? 'delete' : undefined
    });
    if (!res || !res.ok) {
      toast((res && res.warning) || 'Pin sayısı değiştirilemedi.', 'warn');
      return false;
    }
    if (!res.changed) return false;

    /* onChange BİR KEZ: pin sayısı ve kopan bağın temizlediği alanlar tek
     * geri alma adımında toplanmalı (bkz. schema.setPinCount "GERİ ALMA"). */
    onChange('pin-sayisi');

    /* Sonuç, onay penceresi görmeyen yolda da söylenir (kablosuz pin silme). */
    const removed = Array.isArray(res.removedWires) ? res.removedWires : [];
    const resCleared = clearedLabels(res.clearedFields);
    const bits = [conn.refDes + ' → ' + HSchema.signalPins(conn).length + ' pin'];
    if (removed.length) bits.push(removed.length + ' kablo silindi');
    if (res.detached && resCleared.length) bits.push('temizlenen: ' + resCleared.join(', '));
    toast(bits.join(' · '), (removed.length || res.detached) ? 'warn' : null);
    return true;
  }

  /* ---- Cinsiyet rozeti ---- */

  const GENDER_SHORT = { pin: 'Pin', socket: 'Soket', herm: 'Herm' };

  function genderKey(conn) {
    const id = conn && conn.gender;
    return GENDER_SHORT[id] ? id : 'pin';
  }

  /* Tek tıkla sıradaki cinsiyete geçer. Üç değer olduğu için açılır liste
   * yerine döngü seçildi: iki tıkla en uzak değere ulaşılıyor ve kanvasta
   * yeni bir menü katmanı açılmıyor. */
  function cycleGender(conn) {
    const ids = HSchema.GENDERS.map((x) => x.id);
    const i = ids.indexOf(conn.gender);
    conn.gender = ids[(i < 0 ? 0 : i + 1) % ids.length];
    /* Denetçideki "Cinsiyet" alanıyla AYNI yan etki (ui/inspector.js): kontak
     * tipi de döner. İki giriş yolunun farklı sonuç vermesi, kanvastan
     * yapılan düzenlemeyi "eksik" hâle getirirdi. */
    conn.pins.forEach((p) => { if (!p.isShell) p.contactType = conn.gender === 'socket' ? 'socket' : 'pin'; });
    onChange('cinsiyet');
    toast(conn.refDes + ' → ' + HSchema.labelOf(HSchema.GENDERS, conn.gender));
  }

  function drawGenderBadge(parent, conn, x, y) {
    const gk = genderKey(conn);
    const b = el('g', { class: 'gender-badge gender-' + gk }, parent);
    el('rect', { x: x, y: y, width: GENDER_W, height: STRIP_H, rx: 4, class: 'strip-btn' }, b);
    /* RENK TEK AYIRT EDİCİ DEĞİLDİR: pin dolu daire, soket halka,
     * hermafrodit yarım dolu daire alır — renk körlüğünde de ayrışır,
     * siyah-beyaz çıktıda da. */
    el('circle', { cx: x + 11, cy: y + STRIP_H / 2, r: 4.2, class: 'gender-mark' }, b);
    if (gk === 'herm') {
      const cy = y + STRIP_H / 2;
      el('path', { d: 'M ' + (x + 6.8) + ' ' + cy + ' A 4.2 4.2 0 0 1 ' + (x + 15.2) + ' ' + cy + ' Z', class: 'gender-half' }, b);
    }
    const t = el('text', { x: x + 20, y: y + STRIP_H / 2 + 3.6, class: 'strip-text' }, b);
    t.textContent = GENDER_SHORT[gk];
    t.style.pointerEvents = 'none';
    el('title', {}, b).textContent = 'Cinsiyet: ' + HSchema.labelOf(HSchema.GENDERS, conn.gender)
      + ' — tıklayınca sıradakine geçer (Pin → Soket → Hermafrodit)';
    /* mousedown yutulur: aksi hâlde kutu seçimi / sürükleme tetiklenirdi. */
    b.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); });
    b.addEventListener('click', (e) => { e.stopPropagation(); cycleGender(conn); });
    return b;
  }

  /* ---- Pin sayacı ---- */

  function drawPinStepBtn(parent, conn, x, y, dir, cur, lim) {
    const target = clampPin(nextPinCount(cur, dir, lim, false), lim);
    const disabled = !!lim.fixed || target === cur;
    const b = el('g', {
      class: 'pc-btn ' + (dir < 0 ? 'pc-dec' : 'pc-inc') + (disabled ? ' disabled' : '')
    }, parent);
    el('rect', { x: x, y: y, width: PC_BTN_W, height: STRIP_H, rx: 4, class: 'pc-hit' }, b);
    const t = el('text', {
      x: x + PC_BTN_W / 2, y: y + STRIP_H / 2 + 3.6, class: 'strip-text pc-sign', 'text-anchor': 'middle'
    }, b);
    t.textContent = dir < 0 ? '−' : '+';
    t.style.pointerEvents = 'none';

    const snap = Array.isArray(lim.snap) ? lim.snap : null;
    let tip;
    if (lim.fixed) {
      /* GEREKÇE ZORUNLU: sönük bir düğme, sebebi söylenmezse kusur gibi
       * görünür. connectorfit gerekçe verirse o kullanılır, vermezse
       * kütüphane kaydından okunabilir olanı yazılır. */
      tip = lim.reason || ('Bu kütüphane kaydı sabit pin sayılıdır'
        + (lim.min === lim.max && lim.min != null ? ' (' + lim.min + ')' : '') + '.');
    } else if (target === cur) {
      tip = dir < 0 ? ('Alt sınır: ' + lim.min + ' pin.') : ('Üst sınır: ' + lim.max + ' pin.');
    } else {
      tip = (dir < 0 ? 'Bir pin azalt' : 'Bir pin artır') + ' (' + cur + ' → ' + target + ')';
      if (snap && snap.length) tip += '. Shift ile standart sayıya atlar: ' + snap.join(', ') + '.';
    }
    el('title', {}, b).textContent = tip;

    if (disabled) return b;
    b.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      /* Sınırlar ve mevcut sayı TIKLAMA ANINDA yeniden okunur: çizimden bu
       * yana kütüphane kaydı değişmiş olabilir. */
      const lim2 = pinLimitsOf(conn);
      const cur2 = HSchema.signalPins(conn).length;
      applyPinCount(conn, clampPin(nextPinCount(cur2, dir, lim2, e && e.shiftKey), lim2));
    });
    return b;
  }

  function drawPinCounter(parent, conn, L, y) {
    const cur = HSchema.signalPins(conn).length;
    const lim = pinLimitsOf(conn);
    const total = PC_BTN_W * 2 + PC_VAL_W;
    const x0 = conn.x + (L.width - total) / 2;
    const gc = el('g', { class: 'pin-counter' + (lim.fixed ? ' fixed' : '') }, parent);
    el('rect', { x: x0, y: y, width: total, height: STRIP_H, rx: 4, class: 'strip-btn' }, gc);
    drawPinStepBtn(gc, conn, x0, y, -1, cur, lim);
    const v = el('text', {
      x: x0 + total / 2, y: y + STRIP_H / 2 + 3.6, class: 'strip-text pc-value', 'text-anchor': 'middle'
    }, gc);
    v.textContent = String(cur);
    v.style.pointerEvents = 'none';
    el('title', {}, gc).textContent = 'Sinyal pini sayısı: ' + cur
      + (lim.fixed ? ' (kütüphane kaydı sabit)' : ' — sınırlar: ' + lim.min + '…' + lim.max);
    drawPinStepBtn(gc, conn, x0 + total - PC_BTN_W, y, 1, cur, lim);
    return gc;
  }

  /* Seçili konektörün üstündeki yüzen şerit. */
  function drawEditStrip(conn, L, g) {
    const y = conn.y - STRIP_H - STRIP_GAP;
    const strip = el('g', { class: 'conn-edit-strip' }, g);
    drawGenderBadge(strip, conn, conn.x, y);
    /* Sayaç, modüller hazır değilken hiç çizilmez — şeridin geri kalanı
     * (cinsiyet) çalışmaya devam eder. */
    if (canEditPinCount()) drawPinCounter(strip, conn, L, y);
    return strip;
  }

  /* ---- Yerinde (inline) düzenleme ----
   *
   * Metin kutusu SVG'nin içinde, <foreignObject> ile durur. NEDEN ekranda
   * yüzen bir HTML kutusu DEĞİL: foreignObject viewport dönüşümünün altında
   * olduğu için yakınlaştırma ve kaydırmada kutuyla birlikte hareket eder;
   * ekran uzayında yüzen bir kutu, her zoom/pan olayında elle yeniden
   * konumlandırılmak zorunda kalır ve bir kare geriden gelirdi.
   *
   * ODAK VE KISAYOLLAR: alan gerçek bir <input>'tur, bu yüzden onKeyDown'ın
   * başındaki isTypingTarget koruması kanvas kısayollarını (Delete, tek
   * harfli görünüm anahtarları, Ctrl+A) zaten susturur. stopPropagation
   * ikinci settir; tek başına isTypingTarget'a güvenmek, ileride kanvas
   * dışında bir dinleyici eklendiğinde yetmezdi. */

  /* ÇİFT TIK NEDEN TARAYICININ 'dblclick' OLAYINA BAĞLANMADI
   *
   * Kanvas her seçim değişikliğinde varlık katmanını BAŞTAN çizer; ilk
   * tıklamanın hedefi olan düğüm ikinci tıklamadan önce DOM'dan kopar.
   * Tarayıcı dblclick'i iki tıklamanın hedeflerini karşılaştırarak üretir —
   * kopmuş bir hedefle olay ya hiç doğmaz ya da ortak ataya (tüm konektör
   * grubuna) düşer, yani hangi pine tıklandığı kaybolur.
   *
   * Bu yüzden çift tık DOM düğümüne değil MANTIKSAL HEDEFE göre sayılır:
   * anahtar konektör kimliği + alan + pin kimliğidir, yeniden çizimden
   * etkilenmez. Eşik 450 ms — Windows'un varsayılan çift tık süresine yakın. */
  const DBL_TAP_MS = 450;
  let lastTap = { key: '', at: 0 };

  function isDoubleTap(key) {
    const now = Date.now();
    const hit = lastTap.key === key && (now - lastTap.at) < DBL_TAP_MS;
    lastTap = hit ? { key: '', at: 0 } : { key: key, at: now };
    return hit;
  }

  function inlineIs(connId, field, pinId) {
    return !!inlineEdit && inlineEdit.connId === connId && inlineEdit.field === field
      && (inlineEdit.pinId || null) === (pinId || null);
  }

  function openInline(target) {
    inlineEdit = target;
    render();
  }

  function closeInline() {
    if (!inlineEdit) return;
    inlineEdit = null;
    render();
  }

  /* Tab sırası: başlık (Ref Des) → pinler, konektörün pin sırasıyla.
   * Ardışık isimlendirme bu yüzden tek elle yapılabiliyor. */
  function inlineTabTarget(conn, cur, dir) {
    if (cur.field === 'refDes') {
      if (dir < 0) return null;
      const p = conn.pins[0];
      return p ? { connId: conn.id, field: 'signal', pinId: p.id } : null;
    }
    const i = conn.pins.findIndex((p) => p.id === cur.pinId);
    if (i < 0) return null;
    const j = i + dir;
    if (j < 0) return { connId: conn.id, field: 'refDes' };
    if (j >= conn.pins.length) return null;      /* son pinden sonra kapanır */
    return { connId: conn.id, field: cur.field, pinId: conn.pins[j].id };
  }

  function drawInlineInput(parent, box, opts) {
    const fo = el('foreignObject', {
      x: box.x, y: box.y, width: box.w, height: box.h, class: 'inline-edit'
    }, parent);
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'canvas-inline-input';
    inp.value = opts.value == null ? '' : String(opts.value);
    if (opts.title) inp.title = opts.title;
    fo.appendChild(inp);

    /* Tek seferlik kapanış: Enter/Esc/Tab kutuyu DOM'dan koparır, ardından
     * gelen blur ikinci bir kaydetme yapmamalı (fazladan geri-al adımı). */
    let finished = false;
    const once = (fn) => { if (finished) return; finished = true; fn(); };

    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); once(() => opts.commit(inp.value, 0)); }
      else if (e.key === 'Escape') { e.preventDefault(); once(() => closeInline()); }
      else if (e.key === 'Tab') { e.preventDefault(); once(() => opts.commit(inp.value, e.shiftKey ? -1 : 1)); }
    });
    /* Başka bir yere tıklamak ONAYLAR. İptal etmek Esc'tir; kullanıcı yazdığı
     * metni tıklayarak kaybetmemeli. */
    inp.addEventListener('blur', () => once(() => opts.commit(inp.value, 0)));
    inp.addEventListener('mousedown', (e) => e.stopPropagation());
    inp.addEventListener('dblclick', (e) => e.stopPropagation());

    /* Odak, düğüm ağaca eklendikten SONRA verilir. */
    setTimeout(() => {
      if (typeof inp.focus === 'function') inp.focus();
      if (typeof inp.select === 'function') inp.select();
    }, 0);
    return fo;
  }

  /* Ref Des onayı. Benzersizlik / boşluk kuralı HSchema.setRefDes'indir;
   * burada yalnızca sonucu bildiririz — kural iki yerde yazılmaz. */
  function commitRefDes(conn, value, dir) {
    const res = HSchema.setRefDes(getState(), conn, value);
    if (res && res.ok && res.value !== res.previous) onChange('ref-des');
    else if (res && !res.ok && String(value || '').trim() !== res.previous) toast(res.reason, 'warn');
    const nextTarget = dir ? inlineTabTarget(conn, { field: 'refDes' }, dir) : null;
    if (nextTarget) openInline(nextTarget); else closeInline();
  }

  function commitPinField(conn, pin, field, value, dir) {
    const v = String(value == null ? '' : value).trim();
    if (field === 'num') {
      /* Pin numarası BOŞ bırakılamaz: numarasız pin, kesim listesinde ve test
       * planında adressiz kalırdı. Boş gelirse eski değer korunur. */
      if (v && v !== String(pin.num)) { pin.num = v; onEdit('pin-no'); }
    } else if (v !== String(pin.signal || '')) {
      pin.signal = v;
      onEdit('pin-sinyal');
    }
    const nextTarget = dir
      ? inlineTabTarget(conn, { field: field, pinId: pin.id }, dir)
      : null;
    if (nextTarget) openInline(nextTarget); else closeInline();
  }

  /* ---- Kütüphane menüsü sıralaması ----
   *
   * SAF fonksiyon: DOM'a dokunmaz, bu yüzden doğrudan test edilebilir.
   *
   * NEDEN 'unknown' AYRI VE NÖTR BİR GRUP: kayıtta pin sayısı bilgisi
   * yoksa bu "uymuyor" demek DEĞİL, "bilinmiyor" demektir. Bu kod tabanının
   * duruşu (kütle, kesim payı, pin sayısı… hepsinde aynı) eksik veriden
   * olumsuz karar çıkarmamaktır; bilinmeyeni uymayanların arasına atmak
   * kullanıcıya gerçekte var olmayan bir bilgi söylerdi.
   *
   * NEDEN GÜVENLİK AĞI VAR: rankLibrary paralel geliştirilen bir modüldür.
   * Bir kaydı hiç döndürmezse ya da iki listeye birden koyarsa MENÜDEN KAYIT
   * DÜŞMEMELİDİR — kullanıcı aradığı konektörü bulamayınca hata sessiz kalır.
   * Bu yüzden çıktı, girdi listesiyle karşılaştırılır ve eksik kalanlar
   * "bilinmiyor" grubuna eklenir. */
  /* Rozet metni MODÜLÜN sözlüğünden okunur (HConnectorFit.FIT_TR); buradaki
   * kısa karşılıklar yalnızca modül yokken kullanılır. İki ayrı sözlük
   * olsaydı denetçi ile kanvas aynı dereceye başka ad verirdi. */
  const FIT_TR = {
    exact: 'Tam uyum',
    common: 'Tipik boy',
    range: 'Aile destekliyor',
    unknown: 'Bilinmiyor',
    mismatch: 'Farklı pin sayısı'
  };

  function fitLabel(fit) {
    const M = window.HConnectorFit && HConnectorFit.FIT_TR;
    return (M && M[fit]) || FIT_TR[fit] || String(fit || '');
  }

  /* Grup listesi FIT_ORDER'ı izler; her derece kendi başlığını alır.
   *
   * 'range' NEDEN "uyanlar"ın İÇİNDE DEĞİL: connectorfit'in MATCHING_FITS'i
   * bilerek yalnızca exact + common; üst bölüm "bu pin sayısı için YAZILMIŞ
   * kayıtlar" demektir. Ailenin yapabileceği ama kayıtta geçmeyen sayıları
   * oraya karıştırmak üst bölümü güvenilmez kılardı. Ayrı ve olumlu bir
   * başlık alır, uymayanlarla aynı torbaya da atılmaz.
   *
   * Boş gruplar çizilmez (filter), yani pratikte iki-üç başlık görünür. */
  const FIT_GROUPS = [
    { key: 'fit', title: 'Uyan Kayıtlar', fits: ['exact', 'common'] },
    { key: 'range', title: 'Aile Destekliyor', fits: ['range'] },
    { key: 'unknown', title: 'Pin Sayısı Bilinmeyen', fits: ['unknown'] },
    { key: 'other', title: 'Farklı Pin Sayılı', fits: ['mismatch'] }
  ];

  const DEFAULT_FIT_ORDER = ['exact', 'common', 'range', 'unknown', 'mismatch'];

  function libraryMenuGroups(entries, pinCount) {
    const list = Array.isArray(entries) ? entries : [];
    const seen = new Set();
    const rows = [];
    /* rankLibrary kaydı ya doğrudan (fit/reason alanları eklenmiş bir KOPYA)
     * ya da sarmalayarak döndürebilir; ikisi de okunur. */
    const entryOf = (r) => (r && r.entry && r.entry.id ? r.entry : r);
    /* Satıra ASIL kayıt bağlanır, modülün süslediği kopya değil: "Uygula"
     * o nesneyi HLibrary.applyToConnector'a verir ve oradan projeye geçer.
     * Kopyada uyum alanları (fit / fitRank / fitLabel) da vardır; onların
     * proje verisine sızma ihtimali hiç doğmasın. */
    const byId = new Map();
    list.forEach((e) => { if (e && e.id && !byId.has(e.id)) byId.set(e.id, e); });

    const push = (r, fallbackEntry) => {
      const found = entryOf(r) || fallbackEntry;
      if (!found || !found.id || seen.has(found.id)) return;
      seen.add(found.id);
      const raw = r && r.fit;
      rows.push({
        entry: byId.get(found.id) || found,
        fit: FIT_TR[raw] ? raw : 'unknown',
        reason: (r && r.reason) || ''
      });
    };

    let ranked = null;
    if (window.HConnectorFit && typeof HConnectorFit.rankLibrary === 'function') {
      try { ranked = HConnectorFit.rankLibrary(list, pinCount); } catch (e) { ranked = null; }
    }
    if (ranked) {
      (Array.isArray(ranked.matching) ? ranked.matching : [])
        .concat(Array.isArray(ranked.other) ? ranked.other : [])
        .forEach((r) => push(r, null));
    }
    list.forEach((e) => push(null, e));          /* güvenlik ağı */

    const order = (window.HConnectorFit && Array.isArray(HConnectorFit.FIT_ORDER))
      ? HConnectorFit.FIT_ORDER : DEFAULT_FIT_ORDER;
    const rank = (f) => {
      const i = order.indexOf(f);
      return i < 0 ? order.length : i;
    };

    return FIT_GROUPS.map((g) => ({
      key: g.key,
      title: g.title,
      /* Sıralama KARARLI: aynı uyum derecesindekiler rankLibrary'nin verdiği
       * sırayı korur, yalnızca dereceler arasında sıralanır. */
      items: rows.filter((r) => g.fits.indexOf(r.fit) >= 0)
        .sort((a, b) => rank(a.fit) - rank(b.fit))
    })).filter((g) => g.items.length);
  }

  function drawConnector(state, conn) {
    const L = computeLayout(state, conn);
    const g = el('g', {
      class: 'conn-group' + (isSearchHit('connector', conn.id) ? ' search-hit' : ''),
      'data-id': conn.id
    }, entsEl);

    const sel = isSelected('connector', conn.id);
    /* SEÇİM ÇERÇEVESİ CİNSİYETE GÖRE AYRIŞIR (bkz. app.css .conn-box.selected):
     * renk theme.css değişkenlerinden gelir, kesikli desen renk körlüğü için
     * ikinci ayırt edicidir; üstteki cinsiyet rozeti üçüncüsü. */
    const box = el('rect', {
      x: conn.x, y: conn.y, width: L.width, height: L.height, rx: 6,
      class: 'conn-box' + (sel ? ' selected sel-' + genderKey(conn) : '')
    }, g);
    box.addEventListener('mousedown', (e) => selectFromEvent(e, 'connector', conn.id));
    el('title', {}, box).textContent = conn.refDes
      + ' — seçmek için tıklayın, taşımak için başlık çubuğundan sürükleyin (Ctrl ile çoklu seçim)';

    const editingRef = inlineIs(conn.id, 'refDes');
    /* Ref Des'e giriş: BAŞLIK ÇUBUĞUNA ÇİFT TIK. Yazının kendisi
     * pointer-events:none olduğu için hedef çubuktur. Çift tık sürükleme
     * eşiğini (DRAG_THRESHOLD) hiç aşmayan iki tıklamadır, taşımayı bozmaz. */
    const title = el('rect', { x: conn.x, y: conn.y, width: L.width, height: TITLE_H, rx: 6, class: 'conn-title-bar' }, g);
    title.addEventListener('mousedown', (e) => {
      if (e.button === 0 && isDoubleTap('ref:' + conn.id)) {
        e.preventDefault();
        e.stopPropagation();
        openInline({ connId: conn.id, field: 'refDes' });
        return;
      }
      startDrag(e, 'connector', conn.id);
    });
    el('title', {}, title).textContent = conn.refDes
      + ' — taşımak için sürükleyin, adı değiştirmek için çift tıklayın';
    el('rect', { x: conn.x, y: conn.y + TITLE_H - 6, width: L.width, height: 6, class: 'conn-title-bar' }, g)
      .addEventListener('mousedown', (e) => startDrag(e, 'connector', conn.id));

    if (editingRef) {
      drawInlineInput(g, {
        x: conn.x + 7, y: conn.y + 4, w: Math.max(60, Math.min(160, L.width - 14)), h: TITLE_H - 8
      }, {
        value: conn.refDes,
        title: 'Enter onaylar · Esc iptal eder · Tab ilk pine geçer',
        commit: (v, dir) => commitRefDes(conn, v, dir)
      });
    } else {
      const t = el('text', { x: conn.x + 11, y: conn.y + TITLE_H / 2 + 4.5, class: 'conn-title-text' }, g);
      t.textContent = conn.refDes + (conn.name ? '  ·  ' + conn.name : '') + idSuffix(conn);
      t.style.pointerEvents = 'none';
    }

    /* Sağ üstte pin sayısı rozeti */
    const cnt = HSchema.signalPins(conn).length;
    const badge = el('text', { x: conn.x + L.width - 10, y: conn.y + TITLE_H / 2 + 4.5, class: 'conn-title-badge', 'text-anchor': 'end' }, g);
    badge.textContent = cnt + ' pin' + (conn.shell.present ? ' + SH' : '');
    badge.style.pointerEvents = 'none';

    /* Alt bilgi satırı */
    const sub = el('text', { x: conn.x + 9, y: conn.y + L.height - 8, class: 'conn-sub-text' }, g);
    const bits = [HSchema.labelOf(HSchema.GENDERS, conn.gender)].concat(partBits(conn));
    sub.textContent = bits.join('  |  ');
    sub.style.pointerEvents = 'none';

    /* Aksesuar rozetleri */
    const chips = [];
    if (conn.accessories.boot.type !== 'none') chips.push(shortLabel(HSchema.BOOT_TYPES, conn.accessories.boot.type));
    if (conn.accessories.backshell.type !== 'none') chips.push(shortLabel(HSchema.BACKSHELL_TYPES, conn.accessories.backshell.type));
    if (conn.accessories.dustCover.present) chips.push('Toz Kapağı');
    if (conn.accessories.lockRing.present) chips.push('Kilit');
    if (chips.length) {
      const c = el('text', { x: conn.x + 9, y: conn.y + L.height + 13, class: 'conn-acc-text' }, g);
      c.textContent = chips.join(' · ');
      c.style.pointerEvents = 'none';
    }

    const showPins = getViewOption('showPinNumbers');

    conn.pins.forEach((p) => {
      const pos = pinPos(state, conn, p.id);
      const connected = HSchema.wiresAtPin(state, 'connector', conn.id, p.id).length > 0;

      /* PİN SATIRI GİRİŞ ALANI — sinyal adını yerinde düzenlemek için.
       *
       * NEDEN AYRI, GÖRÜNMEZ BİR DİKDÖRTGEN: çift tık pin NOKTASINA
       * bağlanamaz (orada mousedown kablo çizimini başlatır, çift tık iki
       * kablo başlatırdı); yazıya da bağlanamaz (pin numaraları kapalıyken
       * yazı hiç çizilmiyor). Satır bandı her iki durumda da yerindedir.
       * mousedown kutuyla aynı davranışı yapar, yani seçimi bozmaz.
       *
       * Sol/sağ kenardaki pinlerde bant KUTUNUN İÇİNDEDİR (zararsız).
       * Üst/alt kenardakilerde bant kutunun dışına düşeceği için yalnızca
       * yazılar zaten görünürken çizilir — boş kanvasa görünmez tıklama
       * alanı taşırmamak için. */
      const rowBox = pinRowBox(conn, L, pos);
      if (rowBox && (pos.side === 'left' || pos.side === 'right' || getViewOption('showPinNumbers'))) {
        const hit = el('rect', {
          x: rowBox.x, y: rowBox.y, width: rowBox.w, height: rowBox.h, class: 'pin-row-hit'
        }, g);
        hit.addEventListener('mousedown', (e) => {
          if (e.button === 0 && isDoubleTap('sig:' + conn.id + ':' + p.id)) {
            e.preventDefault();
            e.stopPropagation();
            openInline({ connId: conn.id, field: 'signal', pinId: p.id });
            return;
          }
          selectFromEvent(e, 'connector', conn.id);
        });
        el('title', {}, hit).textContent = 'Pin ' + p.num
          + ' — sinyal adını değiştirmek için çift tıklayın (Tab: sonraki pin)';
      }

      if (inlineIs(conn.id, 'signal', p.id) && rowBox) {
        drawInlineInput(g, rowBox, {
          value: p.signal || '',
          title: 'Enter onaylar · Esc iptal eder · Tab sonraki pine geçer',
          commit: (v, dir) => commitPinField(conn, p, 'signal', v, dir)
        });
      }

      const cls = 'pin-dot'
        + (isPending('connector', conn.id, p.id) ? ' pending' : '')
        + (p.isShell ? ' shell' : '')
        + (connected ? ' connected' : '');
      const dot = el('circle', {
        cx: pos.x, cy: pos.y, r: p.isShell ? 5.4 : 4.8, class: cls,
        'data-end': endKey({ kind: 'connector', refId: conn.id, pinId: p.id })
      }, g);
      dot.addEventListener('mousedown', (e) => onPortClick(e, 'connector', conn.id, p.id));
      dot.addEventListener('mouseenter', () => setHoverNetByEnd({ kind: 'connector', refId: conn.id, pinId: p.id }));
      dot.addEventListener('mouseleave', () => clearNetHighlight());
      el('title', {}, dot).textContent = p.isShell
        ? 'Gövde / Ekran bağlantısı (shell)'
        : ('Pin ' + p.num + (p.signal ? ' — ' + p.signal : ''));

      /* Hedef etiketi pin numarasından BAĞIMSIZDIR: pin numaraları kapalıyken
       * de görünür. Yeri, satırın kutu içindeki boş orta bölgesidir — sol
       * kenardaki pinlerin yazısı sola, sağdakilerin sağa yaslı olduğu için
       * orta şerit boştur; hedef oraya yaslanınca pin numarası ve sinyal
       * metniyle çakışmaz. Üst/alt kenardaki pinlerde satır kutunun dışında
       * olduğundan etiket, sinyal satırının bir kademe ötesine yazılır. */
      const dest = destinationText(state, 'connector', conn.id, p.id);
      if (dest) {
        let dx, dy, danchor;
        if (pos.side === 'left') { dx = conn.x + L.width / 2 - 3; dy = pos.y - 2; danchor = 'end'; }
        else if (pos.side === 'right') { dx = conn.x + L.width / 2 + 3; dy = pos.y - 2; danchor = 'start'; }
        else if (pos.side === 'top') { dx = pos.x; dy = pos.y - 24; danchor = 'middle'; }
        else { dx = pos.x; dy = pos.y + 32; danchor = 'middle'; }
        const dt = el('text', { x: dx, y: dy, class: 'pin-dest', 'text-anchor': danchor }, g);
        dt.textContent = dest;
        dt.style.pointerEvents = 'none';
      }

      if (!showPins) return;

      let tx, ty1, ty2, anchor;
      if (pos.side === 'left') { tx = conn.x + 9; ty1 = pos.y - 2; ty2 = pos.y + 8; anchor = 'start'; }
      else if (pos.side === 'right') { tx = conn.x + L.width - 9; ty1 = pos.y - 2; ty2 = pos.y + 8; anchor = 'end'; }
      else if (pos.side === 'top') { tx = pos.x; ty1 = pos.y - 15; ty2 = pos.y - 6; anchor = 'middle'; }
      else { tx = pos.x; ty1 = pos.y + 14; ty2 = pos.y + 23; anchor = 'middle'; }

      const lab = el('text', { x: tx, y: ty1, class: 'pin-label' + (p.isShell ? ' shell' : ''), 'text-anchor': anchor }, g);
      lab.textContent = p.num;
      /* Pin NUMARASI ayrı bir alandır (sinyal adı değil), bu yüzden kendi
       * çift tık hedefidir: kullanıcı değiştirmek istediği yazının üstüne
       * tıklar. Yazı artık olay alıyor; seçimi bozmamak için mousedown
       * kutuyla aynı davranışa bağlanır. Gövde pini (shell) numarası
       * şemanındır, elle değiştirilmez. */
      if (p.isShell) {
        lab.style.pointerEvents = 'none';
      } else {
        lab.style.cursor = 'text';
        lab.addEventListener('mousedown', (e) => {
          if (e.button === 0 && isDoubleTap('num:' + conn.id + ':' + p.id)) {
            e.preventDefault();
            e.stopPropagation();
            openInline({ connId: conn.id, field: 'num', pinId: p.id });
            return;
          }
          selectFromEvent(e, 'connector', conn.id);
        });
        el('title', {}, lab).textContent = 'Pin numarası — değiştirmek için çift tıklayın';
      }
      const sg = el('text', { x: tx, y: ty2, class: 'pin-signal', 'text-anchor': anchor }, g);
      sg.textContent = p.signal || '—';
      sg.style.pointerEvents = 'none';

      if (inlineIs(conn.id, 'num', p.id)) {
        const w = 46;
        drawInlineInput(g, {
          x: anchor === 'end' ? tx - w : (anchor === 'middle' ? tx - w / 2 : tx),
          y: ty1 - 11, w: w, h: 14
        }, {
          value: p.num,
          title: 'Enter onaylar · Esc iptal eder · Tab sonraki pine geçer',
          commit: (v, dir) => commitPinField(conn, p, 'num', v, dir)
        });
      }
    });

    /* Kaplama: konektör arkasındaki buşon / backshell zaten rozet olarak
     * yazılıyor; kaplama anahtarı açıkken kutunun altına kalın bir kılıf
     * göstergesi çizilir (demetin konektöre girdiği yer). */
    if (getViewOption('showCoverings') && conn.accessories &&
      (conn.accessories.boot.type !== 'none' || conn.accessories.backshell.type !== 'none')) {
      el('rect', {
        x: conn.x + 4, y: conn.y + L.height + 2, width: L.width - 8, height: 5, rx: 2.5,
        class: 'conn-covering'
      }, g).style.pointerEvents = 'none';
    }

    /* Şerit uyarı rozetinden ÖNCE çizilir: ikisi de kutunun üstüne taşar ve
     * sağ üst köşede örtüşebilir; orada üstte kalması gereken uyarıdır. */
    if (sel) drawEditStrip(conn, L, g);

    if (warnMapThisFrame) drawWarnBadge(g, conn.x + L.width - 12, conn.y - 10, warnOf('connector', conn.id));
  }

  /* Bir pin satırının yerinde düzenleme / çift tık bandı.
   * Sol-sağ kenarda kutunun ilgili yarısı, üst-alt kenarda yazının çevresi. */
  function pinRowBox(conn, L, pos) {
    if (!pos) return null;
    const half = L.width / 2 - 10;
    if (pos.side === 'left') return { x: conn.x + 6, y: pos.y - ROW_H / 2 + 1, w: half, h: ROW_H - 2 };
    if (pos.side === 'right') return { x: conn.x + L.width / 2 + 4, y: pos.y - ROW_H / 2 + 1, w: half, h: ROW_H - 2 };
    if (pos.side === 'top') return { x: pos.x - 34, y: pos.y - 24, w: 68, h: 17 };
    return { x: pos.x - 34, y: pos.y + 8, w: 68, h: 17 };
  }

  function shortLabel(list, id) {
    const full = HSchema.labelOf(list, id);
    return full.split(' (')[0];
  }

  function drawTerminal(state, t) {
    const g = el('g', {
      class: 'term-group' + (isSearchHit('terminal', t.id) ? ' search-hit' : ''), 'data-id': t.id
    }, entsEl);
    const sel = isSelected('terminal', t.id);

    const box = el('rect', {
      x: t.x, y: t.y, width: TERM_W, height: TERM_H, rx: 5,
      class: 'term-box' + (sel ? ' selected' : '')
    }, g);
    box.addEventListener('mousedown', (e) => startDrag(e, 'terminal', t.id));
    el('title', {}, box).textContent = t.refDes
      + ' — taşımak için sürükleyin, kablo için sol kenardaki noktaya tıklayın';

    /* Terminal sembolü kutunun içinde ölçeklenir */
    const symId = HSymbols.symbolForTerminal(t.type);
    const m = HSymbols.symbolMeta(symId);
    const sc = Math.min((TERM_W - 8) / Math.max(m.len, 1), (TERM_H - 10) / Math.max(m.h, 1), 0.82);
    const inner = el('g', {
      transform: 'translate(' + (t.x + TERM_W - 5) + ',' + (t.y + TERM_H / 2) + ') scale(' + sc + ')',
      class: 'term-symbol'
    }, g);
    inner.innerHTML = m.svg;
    inner.style.pointerEvents = 'none';

    const lab = el('text', { x: t.x + TERM_W / 2, y: t.y - 6, class: 'term-ref', 'text-anchor': 'middle' }, g);
    lab.textContent = t.refDes + idSuffix(t);
    lab.style.pointerEvents = 'none';

    const subBits = [t.signal || shortLabel(HSchema.TERMINAL_TYPES, t.type)].concat(partBits(t));
    const sub = el('text', { x: t.x + TERM_W / 2, y: t.y + TERM_H + 12, class: 'term-sub', 'text-anchor': 'middle' }, g);
    sub.textContent = subBits.join(' | ');
    sub.style.pointerEvents = 'none';

    /* Terminalin tek bağlantı noktası vardır; hedef, tip/parça satırının
     * altına ayrı bir satır olarak yazılır (kutu 44 px, yan yana sığmaz). */
    const tDest = destinationText(state, 'terminal', t.id, undefined);
    if (tDest) {
      const d = el('text', { x: t.x + TERM_W / 2, y: t.y + TERM_H + 22, class: 'pin-dest', 'text-anchor': 'middle' }, g);
      d.textContent = tDest;
      d.style.pointerEvents = 'none';
    }

    const connected = HSchema.wiresAtEntity(state, 'terminal', t.id).length > 0;
    const dot = el('circle', {
      cx: t.x, cy: t.y + TERM_H / 2, r: 5,
      class: 'pin-dot' + (isPending('terminal', t.id, undefined) ? ' pending' : '') + (connected ? ' connected' : ''),
      'data-end': endKey({ kind: 'terminal', refId: t.id })
    }, g);
    dot.addEventListener('mousedown', (e) => onPortClick(e, 'terminal', t.id, undefined));
    dot.addEventListener('mouseenter', () => setHoverNetByEnd({ kind: 'terminal', refId: t.id }));
    dot.addEventListener('mouseleave', () => clearNetHighlight());
    el('title', {}, dot).textContent = HSchema.labelOf(HSchema.TERMINAL_TYPES, t.type);

    if (warnMapThisFrame) drawWarnBadge(g, t.x + TERM_W + 8, t.y + 4, warnOf('terminal', t.id));
  }

  /* İçi boş halka (annulus) yolu: even-odd dolgu ile yalnızca iki yarıçap
   * arasındaki şerit tıklanabilir olur, halkanın içi altındaki öğeye geçer. */
  function ringPath(cx, cy, ri, ro) {
    const arc = (r) => 'M ' + (cx - r) + ' ' + cy +
      ' a ' + r + ' ' + r + ' 0 1 0 ' + (r * 2) + ' 0' +
      ' a ' + r + ' ' + r + ' 0 1 0 ' + (-r * 2) + ' 0 Z ';
    return arc(ro) + arc(ri);
  }

  function drawNode(state, n) {
    const g = el('g', {
      class: 'node-group' + (isSearchHit('node', n.id) ? ' search-hit' : ''), 'data-id': n.id
    }, entsEl);
    const sel = isSelected('node', n.id);

    /* Gövde: taşımak için burayı tut */
    const box = el('circle', {
      cx: n.x, cy: n.y, r: NODE_R,
      class: 'node-box node-' + n.type + (sel ? ' selected' : '')
    }, g);
    box.addEventListener('mousedown', (e) => startDrag(e, 'node', n.id));
    el('title', {}, box).textContent = HSchema.labelOf(HSchema.NODE_TYPES, n.type)
      + ' — taşımak için ortasından sürükleyin';

    const m = HSymbols.renderNode(n.type, n.x, n.y, 0.85);
    const inner = el('g', { class: 'node-symbol' }, g);
    inner.innerHTML = m.svg;
    inner.style.pointerEvents = 'none';

    const lab = el('text', { x: n.x, y: n.y - NODE_R - 6, class: 'node-ref', 'text-anchor': 'middle' }, g);
    lab.textContent = n.refDes + idSuffix(n);
    lab.style.pointerEvents = 'none';

    /* Parça / stok numarası, kaplama (ek noktasındaki makaron) ve hedef.
     * Demet noktasında genelde ikiden çok kablo birleşir; destinationText()
     * o durumda "→ N uç" özetine düşer, satır kısa kalır. */
    const nBits = partBits(n);
    if (getViewOption('showCoverings') && n.sleevePartNumber) nBits.push('⌇ ' + n.sleevePartNumber);
    const nDest = destinationText(state, 'node', n.id, undefined);
    if (nDest) nBits.push(nDest);
    if (nBits.length) {
      const nsub = el('text', { x: n.x, y: n.y + NODE_R + 14, class: 'node-sub', 'text-anchor': 'middle' }, g);
      nsub.textContent = nBits.join(' | ');
      nsub.style.pointerEvents = 'none';
    }

    if (warnMapThisFrame) drawWarnBadge(g, n.x + NODE_R + 10, n.y - NODE_R, warnOf('node', n.id));

    /* Görsel halka (bekleyen kablo göstergesi) — tıklamayı yakalamaz */
    const ring = el('circle', {
      cx: n.x, cy: n.y, r: NODE_R + 3,
      class: 'node-port' + (isPending('node', n.id, undefined) ? ' pending' : '')
    }, g);
    ring.style.pointerEvents = 'none';

    /* Kablo çekme alanı: yalnızca gövdenin dış kenarındaki halka. İçi boş
     * olduğu için gövdedeki sürükleme artık engellenmiyor. */
    const port = el('path', {
      d: ringPath(n.x, n.y, NODE_PORT_RI, NODE_PORT_RO),
      'fill-rule': 'evenodd',
      class: 'node-port-hit'
    }, g);
    port.setAttribute('style', 'fill: transparent; stroke: none; pointer-events: all; cursor: crosshair;');
    port.addEventListener('mousedown', (e) => onPortClick(e, 'node', n.id, undefined));
    port.addEventListener('mouseenter', () => setHoverNetByEnd({ kind: 'node', refId: n.id }));
    port.addEventListener('mouseleave', () => clearNetHighlight());
    el('title', {}, port).textContent = HSchema.labelOf(HSchema.NODE_TYPES, n.type)
      + ' — kablo çekmek için dış halkaya tıklayın';
  }

  function drawComponent(state, c) {
    const g = el('g', {
      class: 'comp-group' + (isSearchHit('component', c.id) ? ' search-hit' : ''), 'data-id': c.id
    }, entsEl);
    const sel = isSelected('component', c.id);

    const box = el('rect', {
      x: c.x, y: c.y, width: COMP_W, height: COMP_H, rx: 5,
      class: 'comp-box' + (sel ? ' selected' : '')
    }, g);
    box.addEventListener('mousedown', (e) => startDrag(e, 'component', c.id));
    el('title', {}, box).textContent = c.refDes
      + ' — taşımak için sürükleyin, kablo için kenardaki uç noktalarına tıklayın';

    const m = HSymbols.renderComponent(c.type, c.x + COMP_W / 2, c.y + COMP_H / 2, 1);
    const inner = el('g', { class: 'comp-symbol' }, g);
    inner.innerHTML = m.svg;
    inner.style.pointerEvents = 'none';

    const lab = el('text', { x: c.x + COMP_W / 2, y: c.y - 6, class: 'comp-ref', 'text-anchor': 'middle' }, g);
    lab.textContent = c.refDes + (c.value ? ' · ' + c.value : '') + idSuffix(c);
    lab.style.pointerEvents = 'none';

    const cBits = partBits(c);
    if (cBits.length) {
      const csub = el('text', { x: c.x + COMP_W / 2, y: c.y + COMP_H + 12, class: 'comp-sub', 'text-anchor': 'middle' }, g);
      csub.textContent = cBits.join(' | ');
      csub.style.pointerEvents = 'none';
    }

    const showPins = getViewOption('showPinNumbers');

    c.pins.forEach((p) => {
      const pos = componentPinPos(c, p.id);
      const connected = HSchema.wiresAtPin(state, 'component', c.id, p.id).length > 0;
      const dot = el('circle', {
        cx: pos.x, cy: pos.y, r: 4.6,
        class: 'pin-dot' + (isPending('component', c.id, p.id) ? ' pending' : '') + (connected ? ' connected' : ''),
        'data-end': endKey({ kind: 'component', refId: c.id, pinId: p.id })
      }, g);
      dot.addEventListener('mousedown', (e) => onPortClick(e, 'component', c.id, p.id));
      dot.addEventListener('mouseenter', () => setHoverNetByEnd({ kind: 'component', refId: c.id, pinId: p.id }));
      dot.addEventListener('mouseleave', () => clearNetHighlight());
      el('title', {}, dot).textContent = c.refDes + '-' + p.num;

      /* Eleman kutusu 76 px; pin numarası içeride, hedef ise DIŞARIDA yazılır.
       * Böylece ikisi aynı satırda olsa bile üst üste binmez. */
      const cDest = destinationText(state, 'component', c.id, p.id);
      if (cDest) {
        const dt = el('text', {
          x: pos.side === 'left' ? pos.x - 7 : pos.x + 7, y: pos.y + 3,
          class: 'pin-dest', 'text-anchor': pos.side === 'left' ? 'end' : 'start'
        }, g);
        dt.textContent = cDest;
        dt.style.pointerEvents = 'none';
      }

      if (!showPins) return;
      const t = el('text', {
        x: pos.side === 'left' ? pos.x + 7 : pos.x - 7, y: pos.y - 5,
        class: 'comp-pin-label', 'text-anchor': pos.side === 'left' ? 'start' : 'end'
      }, g);
      t.textContent = p.num;
      t.style.pointerEvents = 'none';
    });

    if (warnMapThisFrame) drawWarnBadge(g, c.x + COMP_W + 8, c.y + 4, warnOf('component', c.id));
  }

  /* ---- Kablolar ---- */

  /* ================= Bükümlü grup örgüsü =================
   *
   * SEÇİLEN GÖSTERİM: (a) — grubun üyeleri ORTAK bir güzergâhta örgü olarak
   * çizilir. Gerekçe:
   *   · Büküm, tek kablonun değil KABLOLAR ARASI ilişkinin özelliğidir
   *     (v2.7.0 veri modeli). Tek bir kablonun üstüne desen bindirmek
   *     (seçenek b) ilişkiyi göstermez; iki ayrı kabloya aynı deseni
   *     bindirmek ise "iki ayrı bükümlü kablo" gibi okunur.
   *   · Gerçek teknik çizimde bükümlü çift, birbirinin etrafına sarılan iki
   *     iletken olarak çizilir. Bunun için iki iletkenin AYNI güzergâhı
   *     paylaşması ve karşıt fazda salınması gerekir.
   *
   * NASIL: Her üye kendi pininden çıkar, uçlardaki kısa bir geçiş payında
   * (TWIST_MERGE) grubun ortalama güzergâhına karışır, ortak bölümde
   * 2π·i/n faz farkıyla salınır, sonra kendi pinine geri ayrılır. Böylece:
   *   · üyeler kendi uçlarına bağlı kalır (elektriksel doğruluk korunur),
   *   · orta bölümde gerçek bir örgü görünür, kesişme noktaları belirgindir,
   *   · her kablo kendi rengini taşır — hangi damarın hangisi olduğu okunur.
   *
   * Grubu olmayan eski `wire.twisted` kabloları kendi yolları üzerinde tek
   * başına salınır; eksik eşi soluk bir hayalet iplikle gösterilir.
   */
  const TWIST_AMP = 6;          /* örgü genliği (piksel) */
  const TWIST_PERIOD = 30;      /* bir tam sarım için gereken yol uzunluğu */
  const TWIST_MERGE = 0.24;     /* uçlarda ortak güzergâha karışma payı (0–0.5) */

  function endKeyOf(e) { return e && e.kind ? (e.kind + ':' + e.refId) : 'yok'; }

  /* Kablonun ait olduğu ilk BÜKÜMLÜ grup (yoksa null) */
  function twistGroupOf(state, w) {
    if (!w || !w.id || !HSchema.groupsOfWire) return null;
    const gs = HSchema.groupsOfWire(state, w.id).filter((g) => HSchema.isTwistedGroupType(g.type));
    return gs.length ? gs[0] : null;
  }

  /* Grubun gerçekten var olan üyeleri (silinmiş kimlikler elenir) */
  function twistMembers(state, group) {
    if (!group || !Array.isArray(group.wireIds)) return [];
    return group.wireIds.map((id) => HSchema.findWire(state, id)).filter((x) => !!x);
  }

  /* Üyenin eğrisini referans üyeyle AYNI yöne çevirir; aksi halde bir üye
     baştan sona, diğeri sondan başa salınır ve örgü ters faza düşer. */
  function orientedCurve(state, w, refW) {
    const cv = wireCurve(state, w);
    if (!refW || refW === w) return cv;
    const ra = endKeyOf(refW.endA);
    if (endKeyOf(w.endA) !== ra && endKeyOf(w.endB) === ra) {
      return { a: cv.b, c1: cv.c2, c2: cv.c1, b: cv.a };
    }
    return cv;
  }

  /* Üye eğrilerinin ortalaması: grubun ortak güzergâhı */
  function averageCurve(curves) {
    const acc = { a: { x: 0, y: 0 }, c1: { x: 0, y: 0 }, c2: { x: 0, y: 0 }, b: { x: 0, y: 0 } };
    const keys = ['a', 'c1', 'c2', 'b'];
    curves.forEach((cv) => keys.forEach((k) => { acc[k].x += cv[k].x; acc[k].y += cv[k].y; }));
    keys.forEach((k) => { acc[k].x /= curves.length; acc[k].y /= curves.length; });
    return acc;
  }

  /* Uçlarda 0, ortada 1 olan yumuşak geçiş (smoothstep) */
  function mergeEase(t, f) {
    let s = 1;
    if (t < f) s = t / f;
    else if (t > 1 - f) s = (1 - t) / f;
    if (s < 0) s = 0;
    return s * s * (3 - 2 * s);
  }

  /* Kendi eğrisinden ortak güzergâha karışan, üzerinde sinüs örgüsü taşıyan
     yolu üretir. Dönen: { d, pts } — pts etiket konumlandırmada kullanılır. */
  function braidPath(mine, route, phase, ampScale) {
    const sample = (n) => {
      const arr = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const s = mergeEase(t, TWIST_MERGE);
        const m = bezierAt(mine.a, mine.c1, mine.c2, mine.b, t);
        const r = bezierAt(route.a, route.c1, route.c2, route.b, t);
        arr.push({ x: m.x + (r.x - m.x) * s, y: m.y + (r.y - m.y) * s, s: s, t: t });
      }
      return arr;
    };

    let base = sample(64);
    let len = 0;
    for (let i = 1; i < base.length; i++) {
      len += Math.hypot(base[i].x - base[i - 1].x, base[i].y - base[i - 1].y);
    }
    if (!isFinite(len) || len <= 0) return null;

    const turns = Math.max(2, Math.round(len / TWIST_PERIOD));
    const n = Math.max(96, Math.min(420, turns * 16));
    base = sample(n);

    const amp = TWIST_AMP * (ampScale == null ? 1 : ampScale);
    const pts = [];
    let d = '';
    for (let i = 0; i <= n; i++) {
      const p = base[i];
      const q0 = base[Math.max(0, i - 1)], q1 = base[Math.min(n, i + 1)];
      const dx = q1.x - q0.x, dy = q1.y - q0.y;
      const L = Math.hypot(dx, dy) || 1;
      const off = amp * p.s * Math.sin(2 * Math.PI * turns * p.t + phase);
      const x = p.x + (-dy / L) * off;
      const y = p.y + (dx / L) * off;
      if (!isFinite(x) || !isFinite(y)) return null;
      pts.push({ x: x, y: y });
      d += (i ? ' L ' : 'M ') + x.toFixed(2) + ' ' + y.toFixed(2);
    }
    return { d: d, pts: pts };
  }

  function wireStyle(state, w, idx) {
    const color = HSchema.wireColor(state, w);
    const hex = color.base ? HColors.hexOf(color.base) : null;
    const stripe = HColors.stripeHexOf(color);
    return { hex, stripe, color };
  }

  function drawWire(state, w, index, plan) {
    const cv = wireCurve(state, w);
    const a = cv.a, b = cv.b, c1 = cv.c1, c2 = cv.c2;
    let d = 'M ' + a.x + ' ' + a.y + ' C ' + c1.x + ' ' + c1.y + ', ' + c2.x + ' ' + c2.y + ', ' + b.x + ' ' + b.y;

    /* --- Büküm: yol örgüye çevrilir (bkz. yukarıdaki tasarım notu) --- */
    const grp = twistGroupOf(state, w);
    let braid = null, ghost = null, badge = null;
    if (grp) {
      const members = twistMembers(state, grp);
      const ref = members[0] || w;
      const idx = Math.max(0, members.indexOf(w));
      const n = Math.max(2, members.length);
      const route = averageCurve(members.map((m) => orientedCurve(state, m, ref)));
      braid = braidPath(orientedCurve(state, w, ref), route, (2 * Math.PI * idx) / n, 1);
      /* Grup etiketi yalnızca bir kez — ilk üyenin çiziminde */
      if (braid && members[0] === w) {
        const bp = bezierAt(route.a, route.c1, route.c2, route.b, 0.17);
        badge = { x: bp.x, y: bp.y, text: grp.refDes || 'TP' };
      }
    } else if (w.twisted) {
      /* Eski proje: grubu olmayan bükümlü kablo. Kendi yolunda salınır,
         eksik eşi soluk bir hayalet iplikle gösterilir. */
      braid = braidPath(cv, cv, 0, 0.8);
      ghost = braidPath(cv, cv, Math.PI, 0.8);
    }
    if (braid) d = braid.d;

    const g = el('g', {
      class: 'wire-group' + (isSearchHit('wire', w.id) ? ' search-hit' : ''), 'data-id': w.id
    }, wiresEl);
    const st = wireStyle(state, w, index);
    const sel = isSelected('wire', w.id);
    const undefinedRoute = getViewOption('dashUndefinedRoutes') && isRouteUndefined(w);

    /* Tıklama alanı (görünmez kalın hat) */
    const hit = el('path', { d: d, class: 'wire-hit' }, g);
    hit.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      selectFromEvent(e, 'wire', w.id);
    });
    /* Net vurgusu: yalnızca anahtar açıkken çalışır, yeniden çizim yapmaz. */
    hit.addEventListener('mouseenter', () => setHoverNetByWire(w.id));
    hit.addEventListener('mouseleave', () => clearNetHighlight());

    const dimTxt = wireDimText(state, w);
    el('title', {}, hit).textContent = HSchema.computeWireLabel(state, w)
      + (dimTxt ? ' — ' + dimTxt : '')
      + (undefinedRoute ? ' — güzergâh / uzunluk tanımsız' : '')
      + ' — Ctrl ile tıklayarak seçime ekleyin';

    /* Kaplama (kılıf / örgü / makaron / ortak ekran): hattın etrafında
     * kalın, saydam bir dış çizgi. Gövdenin ALTINA çizilir. */
    const covering = getViewOption('showCoverings') ? coveringOf(state, w) : null;
    if (covering) {
      el('path', { d: d, class: 'wire-covering' }, g).style.pointerEvents = 'none';
    }

    /* Eksik eşin hayalet ipliği (yalnızca grubu olmayan eski kablolarda) */
    if (ghost) {
      el('path', { d: ghost.d, class: 'wire-twist-ghost' }, g).style.pointerEvents = 'none';
    }

    /* Gövde */
    const body = el('path', {
      d: d,
      class: 'wire-line' + (braid ? ' twisted' : '') + (sel ? ' selected' : '') +
        (w.shielded ? ' shielded' : '') + (undefinedRoute ? ' route-undefined' : '')
    }, g);
    if (st.hex) body.setAttribute('stroke', st.hex);
    body.style.pointerEvents = 'none';

    /* Şerit (tracer) */
    if (st.stripe) {
      const sp = el('path', { d: d, class: 'wire-stripe' }, g);
      sp.setAttribute('stroke', st.stripe);
      sp.style.pointerEvents = 'none';
    }

    /* Ekran göstergesi: kesikli dış hat */
    if (w.shielded) {
      const sh = el('path', { d: d, class: 'wire-shield-outline' }, g);
      sh.style.pointerEvents = 'none';
    }

    /* Etiket — konumu planWireLabels tarafından çakışmasız seçilir (bkz. o
       bölümdeki tasarım notu). Plan yoksa (eski çağrı yolu) eğrinin ortası. */
    const label = HSchema.computeWireLabel(state, w);
    const showName = getViewOption('showWireNames');
    const p = plan || (function () {
      const m = bezierAt(a, c1, c2, b, 0.5);
      const dimOn = getViewOption('showLengths') && !!dimTxt;
      return {
        x: m.x, y: m.y, withName: showName, withDim: dimOn,
        boxW: showName ? labelBoxW(label) : (dimOn ? labelBoxW(dimTxt) : 0)
      };
    })();
    const mid = { x: p.x, y: p.y };
    const boxW = p.boxW;
    /* Plan alanı yoksa (dışarıdan gelen eski plan nesnesi) ad çizilir. */
    const withName = p.withName !== false;
    const withDim = !!p.withDim && !!dimTxt;
    const hasBox = withName || withDim;

    /* Etiket çakışma yüzünden hattan uzaklaştıysa ince bir bağlantı çizgisiyle
     * kendi kablosuna bağlanır; yoksa hangi etiketin hangi kabloya ait olduğu
     * kalabalıkta okunmaz. Kutu hiç çizilmiyorsa kılavuz çizgisi de çizilmez:
     * hiçbir şeye gitmeyen çizgi kırık çizim gibi durur. */
    if (p.dy && hasBox) {
      const anchorY = mid.y - p.dy;
      const boxEdge = p.dy > 0 ? (mid.y - 17) : (mid.y + (withName && withDim ? 16 : -3));
      el('path', {
        d: 'M ' + mid.x + ' ' + anchorY + ' L ' + mid.x + ' ' + boxEdge,
        class: 'wire-label-leader'
      }, g).style.pointerEvents = 'none';
    }

    /* Ad kutusu. Ad kapalı ama ölçü açıksa kutu KALIR ve içine ölçü satırı
     * yazılır (aşağıda): ölçü, adın bıraktığı yere yükselir. Böylece iki
     * anahtar birbirinden bağımsız çalışır ve "adsız ama ölçülü" kablo, hattın
     * üstünde boşlukta yüzen bir yazı olmaz. İkisi de kapalıysa kutu yok. */
    if (hasBox) {
      el('rect', { x: mid.x - boxW / 2, y: mid.y - 17, width: boxW, height: 14, rx: 3, class: 'wire-label-bg' }, g)
        .style.pointerEvents = 'none';
    }
    if (withName) {
      const lt = el('text', {
        x: mid.x, y: mid.y - 6.5, 'text-anchor': 'middle',
        class: 'wire-label' + (isSearchHit('wire', w.id) ? ' search-hit-text' : '')
      }, g);
      lt.textContent = label;
      lt.style.pointerEvents = 'none';
    }

    /* Ölçü satırı: uzunluk | AWG | renk. Kalabalıkta plan bu satırı kapatır;
       bilgi kaybolmaz, hattın ipucunda (<title>) durur. */
    if (withDim) {
      const dim = el('text', {
        x: mid.x, y: withName ? (mid.y + 13) : (mid.y - 6.5),
        class: 'wire-dim-text' + (withName ? '' : ' wire-dim-solo'), 'text-anchor': 'middle'
      }, g);
      dim.textContent = dimTxt;
      dim.style.pointerEvents = 'none';
    }

    /* Kaplama etiketi */
    if (covering) {
      const cvt = el('text', {
        x: mid.x, y: mid.y - 21, class: 'wire-covering-text', 'text-anchor': 'middle'
      }, g);
      cvt.textContent = '⌇ ' + covering;
      cvt.style.pointerEvents = 'none';
    }

    /* Balon numarası — kablonun proje içindeki SIRASI. Aynı sayı wiring
     * diagram balonunda ve PDF Bağlantı Listesi'nin "#" sütununda da yazar;
     * üç yaprağı birbirine bağlayan atıf budur. Anahtarla kapatılabilir. */
    if (getViewOption('showWireNumbers')) {
      const bx = mid.x + boxW / 2 + 13;
      const by = mid.y - 10;
      el('circle', { cx: bx, cy: by, r: 8.5, class: 'balloon-circle' }, g).style.pointerEvents = 'none';
      const bt = el('text', { x: bx, y: by + 3.4, class: 'balloon-text', 'text-anchor': 'middle' }, g);
      bt.textContent = index + 1;
      bt.style.pointerEvents = 'none';
    }

    /* Uyarı rozeti (DRC) */
    if (warnMapThisFrame) drawWarnBadge(g, mid.x - boxW / 2 - 12, mid.y - 10, warnOf('wire', w.id));

    /* İç kimlik */
    if (getViewOption('showComponentIds')) {
      const idt = el('text', { x: mid.x, y: mid.y + 25, class: 'entity-id-text', 'text-anchor': 'middle' }, g);
      idt.textContent = w.id;
      idt.style.pointerEvents = 'none';
    }

    /* Grup rozeti (TP1 / TT1 …) — örgünün başında, hattın üstünde */
    if (badge) {
      const gw = Math.max(24, badge.text.length * 5.8 + 10);
      el('rect', {
        x: badge.x - gw / 2, y: badge.y - 21, width: gw, height: 13, rx: 6.5,
        class: 'wire-twist-badge-bg'
      }, g).style.pointerEvents = 'none';
      const gt = el('text', {
        x: badge.x, y: badge.y - 11.5, class: 'wire-twist-badge', 'text-anchor': 'middle'
      }, g);
      gt.textContent = badge.text;
      gt.style.pointerEvents = 'none';
    }
  }

  function bezierAt(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    return {
      x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
      y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y
    };
  }

  /* ================= Netler (elektriksel ağlar) =================
   *
   * Bir net, birbirine elektriksel olarak bağlı kabloların kümesidir. İki kablo
   * aynı nete girer eğer:
   *   · aynı uç noktasını paylaşıyorlarsa (aynı konektör pini, aynı ek noktası,
   *     aynı terminal) — ek (splice) ve demet noktaları pin taşımadığı için
   *     oraya bağlanan her kablo kendiliğinden aynı uç anahtarını alır;
   *   · ya da uçlarındaki SİNYAL ADI birebir aynıysa (ör. iki ayrı segmentte
   *     giden "28V_PWR"). Kullanıcı "aynı sinyal adı" beklediği için bu ikinci
   *     kural bilinçli olarak eklendi; ad boşsa birleştirme yapılmaz.
   */

  function endKey(e) {
    return e ? (e.kind + ':' + e.refId + ':' + (e.pinId || '')) : '';
  }

  /* Uçtaki sinyal adı (yoksa boş) */
  function endSignal(state, e) {
    if (!e || !e.kind) return '';
    const obj = HSchema.findEntity(state, e.kind, e.refId);
    if (!obj) return '';
    if (e.kind === 'terminal') return obj.signal || '';
    if (!e.pinId || !Array.isArray(obj.pins)) return '';
    const p = obj.pins.find((x) => x.id === e.pinId);
    return (p && p.signal) || '';
  }

  /* Basit birleşim-bulma (union-find) */
  function makeUf() {
    const parent = {};
    function find(a) {
      if (parent[a] == null) { parent[a] = a; return a; }
      while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
      return a;
    }
    function union(a, b) {
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent[ra] = rb;
    }
    return { find: find, union: union };
  }

  /* Tüm netleri kurar: { byWire: {wireId -> netId}, nets: {netId -> {wires:Set, ends:Set}} } */
  function buildNets(state) {
    const uf = makeUf();
    const wires = (state && state.wires) || [];
    wires.forEach((w) => {
      const ka = endKey(w.endA), kb = endKey(w.endB);
      uf.union('w:' + w.id, ka);
      uf.union('w:' + w.id, kb);
      const sa = endSignal(state, w.endA);
      const sb = endSignal(state, w.endB);
      if (sa) uf.union(ka, 'sig:' + sa);
      if (sb) uf.union(kb, 'sig:' + sb);
    });

    const nets = {};
    wires.forEach((w) => {
      const root = uf.find('w:' + w.id);
      const net = nets[root] || (nets[root] = { id: root, wires: new Set(), ends: new Set(), ents: new Set() });
      net.wires.add(w.id);
      /* `ends` UÇ anahtarlarını (pin ayrıntısıyla), `ents` ise VARLIK
       * anahtarlarını tutar. İkisi ayrı durur çünkü vurgu iki ayrı soru sorar:
       * "bu pin noktası nette mi?" ve "bu kutu nete hiç dokunuyor mu?". */
      [w.endA, w.endB].forEach((e) => {
        net.ends.add(endKey(e));
        if (e && e.kind && e.refId) net.ents.add(e.kind + ':' + e.refId);
      });
    });

    const byWire = {};
    Object.keys(nets).forEach((k) => {
      nets[k].wires.forEach((id) => { byWire[id] = k; });
    });
    return { byWire: byWire, nets: nets, find: uf.find };
  }

  let netCache = null;      /* renderSvg başına bir kez kurulur */

  function netsOf(state) {
    if (!netCache) netCache = buildNets(state);
    return netCache;
  }

  /* Vurgulanan net: fare her zaman önceliklidir, fare bir yerde değilse seçim
   * devam eder. İkisi de yoksa vurgu kapalıdır. */
  function activeNet() {
    return hoverNet || pinnedNet;
  }

  /* Birden çok neti TEK bir vurgu kümesinde toplar (bkz. selectionNet:
   * konektör seçimi onlarca nete dokunur). Dönen nesne tek net ile aynı
   * biçimdedir; böylece applyNetHighlight'ta "tek net / çok net" diye ikinci
   * bir kod yolu açılmaz — iki yollu vurgu er geç ayrışırdı. */
  function mergeNets(list) {
    const nets = (list || []).filter(Boolean);
    if (!nets.length) return null;
    if (nets.length === 1) return nets[0];
    const out = {
      /* Kimlik, üyelerin kimliklerinden türetilir: fare/seçim aynı kümeye
       * yeniden gelince "değişmedi" kısa devresi çalışsın. */
      id: nets.map((n) => n.id).sort().join('+'),
      wires: new Set(), ends: new Set(), ents: new Set()
    };
    nets.forEach((n) => {
      n.wires.forEach((v) => out.wires.add(v));
      n.ends.forEach((v) => out.ends.add(v));
      if (n.ents) n.ents.forEach((v) => out.ents.add(v));
    });
    return out;
  }

  /* Vurgu sırasında soluklaştırılacak varlık grupları: sınıf -> varlık türü. */
  const ENT_GROUP_KIND = [
    ['conn-group', 'connector'],
    ['term-group', 'terminal'],
    ['node-group', 'node'],
    ['comp-group', 'component']
  ];

  /* Vurguyu DOM sınıflarıyla uygular; yeniden çizim yapmaz (fare hareketinde
   * her karede tam render pahalıdır). */
  function applyNetHighlight() {
    if (!svg) return;
    const net = activeNet();
    /* Vurgu, kablo kümesi BOŞ olsa da açılabilir: konektör seçiminde odak
     * yalnızca kutunun kendisidir (aşağıdaki "yalnız kutu" kararı), o durumda
     * net.wires boş ama net.ents tek elemanlıdır. Kapı yalnız wires'a bakarsa
     * o kip hiç açılmaz. */
    const on = !!(net && ((net.wires && net.wires.size) || (net.ents && net.ents.size)));
    svg.classList.toggle('net-focus', on);
    const groups = wiresEl ? wiresEl.querySelectorAll('g.wire-group') : [];
    Array.prototype.forEach.call(groups, (g) => {
      const hit = on && net.wires.has(g.getAttribute('data-id'));
      g.classList.toggle('net-hi', !!hit);
      g.classList.toggle('net-dim', on && !hit);
    });
    const dots = entsEl ? entsEl.querySelectorAll('.pin-dot[data-end]') : [];
    Array.prototype.forEach.call(dots, (d) => {
      d.classList.toggle('net-hi', on && net.ends.has(d.getAttribute('data-end')));
    });
    /* VARLIK KUTULARI da söner. Yalnızca kablolar soluklaştığında ekran hâlâ
     * kalabalık kalıyordu: vurgulanan hat, ilgisiz konektörlerin arasında
     * kayboluyordu. Nete DOKUNAN kutu tam parlaklığında kalır. */
    ENT_GROUP_KIND.forEach((pair) => {
      const list = entsEl ? entsEl.querySelectorAll('g.' + pair[0] + '[data-id]') : [];
      Array.prototype.forEach.call(list, (g) => {
        const hit = on && net.ents && net.ents.has(pair[1] + ':' + g.getAttribute('data-id'));
        g.classList.toggle('ent-dim', on && !hit);
      });
    });
  }

  /* Fare vurgusunu bırakır; seçimden gelen vurgu varsa ONA düşer. */
  function clearNetHighlight() {
    if (!hoverNet) return;
    hoverNet = null;
    applyNetHighlight();
  }

  /* Her iki kaynağı da kapatır (anahtar kapatıldığında). */
  function clearAllNetHighlight() {
    hoverNet = null;
    pinnedNet = null;
    applyNetHighlight();
  }

  /* SEÇİMDEN gelen net. v2.9.0'da vurgu yalnızca fareyle çalışıyordu: fare
   * kablodan ayrılır ayrılmaz kayboluyordu, yani vurguya bakarken şemayı
   * gezmek imkânsızdı — anahtarın "işe yaramaz" görünmesinin asıl nedeni
   * buydu. Artık tek bir kablo / terminal / demet noktası seçmek neti kalıcı
   * olarak vurguluyor.
   *
   * KONEKTÖR SEÇİMİ: v2.12.0'da BİLEREK kapsam dışı bırakılmıştı. O günkü
   * gerekçe şuydu ve hâlâ doğrudur: bir konektör onlarca nete dokunur, o
   * netlerin birleşimi de şemanın neredeyse tamamıdır — yani "vurgulanan"
   * küme her şeyi kapsayınca vurgu bilgi taşımaz.
   *
   * Karar KULLANICI TARAFINDAN tersine çevrildi — ama vurgunun kapsamı da
   * değişti, ve değişen kapsam eski gerekçeyi geçersiz kılıyor. Önce
   * "konektörün netlerinin birleşimi" denendi; yukarıdaki itiraz tam da ona
   * yöneliktir ve doğrudur. Kullanıcı iki seçenek yan yana konduğunda
   * netleri DEĞİL, YALNIZ KUTUYU seçti: konektör seçilince kablolar dahil
   * her şey söner, yalnız o kutu parlak kalır.
   *
   * Bu kapsamda eski itiraz düşer, çünkü artık hiçbir net "vurgulanan küme"
   * olarak sunulmuyor — gösterilen şey tek bir nesne. Sorulan soru da
   * değişti: "bu konektör nereye gidiyor" değil, "bu konektör NEREDE".
   * Kalabalık demette aranan kutuyu gözle taramak yerine seçim onu tek
   * parlak nesne yapıyor.
   *
   * Bağlantıyı görmek isteyen için iki yol duruyor: konektörün bir kablosuna
   * tıklamak (net vurgusu), ya da kabloya sağ tıkla "Netteki Kabloları Seç". */
  function selectionNet(state) {
    if (!getViewOption('highlightNets')) return null;
    if (selections.length !== 1) return null;
    const sel = selections[0];
    const info = netsOf(state);
    if (sel.type === 'wire') {
      const netId = info.byWire[sel.id];
      return (netId && info.nets[netId]) || null;
    }
    if (sel.type === 'terminal' || sel.type === 'node') {
      return info.nets[info.find(sel.type + ':' + sel.id + ':')] || null;
    }
    /* KONEKTÖR: "yalnız kutu" kipi — kablolar DAHİL her şey söner, seçilen
     * konektör tek başına parlak kalır.
     *
     * Bu, ara bir sürümde denenen "konektörün netlerini vurgula" davranışının
     * yerini aldı; kullanıcı iki seçenek yan yana konduğunda bunu seçti.
     * Gerekçesi kalabalık şemada konektörü BULMAK: 40 kutuluk bir demette
     * aranan konektörü gözle taramak yerine seçim onu tek parlak nesne yapar.
     * "Bu konektör nereye gidiyor" sorusunun cevabı burada değil — onun için
     * bir kablosuna tıklamak ya da sağ tıktan "Netteki Kabloları Seç" var.
     *
     * ELEMAN (component) bilerek bu kipe alınmadı: iki bacaklı bir diyot hat
     * ÜSTÜNDE durur, onu tek başına parlatmak hattı gizlerdi. Eleman net
     * vurgusunda kalır. */
    if (sel.type === 'connector') {
      const obj = HSchema.findEntity(state, sel.type, sel.id);
      if (!obj) return null;
      return {
        id: 'solo:connector:' + sel.id,
        wires: new Set(), ends: new Set(),
        ents: new Set(['connector:' + sel.id])
      };
    }
    if (sel.type === 'component') {
      const obj = HSchema.findEntity(state, sel.type, sel.id);
      if (!obj) return null;
      const seen = {};
      const list = [];
      (obj.pins || []).forEach((p) => {
        if (!p || !p.id) return;
        /* Bağlantısız pinin kökü hiçbir nete düşmez; sessizce atlanır. */
        const net = info.nets[info.find(endKey({ kind: sel.type, refId: sel.id, pinId: p.id }))];
        if (!net || seen[net.id]) return;
        seen[net.id] = true;
        list.push(net);
      });
      return mergeNets(list);
    }
    return null;
  }

  /* Bir kablo ya da uç için neti bulur ve vurgular. */
  function setHoverNetByWire(wireId) {
    if (!getViewOption('highlightNets')) return;
    const info = netsOf(getState());
    const netId = info.byWire[wireId];
    const net = netId ? info.nets[netId] : null;
    if (!net) { clearNetHighlight(); return; }
    if (hoverNet && hoverNet.id === net.id) return;
    hoverNet = net;
    applyNetHighlight();
  }

  function setHoverNetByEnd(end) {
    if (!getViewOption('highlightNets')) return;
    const info = netsOf(getState());
    const key = endKey(end);
    const root = info.find(key);
    const net = info.nets[root] || null;
    if (!net) { clearNetHighlight(); return; }
    if (hoverNet && hoverNet.id === net.id) return;
    hoverNet = net;
    applyNetHighlight();
  }

  /* ================= Uyarı rozetleri (DRC) =================
   *
   * Tam denetim büyük projede pahalıdır ve renderSvg sürükleme sırasında her
   * karede çalışır. Bu yüzden sonuç, denetimi ETKİLEYEN alanlardan üretilen
   * ucuz bir imza ile önbelleklenir. Taşıma yalnızca x/y değiştirdiği için
   * imza sabit kalır ve sürüklerken yeniden denetim yapılmaz.
   */

  const SEV_RANK = { error: 0, warning: 1, info: 2 };

  let drcCache = { sig: null, map: null };

  /* Metni 32 bit tamsayıya indirger (FNV-1a türevi). İmzanın ucuz kalması için
   * alan değerleri tek tek dizeye eklenmez, bu toplayıcıya karıştırılır. */
  function sigMix(h, v) {
    const s = v == null ? '' : String(v);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return (h ^ 0x2d) >>> 0;
  }

  function drcSignature(state) {
    if (!state) return 'yok';
    const n = (a) => (Array.isArray(a) ? a.length : 0);
    let pins = 0, len = 0;
    /* ELEKTRİKSEL alanlar da imzaya girer: sinyal adı, net sınıfı, gerilim ve
     * akım kuralları (net-power-ground-short, net-voltage-conflict, …) bu
     * alanları okur. İmzada olmasalardı kullanıcı bir sinyali GND'den +28V'a
     * çevirdiğinde kanvas rozetleri eski denetimde takılı kalırdı. */
    let h = 2166136261;
    (state.connectors || []).forEach((c) => {
      pins += n(c.pins);
      (c.pins || []).forEach((p) => {
        h = sigMix(h, p.signal);
        h = sigMix(h, p.netClass);
        h = sigMix(h, p.contactSize);
      });
    });
    (state.terminals || []).forEach((t) => { h = sigMix(h, t.signal); });
    (state.nodes || []).forEach((nd) => { h = sigMix(h, nd.type); });
    (state.wires || []).forEach((w) => {
      len += (Number(w.lengthMm) || 0) + (w.awg ? String(w.awg).length : 0);
      h = sigMix(h, w.voltageV);
      h = sigMix(h, w.currentA);
      h = sigMix(h, w.cableType);
      h = sigMix(h, w.shielded ? '1' : '0');
    });
    return [n(state.connectors), n(state.terminals), n(state.nodes), n(state.components),
      n(state.wires), n(state.cables), n(state.segments), n(state.wireGroups), pins, len, h].join('|');
  }

  /* { 'tur:id' -> { count, severity, messages[] } } */
  function warningMap(state) {
    if (!window.HDrc || !HDrc.check) return {};
    const sig = drcSignature(state);
    if (drcCache.sig === sig && drcCache.map) return drcCache.map;

    let res = null;
    try { res = HDrc.check(state); } catch (e) { res = null; }
    const map = {};
    ((res && res.findings) || []).forEach((f) => {
      const e = f.entity;
      if (!e || !e.kind || !e.refId) return;
      const k = e.kind + ':' + e.refId;
      const cur = map[k] || (map[k] = { count: 0, severity: 'info', messages: [] });
      cur.count++;
      if (SEV_RANK[f.severity] != null && SEV_RANK[f.severity] < SEV_RANK[cur.severity]) cur.severity = f.severity;
      if (cur.messages.length < 5) cur.messages.push(f.message);
    });
    drcCache = { sig: sig, map: map };
    return map;
  }

  function invalidateWarnings() { drcCache = { sig: null, map: null }; }

  let warnMapThisFrame = null;

  function warnOf(kind, id) {
    if (!warnMapThisFrame) return null;
    return warnMapThisFrame[kind + ':' + id] || null;
  }

  /* Küçük uyarı üçgeni; ipucu olarak bulgu metinleri taşınır. */
  function drawWarnBadge(g, x, y, info) {
    if (!info) return;
    const w = el('g', { class: 'warn-badge sev-' + info.severity }, g);
    el('path', { d: 'M ' + x + ' ' + (y - 7) + ' L ' + (x + 8) + ' ' + (y + 6) + ' L ' + (x - 8) + ' ' + (y + 6) + ' Z' }, w);
    const t = el('text', { x: x, y: y + 4.5, 'text-anchor': 'middle', class: 'warn-badge-text' }, w);
    t.textContent = info.count > 1 ? String(info.count) : '!';
    w.style.pointerEvents = 'none';
    el('title', {}, w).textContent = info.messages.join('\n');
  }

  /* ================= Kaplamalar (kılıf / örgü / makaron) ================= */

  /* Kablonun taşıdığı kaplamanın kısa adı (yoksa null). Alanlar eski
   * projelerde eksik olabilir; hepsi savunmacı okunur. */
  function coveringOf(state, w) {
    if (!w) return null;
    const parts = [];
    if (w.sleeveType && w.sleeveType !== 'none' && window.HSchema && HSchema.SLEEVE_TYPES) {
      parts.push(shortLabel(HSchema.SLEEVE_TYPES, w.sleeveType));
    }
    if (HSchema.groupsOfWire) {
      HSchema.groupsOfWire(state, w.id).forEach((g) => {
        if (g && g.shielded) parts.push('Ortak Ekran' + (g.refDes ? ' ' + g.refDes : ''));
      });
    }
    if (w.shielded && !parts.length) parts.push('Ekran');
    return parts.length ? parts.join(' · ') : null;
  }

  /* ================= Tanımsız güzergâh =================
   * Uzunluğu girilmemiş (0 / boş) ya da otomatik uzunluk modunda olup güzergâh
   * noktası tanımlanmamış kablo "tanımsız" sayılır. */
  function isRouteUndefined(w) {
    if (!w) return false;
    const len = Number(w.lengthMm);
    if (!(len > 0)) return true;
    const hasRoute = Array.isArray(w.route) && w.route.length > 0;
    /* 'segment' kipinde boy, telin geçtiği demet parçalarından TÜRETİLİR ve
     * yolun ara noktası olmayabilir: iki varlık arasında doğrudan giden tel
     * tek parçadan geçer, `route` haklı olarak boştur. Bu kip boş rota
     * yüzünden "tanımsız güzergâh" sayılırsa, boyu düzgün türetilmiş teller
     * kesikli çizilirdi. Boy zaten yukarıda denetleniyor. */
    if (w.lengthMode === 'segment') return false;
    if (w.lengthMode && w.lengthMode !== 'manual' && !hasRoute) return true;
    return false;
  }

  /* ================= Kablo etiketlerinin yerleştirilmesi =================
   *
   * SORUN: 8 damarlı hazır kablaj eklendiğinde kablolar neredeyse paralel gider;
   * eski kod etiketi yalnızca `0.5 + ((index % 3) - 1) * 0.13` ile üç kademeye
   * dağıtıyordu. Kademeler her üç kabloda tekrar ettiği için 4. kablo 1.'nin,
   * 5. kablo 2.'nin etiketiyle BİREBİR çakışıyordu.
   *
   * ÇÖZÜM (seçilen): gerçek dikdörtgen çakışma testi + açgözlü yerleştirme.
   * Her kablo için tercih sırasına dizilmiş aday konumlar denenir
   * (yol üzerinde t, dikeyde dy, ölçü satırı açık/kapalı); ÇAKIŞMAYAN ilk aday
   * seçilir. Hiçbiri boş değilse en az çakışan aday alınır.
   *
   * Neden bu yöntem: (a) bilgi kaybı yok — her kablonun kendi etiketi duruyor;
   * (b) tek kablolu basit projede ilk aday (t=0.5, dy=0) hemen boş çıkar, yani
   * mevcut görünüm hiç bozulmaz; (c) saf geometridir, DOM'suz test edilebilir.
   *
   * Kalabalık durum: tüm adaylar dolu ise ölçü satırı olmayan (daha kısa) kutu
   * denenir; ölçü bilgisi kaybolmaz, kablonun ipucuna (<title>) taşınır.
   */

  const LABEL_H_FULL = 32;        /* etiket + ölçü satırı yüksekliği */
  const LABEL_H_SLIM = 16;        /* tek satır (ad ya da ölçü) */
  const LABEL_H_NONE = 18;        /* ad ve ölçü kapalı: yalnız balon numarası */
  const LABEL_BALLOON_W = 24;     /* sağdaki balon numarası için ek genişlik */
  const LABEL_T_CANDS = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.12, 0.88];
  /* Dikey adaylar merkezden dışa doğru genişler: 0, ∓34, ∓68 … ∓340.
   * 24 damarın tek bir konektör çifti arasından geçtiği en sıkışık durumda
   * bile boş yuva kalsın diye aralık geniş tutuldu. */
  const LABEL_DY_CANDS = (function () {
    const out = [0];
    for (let k = 1; k <= 10; k++) { out.push(-34 * k); out.push(34 * k); }
    return out;
  })();
  /* Bu sayının üstünde kablo varsa yerleştirme kapatılır (etiketler eski
   * kademeli yönteme düşer); amaç çok büyük projelerde kare süresini korumak. */
  const LABEL_PLAN_MAX_WIRES = 400;

  /* Etiket kutusunun genişliği yazılan metne bağlıdır. Ad kapalıyken kutuya
   * ölçü satırı yerleştiği için aynı hesap onun metniyle de çağrılır. */
  function labelBoxW(text) {
    return Math.max(34, String(text == null ? '' : text).length * 6.1 + 10);
  }

  /* Etiketin kaç satır tuttuğu, hangi anahtarların açık olduğuna bağlıdır. */
  function labelH(withName, withDim) {
    const lines = (withName ? 1 : 0) + (withDim ? 1 : 0);
    if (lines >= 2) return LABEL_H_FULL;
    return lines === 1 ? LABEL_H_SLIM : LABEL_H_NONE;
  }

  /* ---- Dikdörtgen uzamsal dizini ----
   * Aday konumların her biri için TÜM yerleşmiş etiketleri taramak, 160
   * kablolu projede kare başına milyonlarca karşılaştırma demekti (ölçüldü:
   * ~1,8 s). Dikdörtgenler ızgara hücrelerine kovalanır; bir aday yalnızca
   * kendi hücrelerindeki komşularla karşılaştırılır. */
  const LABEL_CELL = 300;

  function cellKeys(r) {
    const x0 = Math.floor(r.x / LABEL_CELL), x1 = Math.floor((r.x + r.w) / LABEL_CELL);
    const y0 = Math.floor(r.y / LABEL_CELL), y1 = Math.floor((r.y + r.h) / LABEL_CELL);
    const keys = [];
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) keys.push(x + ',' + y);
    }
    return keys;
  }

  function makeRectIndex() {
    const map = new Map();
    let stamp = 0;
    return {
      add(r) {
        cellKeys(r).forEach((k) => {
          const a = map.get(k);
          if (a) a.push(r); else map.set(k, [r]);
        });
      },
      remove(r) {
        cellKeys(r).forEach((k) => {
          const a = map.get(k);
          if (!a) return;
          const i = a.indexOf(r);
          if (i >= 0) a.splice(i, 1);
        });
      },
      /* Aynı dikdörtgen birden çok hücrede olabilir; damga ile bir kez sayılır. */
      cost(rect, weight) {
        stamp++;
        let c = 0;
        const keys = cellKeys(rect);
        for (let ki = 0; ki < keys.length; ki++) {
          const a = map.get(keys[ki]);
          if (!a) continue;
          for (let i = 0; i < a.length; i++) {
            const o = a[i];
            if (o.__stamp === stamp) continue;
            o.__stamp = stamp;
            c += rectOverlapArea(rect, o) * weight;
          }
        }
        return c;
      }
    };
  }

  function rectOverlapArea(a, b) {
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    if (ox <= 0) return 0;
    const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (oy <= 0) return 0;
    return ox * oy;
  }

  /* Kablonun ÇİZİLEN yolu üzerindeki nokta. Bükümlü grup üyelerinde çizim,
   * üyenin kendi eğrisinden grubun ortak güzergâhına karışır; etiket de aynı
   * karışımı kullanmazsa hattan kopar (8 damarlı grupta 70 px'e varan sapma). */
  function wireGeom(state, w) {
    const mine0 = wireCurve(state, w);
    const grp = twistGroupOf(state, w);
    if (!grp) return { mine: mine0, route: null };
    const members = twistMembers(state, grp);
    if (members.length < 2) return { mine: mine0, route: null };
    const ref = members[0] || w;
    const route = averageCurve(members.map((m) => orientedCurve(state, m, ref)));
    return { mine: orientedCurve(state, w, ref), route: route };
  }

  function geomPointAt(geom, t) {
    const m = bezierAt(geom.mine.a, geom.mine.c1, geom.mine.c2, geom.mine.b, t);
    if (!geom.route) return m;
    const r = bezierAt(geom.route.a, geom.route.c1, geom.route.c2, geom.route.b, t);
    const s = mergeEase(t, TWIST_MERGE);
    return { x: m.x + (r.x - m.x) * s, y: m.y + (r.y - m.y) * s };
  }

  function wireDimText(state, w) {
    const parts = [];
    if (w.lengthMm) parts.push(w.lengthMm + ' mm');
    const awg = HSchema.wireAwg(state, w);
    if (awg) parts.push('AWG' + awg);
    const cc = HColors.codeLabel(HSchema.wireColor(state, w));
    if (cc) parts.push(cc);
    return parts.join('  ·  ');
  }

  /* Saf geometri — DOM'a dokunmaz, test edilebilir.
   * Dönen: { wireId: { x, y, boxW, withName, withDim, rect, t, dy } }
   *
   * Kapalı anahtar yalnızca çizimi değil YER AYIRMAYI da kapatır: kablo adı
   * kapalıyken görünmeyen bir kutu için hâlâ boşluk bırakılsaydı şema sebepsiz
   * seyrek kalır, etiketler birbirinden kaçmaya devam ederdi. */
  function planWireLabels(state, opts) {
    opts = opts || {};
    const wantDim = opts.showLengths !== false;
    const wantName = opts.showWireNames !== false;
    const balloonW = opts.showWireNumbers === false ? 0 : LABEL_BALLOON_W;
    const wires = (state && state.wires) || [];
    const plan = {};
    if (!wires.length) return plan;

    /* Varlık kutuları engel sayılır: etiket konektörün üstüne binmesin. */
    const obstacles = makeRectIndex();
    if (opts.avoidEntities !== false) {
      HSchema.placedEntities(state).forEach((it) => {
        const b = entityBox(state, it.kind, it.obj);
        obstacles.add({ x: b.x, y: b.y, w: b.w, h: b.h + (it.kind === 'connector' ? 26 : 0) });
      });
    }

    const placed = makeRectIndex();
    const simple = wires.length > (opts.maxWires || LABEL_PLAN_MAX_WIRES);

    wires.forEach((w, index) => {
      const label = HSchema.computeWireLabel(state, w);
      const dim = wireDimText(state, w);
      const dimOn = wantDim && !!dim;
      /* Kutuya ne yazılacaksa genişliği o belirler: ad açıksa ad, ad kapalı
       * ama ölçü açıksa ölçü satırı (drawWire onu adın yerine yazar). */
      const boxW = wantName ? labelBoxW(label) : (dimOn ? labelBoxW(dim) : 0);
      const geom = wireGeom(state, w);

      if (simple) {
        /* Çok büyük projede eski kademeli yöntem (hızlı, kusurlu) */
        const t = 0.5 + ((index % 3) - 1) * 0.13;
        const p = geomPointAt(geom, t);
        plan[w.id] = {
          x: p.x, y: p.y, boxW: boxW, withName: wantName, withDim: dimOn, t: t, dy: 0,
          rect: { x: p.x - boxW / 2, y: p.y - 18, w: boxW + balloonW, h: labelH(wantName, dimOn) }
        };
        return;
      }

      const best = bestSlot(geom, {
        boxW: boxW, withName: wantName, withDim: dimOn, balloonW: balloonW
      }, placed, obstacles);
      best.wireId = w.id;
      placed.add(best.rect);
      plan[w.id] = best;
    });

    /* İKİNCİ GEÇİŞ: açgözlü yerleştirmede sıra önemlidir — erken yerleşen bir
     * etiket, sonrakinin tek boş yuvasını kapatmış olabilir. Yeri çakışan
     * etiketler, TÜM diğerleri belli olduktan sonra bir kez daha denenir.
     * Bu geçiş yalnızca hâlâ çakışanlar için çalışır, maliyeti düşüktür. */
    if (!simple) {
      wires.forEach((w) => {
        const cur = plan[w.id];
        if (!cur || cur.cost === 0) return;
        placed.remove(cur.rect);
        const dim = wireDimText(state, w);
        const retry = bestSlot(wireGeom(state, w), {
          boxW: cur.boxW, withName: wantName, withDim: wantDim && !!dim, balloonW: balloonW
        }, placed, obstacles);
        const keep = retry.cost < cur.cost ? retry : cur;
        keep.wireId = w.id;
        placed.add(keep.rect);
        plan[w.id] = keep;
      });
    }

    return plan;
  }

  /* Bir etiket için en iyi yuvayı bulur: çakışmayan İLK aday, yoksa en az
   * çakışan aday. Adaylar tercih sırasındadır (yol ortası ve ölçü satırı
   * açık olan başta), böylece basit projede görünüm hiç değişmez.
   *
   * spec: { boxW, withName, withDim, balloonW } */
  function bestSlot(geom, spec, placed, obstacles) {
    let best = null;
    const boxW = spec.boxW;
    /* Kalabalıkta ölçü satırı feda edilebilir — AMA yalnızca ad çiziliyorsa.
     * Ad kapalıyken ölçü, kutuda kalan tek bilgidir; onu da atmak kabloyu
     * tümüyle etiketsiz bırakırdı. */
    const dimModes = (spec.withDim && spec.withName) ? [true, false] : [!!spec.withDim];

    for (let dm = 0; dm < dimModes.length && (!best || best.cost > 0); dm++) {
      const withDim = dimModes[dm];
      const h = labelH(spec.withName, withDim);
      for (let ti = 0; ti < LABEL_T_CANDS.length && (!best || best.cost > 0); ti++) {
        const t = LABEL_T_CANDS[ti];
        const p = geomPointAt(geom, t);
        for (let di = 0; di < LABEL_DY_CANDS.length; di++) {
          const dy = LABEL_DY_CANDS[di];
          const rect = { x: p.x - boxW / 2, y: p.y - 18 + dy, w: boxW + spec.balloonW, h: h };
          /* Varlık kutusuyla çakışma daha ucuz sayılır: etiketin kaybolmasındansa
             konektörün köşesine yaklaşması yeğdir. */
          const cost = placed.cost(rect, 1) + obstacles.cost(rect, 0.35);
          if (!best || cost < best.cost) {
            best = {
              cost: cost, x: p.x, y: p.y + dy, boxW: boxW,
              withName: !!spec.withName, withDim: withDim, t: t, dy: dy, rect: rect
            };
          }
          if (cost === 0) break;
        }
      }
    }
    return best;
  }

  /* ================= Arama =================
   *
   * Türkçe karakter duyarsızlığı: sorgu ve hedef aynı "katlama" (folding)
   * işleminden geçer. Sıra önemlidir — önce Türkçe'ye özgü harfler ASCII
   * karşılığına çevrilir, sonra küçük harfe inilir; aksi halde 'I' harfi
   * toLowerCase ile 'i' olur ve 'ı' ile eşleşmez.
   */

  const TR_FOLD_MAP = {
    'İ': 'i', 'I': 'i', 'ı': 'i', 'Ş': 's', 'ş': 's', 'Ğ': 'g', 'ğ': 'g',
    'Ü': 'u', 'ü': 'u', 'Ö': 'o', 'ö': 'o', 'Ç': 'c', 'ç': 'c',
    'Â': 'a', 'â': 'a', 'Î': 'i', 'î': 'i', 'Û': 'u', 'û': 'u'
  };

  function foldTr(v) {
    return String(v == null ? '' : v)
      .replace(/[İIıŞşĞğÜüÖöÇçÂâÎîÛû]/g, (ch) => TR_FOLD_MAP[ch] || ch)
      .toLowerCase();
  }

  const SEARCH_GROUP_TITLES = {
    connector: 'Konektörler',
    pin: 'Pin / Kavite',
    terminal: 'Terminaller',
    node: 'Demet Noktaları',
    component: 'Elemanlar',
    wire: 'Kablolar (Netler)',
    cable: 'Kablo Kayıtları',
    group: 'Damar Grupları'
  };

  const SEARCH_GROUP_ORDER = ['connector', 'pin', 'wire', 'terminal', 'node', 'component', 'cable', 'group'];

  const SEARCH_MAX_PER_GROUP = 60;

  /* Alan listesindeki ilk eşleşen alanın adını döndürür (yoksa null). */
  function matchFields(q, fields) {
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      if (!f || !f[1]) continue;
      if (foldTr(f[1]).indexOf(q) >= 0) return f[0];
    }
    return null;
  }

  /* Saf mantık — DOM'a dokunmaz.
   * Dönen: { query, total, truncated, groups: [{ kind, title, items: [...] }] } */
  function searchProject(state, query, opts) {
    opts = opts || {};
    const q = foldTr(query).trim();
    const empty = { query: String(query == null ? '' : query), total: 0, truncated: false, groups: [] };
    if (!q || !state) return empty;

    const buckets = {};
    const push = (kind, item) => {
      const b = buckets[kind] || (buckets[kind] = []);
      if (b.length < (opts.maxPerGroup || SEARCH_MAX_PER_GROUP)) b.push(item);
      else b.truncated = true;
    };

    const L = (list, id) => (window.HSchema && HSchema.labelOf ? HSchema.labelOf(list, id, id) : id);

    (state.connectors || []).forEach((c) => {
      const hit = matchFields(q, [
        ['Ref Des', c.refDes], ['Ad', c.name], ['Parça No', c.partNumber],
        ['EHSİM Stok No', c.ehsimStockNo], ['Üretici', c.manufacturer],
        ['Aile', c.family], ['Kütüphane', c.libraryId]
      ]);
      if (hit) {
        push('connector', {
          kind: 'connector', id: c.id, sel: { type: 'connector', id: c.id },
          label: c.refDes + (c.name ? ' · ' + c.name : ''),
          detail: [hit, c.partNumber || c.ehsimStockNo || '', (c.pins || []).length + ' kavite']
            .filter(Boolean).join(' · '),
          field: hit
        });
      }
      (c.pins || []).forEach((p) => {
        const ph = matchFields(q, [['Pin No', p.num], ['Sinyal', p.signal], ['Not', p.note]]);
        if (!ph) return;
        push('pin', {
          kind: 'pin', id: c.id, pinId: p.id, sel: { type: 'connector', id: c.id },
          label: c.refDes + '-' + p.num + (p.signal ? ' · ' + p.signal : ''),
          detail: ph + ' · ' + (c.name || L(HSchema.GENDERS, c.gender)),
          field: ph
        });
      });
    });

    (state.terminals || []).forEach((t) => {
      const hit = matchFields(q, [
        ['Ref Des', t.refDes], ['Sinyal', t.signal], ['Parça No', t.partNumber],
        ['EHSİM Stok No', t.ehsimStockNo], ['Üretici', t.manufacturer],
        ['Tip', L(HSchema.TERMINAL_TYPES, t.type)], ['Not', t.note]
      ]);
      if (!hit) return;
      push('terminal', {
        kind: 'terminal', id: t.id, sel: { type: 'terminal', id: t.id },
        label: t.refDes + (t.signal ? ' · ' + t.signal : ''),
        detail: hit + ' · ' + L(HSchema.TERMINAL_TYPES, t.type),
        field: hit
      });
    });

    (state.nodes || []).forEach((n) => {
      const hit = matchFields(q, [
        ['Ref Des', n.refDes], ['Parça No', n.partNumber], ['EHSİM Stok No', n.ehsimStockNo],
        ['Tip', L(HSchema.NODE_TYPES, n.type)], ['Not', n.note]
      ]);
      if (!hit) return;
      push('node', {
        kind: 'node', id: n.id, sel: { type: 'node', id: n.id },
        label: n.refDes,
        detail: hit + ' · ' + L(HSchema.NODE_TYPES, n.type),
        field: hit
      });
    });

    (state.components || []).forEach((c) => {
      const hit = matchFields(q, [
        ['Ref Des', c.refDes], ['Değer', c.value], ['Parça No', c.partNumber],
        ['EHSİM Stok No', c.ehsimStockNo], ['Üretici', c.manufacturer],
        ['Tip', L(HSchema.COMPONENT_TYPES, c.type)], ['Not', c.note]
      ]);
      if (!hit) return;
      push('component', {
        kind: 'component', id: c.id, sel: { type: 'component', id: c.id },
        label: c.refDes + (c.value ? ' · ' + c.value : ''),
        detail: hit + ' · ' + L(HSchema.COMPONENT_TYPES, c.type),
        field: hit
      });
    });

    (state.wires || []).forEach((w) => {
      const net = HSchema.computeWireLabel(state, w);
      const hit = matchFields(q, [
        ['Net Adı', net], ['Etiket', w.label], ['Parça No', w.partNumber],
        ['EHSİM Stok No', w.ehsimStockNo], ['Kablo Tipi', L(HSchema.CABLE_TYPES, w.cableType)],
        ['AWG', w.awg ? ('AWG' + w.awg) : ''], ['Etiket Metni', w.markerText], ['Not', w.notes]
      ]);
      if (!hit) return;
      push('wire', {
        kind: 'wire', id: w.id, sel: { type: 'wire', id: w.id },
        label: net,
        detail: hit + ' · ' + (w.lengthMm ? w.lengthMm + ' mm' : 'uzunluk yok') +
          (w.awg ? ' · AWG' + w.awg : ''),
        field: hit
      });
    });

    (state.cables || []).forEach((c) => {
      const hit = matchFields(q, [
        ['Ref Des', c.refDes], ['Ad', c.name], ['Parça No', c.partNumber],
        ['EHSİM Stok No', c.ehsimStockNo], ['Üretici', c.manufacturer],
        ['Tip', L(HSchema.CABLE_TYPES, c.type)]
      ]);
      if (!hit) return;
      push('cable', {
        kind: 'cable', id: c.id, sel: null,
        label: c.refDes + (c.name ? ' · ' + c.name : ''),
        detail: hit + ' · ' + ((c.conductors || []).length + ' damar'),
        field: hit
      });
    });

    (HSchema.wireGroupList ? HSchema.wireGroupList(state) : []).forEach((g) => {
      const hit = matchFields(q, [
        ['Ref Des', g.refDes], ['Tip', L(HSchema.WIRE_GROUP_TYPES, g.type)], ['Not', g.note]
      ]);
      if (!hit) return;
      const first = (g.wireIds || [])[0];
      push('group', {
        kind: 'group', id: g.id, sel: first ? { type: 'wire', id: first } : null,
        label: g.refDes,
        detail: hit + ' · ' + L(HSchema.WIRE_GROUP_TYPES, g.type) + ' · ' + (g.wireIds || []).length + ' damar',
        field: hit
      });
    });

    const groups = [];
    let total = 0, truncated = false;
    SEARCH_GROUP_ORDER.forEach((k) => {
      const b = buckets[k];
      if (!b || !b.length) return;
      if (b.truncated) truncated = true;
      total += b.length;
      groups.push({ kind: k, title: SEARCH_GROUP_TITLES[k] || k, items: b.slice() });
    });

    return { query: String(query == null ? '' : query), total: total, truncated: truncated, groups: groups };
  }

  /* Sonuçları kanvasta vurgulamak için 'tur:id' anahtar kümesi üretir. */
  function searchHighlightKeys(res) {
    const keys = new Set();
    ((res && res.groups) || []).forEach((g) => {
      g.items.forEach((it) => { if (it.sel) keys.add(it.sel.type + ':' + it.sel.id); });
    });
    return keys;
  }

  function setSearchHighlight(res) {
    const keys = res ? searchHighlightKeys(res) : null;
    searchKeys = (keys && keys.size) ? keys : null;
    renderSvg();
  }

  function isSearchHit(type, id) {
    return !!(searchKeys && searchKeys.has(type + ':' + id));
  }

  /* ================= Görünümü bir öğeye taşıma ================= */

  /* Kanvas gizliyken ölçü alınamaz; istek ertelenir (fitToView ile aynı kalıp). */
  let pendingCenter = null;

  function centerOn(box, minZoom) {
    if (!canMeasure()) { pendingCenter = { box: box, minZoom: minZoom }; return false; }
    const rect = svg.getBoundingClientRect();
    if (minZoom && view.zoom < minZoom) view.zoom = minZoom;
    view.panX = rect.width / 2 - (box.x + box.w / 2) * view.zoom;
    view.panY = rect.height / 2 - (box.y + box.h / 2) * view.zoom;
    applyView();
    return true;
  }

  /* Öğeyi seçer ve kanvasta ortalar (arama sonucuna tıklama yolu). */
  function focusEntity(sel, opts) {
    if (!sel || !sel.type || !sel.id) return false;
    const state = getState();
    const minZoom = (opts && opts.minZoom != null) ? opts.minZoom : 0.75;
    if (sel.type === 'wire') {
      const w = HSchema.findWire(state, sel.id);
      if (!w) return false;
      setSelections([sel]);
      const p = geomPointAt(wireGeom(state, w), 0.5);
      centerOn({ x: p.x - 60, y: p.y - 60, w: 120, h: 120 }, minZoom);
      return true;
    }
    const obj = HSchema.findEntity(state, sel.type, sel.id);
    if (!obj) return false;
    setSelections([sel]);
    centerOn(entityBox(state, sel.type, obj), minZoom);
    return true;
  }

  /* ================= Render ================= */

  function renderSvg() {
    if (!svg) return;
    const state = getState();
    layoutCache = new Map();

    /* Düzenlenen konektör silindiyse / proje değiştiyse açık kutu düşer;
     * yoksa bir sonraki karede sahipsiz bir giriş alanı çizilirdi. */
    if (inlineEdit && !HSchema.findConnector(state, inlineEdit.connId)) inlineEdit = null;

    [wiresEl, entsEl].forEach((layer) => {
      while (layer.firstChild) layer.removeChild(layer.firstChild);
    });

    /* Kare başına bir kez kurulan yardımcı veriler */
    netCache = null;
    warnMapThisFrame = getViewOption('showWarnings') ? warningMap(state) : null;
    const labelPlan = planWireLabels(state, {
      showLengths: getViewOption('showLengths'),
      showWireNames: getViewOption('showWireNames'),
      showWireNumbers: getViewOption('showWireNumbers')
    });

    state.wires.forEach((w, i) => drawWire(state, w, i, labelPlan[w.id]));
    state.nodes.forEach((n) => drawNode(state, n));
    state.terminals.forEach((t) => drawTerminal(state, t));
    state.components.forEach((c) => drawComponent(state, c));
    state.connectors.forEach((c) => drawConnector(state, c));

    /* Çizim yenilendiği için vurgu sınıfları kayboldu; net vurgusu duruyorsa
     * yeni düğümlere yeniden uygulanır. Seçim de bu kareye göre tazelenir:
     * renderSvg her seçim değişikliğinde çalışır (setSelections -> render). */
    pinnedNet = selectionNet(state);
    /* Vurgu YOKSA da bir kez geçilir: önceki karede açık kalan 'net-focus'
     * işaretini yalnızca applyNetHighlight kaldırabilir. Hiçbir vurgu yokken
     * ve işaret de kapalıyken hiç dolaşılmaz (sürüklerken kare maliyeti). */
    if (activeNet() || (svg.classList && svg.classList.contains('net-focus'))) applyNetHighlight();

    const cancelBtn = document.getElementById('btnCancelWire');
    if (cancelBtn) cancelBtn.style.display = pendingFrom ? 'inline-flex' : 'none';
  }

  function render() {
    renderSvg();
    if (window.HInspector) HInspector.render();
  }

  /* Çizim halindeki kablo overlay katmanında tutulur; renderSvg onu silmez. */
  function onCanvasMouseMove(evt) {
    if (!pendingFrom) return;
    const state = getState();
    const from = endpointPos(state, pendingFrom);
    const pt = toWorld(evt);
    let tmp = overlayEl.querySelector('#pendingWireLine');
    if (!tmp) tmp = el('path', { id: 'pendingWireLine', class: 'pending-wire-line' }, overlayEl);
    const n = normalOf(from.side);
    const dist = Math.max(40, Math.hypot(pt.x - from.x, pt.y - from.y) * 0.4);
    tmp.setAttribute('d', 'M ' + from.x + ' ' + from.y +
      ' C ' + (from.x + n.nx * dist) + ' ' + (from.y + n.ny * dist) + ', ' +
      pt.x + ' ' + pt.y + ', ' + pt.x + ' ' + pt.y);
  }

  /* ================= Ekleme işlemleri ================= */

  function viewCenter() {
    const rect = svg.getBoundingClientRect();
    return {
      x: snapVal((rect.width / 2 - view.panX) / view.zoom),
      y: snapVal((rect.height / 2 - view.panY) / view.zoom)
    };
  }

  function scatter(i) {
    return { dx: (i % 4) * 30, dy: Math.floor(i / 4) * 30 };
  }

  function addConnector() {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.connectors.length);
    const conn = HSchema.addConnector(state, {
      x: c.x - 300 + s.dx, y: c.y - 120 + s.dy, pinCount: 4
    });
    onChange('konektor-ekle');
    setSelection({ type: 'connector', id: conn.id });
    return conn;
  }

  function addTerminal(type) {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.terminals.length);
    const t = HSchema.addTerminal(state, { type: type || 'ring', x: c.x + 180 + s.dx, y: c.y + s.dy });
    onChange('terminal-ekle');
    setSelection({ type: 'terminal', id: t.id });
    return t;
  }

  function addNode(type) {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.nodes.length);
    const n = HSchema.addNode(state, { type: type || 'breakout', x: c.x + s.dx, y: c.y + 140 + s.dy });
    onChange('nokta-ekle');
    setSelection({ type: 'node', id: n.id });
    return n;
  }

  function addComponent(type) {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.components.length);
    const comp = HSchema.addComponent(state, { type: type || 'diode', x: c.x - 40 + s.dx, y: c.y + 220 + s.dy });
    onChange('eleman-ekle');
    setSelection({ type: 'component', id: comp.id });
    return comp;
  }

  /* ---- Çoğaltma ---- */

  const DUP_OFFSET = 40;
  const ID_PREFIX = { connector: 'conn', terminal: 'term', node: 'node', component: 'comp' };

  /* "J12" -> "J" ; sondaki sayı atılır, kalan yoksa 'X' */
  function refDesPrefix(refDes) {
    const p = String(refDes == null ? '' : refDes).replace(/\d+$/, '');
    return p || 'X';
  }

  /* Seçili VARLIKLARIN kopyasını yanına koyar.
   *
   * Kablolar bilerek kopyalanmaz: iki ucu aynı pinlere bağlı ikinci bir kablo
   * elektriksel olarak anlamsızdır ve kural denetiminde çift bağlantı hatası
   * üretir. Kopyanın kavite kimlikleri yenilenir, yoksa iki konektör aynı pin
   * kimliklerini paylaşır ve kablolar yanlış uca bağlanmış görünür. */
  function duplicateEntities(list) {
    const state = getState();
    const created = [];
    (list || []).forEach((s) => {
      if (!s || s.type === 'wire') return;
      const src = HSchema.findEntity(state, s.type, s.id);
      const coll = HSchema.COLLECTIONS[s.type];
      if (!src || !coll || !Array.isArray(state[coll])) return;

      const copy = HSchema.clone(src);
      copy.id = HSchema.nextId(ID_PREFIX[s.type] || 'obj');
      copy.refDes = HSchema.nextRefDes(state, refDesPrefix(src.refDes));
      copy.x = (Number(src.x) || 0) + DUP_OFFSET;
      copy.y = (Number(src.y) || 0) + DUP_OFFSET;
      if (Array.isArray(copy.pins)) {
        copy.pins.forEach((p) => { p.id = HSchema.nextId('pin'); });
        if (copy.shell && copy.shell.present) {
          const sp = copy.pins.find((p) => p.isShell);
          copy.shell.pinId = sp ? sp.id : null;
        }
      }
      state[coll].push(copy);
      created.push({ type: s.type, id: copy.id });
    });
    if (!created.length) return 0;
    onChange('cogalt');
    setSelections(created);
    return created.length;
  }

  /* ---- Damar grubu komutları (sağ tık menüsü) ----
   *
   * Grup mantığı YENİDEN YAZILMAZ: denetçideki "Bükümlü Çift Yap" düğmesiyle
   * birebir aynı şema API'si (HSchema.validateWireGroup / addWireGroup)
   * çağrılır; buradaki tek fark komutun nereden tetiklendiğidir. */

  const GROUP_CMD_LABELS = {
    'twisted-pair': 'Bükümlü Çift Yap',
    'twisted-triple': 'Bükümlü Üçlü Yap',
    'twisted-quad': 'Bükümlü Dörtlü Yap',
    'bundle': 'Demet Olarak Grupla',
    'shielded-group': 'Ortak Ekranlı Grup Yap'
  };

  function selectedWireIds() {
    return selections.filter((s) => s.type === 'wire').map((s) => s.id);
  }

  /* [{ type, label, ok, reason }] — seçili kablolar için uygulanabilir gruplar */
  function groupCommands(state, wireIds) {
    if (!window.HSchema || !HSchema.WIRE_GROUP_TYPES || wireIds.length < 2) return [];
    return HSchema.WIRE_GROUP_TYPES.map((def) => {
      const probe = { id: '__yeni__', type: def.id, wireIds: wireIds };
      let val = { ok: false, errors: ['doğrulanamadı'] };
      try { val = HSchema.validateWireGroup(state, probe); } catch (e) { /* yoksay */ }
      return {
        type: def.id,
        label: GROUP_CMD_LABELS[def.id] || (def.tr.split(' (')[0] + ' Yap'),
        ok: !!val.ok,
        reason: val.ok ? def.tr : (val.errors || []).join(' · ')
      };
    });
  }

  function createWireGroup(type, wireIds) {
    const state = getState();
    const g = HSchema.addWireGroup(state, { type: type, wireIds: wireIds });
    onChange('grup-olustur');
    toast(HSchema.wireGroupLabel(state, g) + ' oluşturuldu.');
    return g;
  }

  /* Kabloyu üye olduğu tüm gruplardan çıkarır. */
  function detachWireFromGroups(wireId) {
    const state = getState();
    const groups = HSchema.groupsOfWire(state, wireId);
    if (!groups.length) return 0;
    HSchema.detachWiresFromGroups(state, [wireId]);
    onChange('gruptan-cikar');
    toast('Kablo ' + groups.length + ' gruptan çıkarıldı; kablo silinmedi.');
    return groups.length;
  }

  /* Seçili olan her şeyi siler ve silinen öğe sayısını döndürür. Önce
   * kablolar temizlenir; varlık silindiğinde ona bağlı kablolar zaten
   * HSchema.removeEntity tarafından kaldırılır. */
  function deleteSelection() {
    if (!selections.length) return 0;
    const state = getState();
    const list = selections.slice();
    let n = 0;

    list.forEach((s) => {
      if (s.type !== 'wire') return;
      if (!HSchema.findWire(state, s.id)) return;
      HSchema.removeWire(state, s.id);
      n++;
    });
    list.forEach((s) => {
      if (s.type === 'wire') return;
      if (!HSchema.findEntity(state, s.type, s.id)) return;
      HSchema.removeEntity(state, s.type, s.id);
      n++;
    });

    if (!n) return 0;
    selections = [];
    if (onSelectionChange) onSelectionChange(null);
    onChange('sil');
    return n;
  }

  /* ================= Hazır kablaj (ready-made assembly) =================
   *
   * İki senaryo vardır:
   *   A) Kanvastaki bir konektöre sağ tıklanır -> o konektöre uygun katalog
   *      kablosu ve kablonun diğer ucundaki karşı konektör eklenir.
   *   B) Boşluğa sağ tıklanır -> iki ucu da konektörlü, KENDİ BAŞINA DURAN bir
   *      takım eklenir. Projenin geri kalanına bağlanması zorunlu değildir;
   *      kullanıcı yalnızca uzunluğunu girip bırakabilir.
   *
   * Veri kurulumunun tamamı HCables.createAssembly içindedir; burada yalnızca
   * kanvas yerleşimi, seçim ve kullanıcı bildirimi yapılır. İşlem tek bir
   * onChange ile bitirilir, böylece Ctrl+Z tek seferde geri alır.
   */

  const ASM_GAP = 420;              /* iki uç arasındaki yatay açıklık */
  const ASM_MARGIN = 40;            /* boş yer ararken varlıklara bırakılan pay */
  const ASM_BOX_H = 280;            /* yer ararken kullanılan kaba konektör yüksekliği */

  function toast(msg, kind, ms) {
    if (window.HApp && HApp.toast) HApp.toast(msg, kind || null, ms);
  }

  /* Bir varlığın "dolu" saydığımız alanı: kutusu + aksesuar satırı + pay. */
  function occupiedBox(state, kind, obj) {
    const b = entityBox(state, kind, obj);
    return {
      x: b.x - ASM_MARGIN, y: b.y - ASM_MARGIN,
      w: b.w + ASM_MARGIN * 2,
      h: b.h + (kind === 'connector' ? 26 : 0) + ASM_MARGIN * 2
    };
  }

  /* İstenen noktadan başlayarak, var olan hiçbir öğenin üstüne binmeyen ilk
   * ızgara noktasını döndürür. skipIds içindeki varlıklar yok sayılır. */
  function findFreeSpot(state, x0, y0, w, h, skipIds) {
    const skip = skipIds || [];
    const boxes = [];
    HSchema.placedEntities(state).forEach((it) => {
      if (skip.indexOf(it.obj.id) >= 0) return;
      boxes.push(occupiedBox(state, it.kind, it.obj));
    });
    const stepX = w + 60;
    const stepY = h + 50;
    for (let row = 0; row < 24; row++) {
      for (let col = 0; col < 8; col++) {
        /* Kırpma 0'dan değil dünya sınırından yapılır: çizimin tamamı
         * negatif bölgeye taşınmışsa yeni takım da oraya konabilmelidir. */
        const x = snapVal(clampWorld(x0 + col * stepX));
        const y = snapVal(clampWorld(y0 + row * stepY));
        const cand = { x: x, y: y, w: w, h: h };
        if (!boxes.some((b) => rectsOverlap(b, cand))) return { x: x, y: y };
      }
    }
    return { x: snapVal(clampWorld(x0)), y: snapVal(clampWorld(y0 + 24 * stepY)) };
  }

  /* Takım kurulduktan sonraki ortak son işlemler: bildirim, seçim, geri alma. */
  function finishAssembly(state, res, cableId) {
    if (!res) { toast('Hazır kablaj eklenemedi: katalog kaydı bulunamadı.', 'error'); return null; }

    /* Etiket kablo kimliğini taşır: art arda eklenen iki takım geçmişte
     * birleşmez, her biri ayrı Ctrl+Z adımı olur. */
    onChange('hazir-kablaj-' + cableId);

    const first = res.wires[0];
    if (first) setSelection({ type: 'wire', id: first.id });
    else setSelections(res.createdConnectors.map((c) => ({ type: 'connector', id: c.id })));

    const sig = res.wires.filter((w) => !w.shielded || w.conductorId).length;
    toast(res.cable.refDes + ' hazır kablajı eklendi: ' + res.connectorA.refDes + ' ↔ ' +
      res.connectorB.refDes + ' · ' + res.entry.name + ' · ' + res.wires.length + ' damar · ' +
      res.lengthMm + ' mm.', null, 4600);
    res.notes.forEach((n) => toast(n, 'warn', 6000));

    /* Bağımsız takım projeyi iki parçaya böler; bu BEKLENEN davranıştır,
     * engellenmez — kullanıcı yalnızca bilgilendirilir. */
    if (window.HDrc && HDrc.harnessGroups) {
      const groups = HDrc.harnessGroups(state);
      if (groups.length > 1) {
        toast('Bu takım henüz ana demete bağlı değil; Kural Denetimi\'nde uyarı görürsünüz.', 'warn', 6500);
      }
    }
    return res;
  }

  /* Senaryo A — var olan konektörden. */
  function addReadyAssemblyFrom(connId, cableId, lengthMm) {
    const state = getState();
    const conn = HSchema.findConnector(state, connId);
    if (!conn || !window.HCables) return null;

    const box = entityBox(state, 'connector', conn);
    const spot = findFreeSpot(state, box.x + box.w + 190, box.y, CONN_W, ASM_BOX_H, [conn.id]);
    const res = HCables.createAssembly(state, {
      cableId: cableId,
      sourceConnectorId: conn.id,
      lengthMm: lengthMm,
      bx: spot.x, by: spot.y
    });
    return finishAssembly(state, res, cableId);
  }

  /* Senaryo B — boşluktan, kendi başına duran takım. */
  function addReadyAssembly(cableId, lengthMm, at) {
    const state = getState();
    if (!window.HCables) return null;
    const start = at || viewCenter();
    const spot = findFreeSpot(state, start.x, start.y, ASM_GAP + CONN_W, ASM_BOX_H, []);
    const res = HCables.createAssembly(state, {
      cableId: cableId,
      lengthMm: lengthMm,
      x: spot.x, y: spot.y,
      bx: spot.x + ASM_GAP, by: spot.y,
      gap: ASM_GAP
    });
    return finishAssembly(state, res, cableId);
  }

  /* ================= Otomatik yerleşim (auto layout) =================
   *
   * İHTİYAÇ: elle taşınan kutular zamanla dağılıyor; tek düğmeyle okunabilir
   * bir düzene dönmek isteniyor. Yerleşim KİLİT DEĞİLDİR — sonuç yalnızca
   * yeni koordinatlardır: kullanıcı hemen ardından her şeyi elle taşımaya
   * devam edebilir, tek Ctrl+Z ile de eski düzene döner.
   *
   * NEDEN KATMANLI (layered) YERLEŞİM:
   *   · Bir kablo demeti doğası gereği yönlüdür (kaynak konektör → ara nokta
   *     → hedef konektör). Katmanlı yerleşim bu akışı soldan sağa okunur
   *     kılar; teknik çizim geleneğine de uyar.
   *   · Kuvvet tabanlı (force-directed) yerleşim daha "organik" durur ama
   *     rastgele başlangıç ve yinelemeli gevşetme ister: aynı proje iki kez
   *     farklı çıkar. Burada DETERMİNİZM şarttır (aynı proje → aynı sonuç),
   *     bu yüzden tercih edilmedi.
   *
   * ADIMLAR:
   *   1. Kablolardan bağlantı grafiği kurulur (uç → varlık).
   *   2. Birbirine bağlı olmayan parçalar ayrılır; her biri kendi BANDINA
   *      (alt alta duran blok) yerleşir. Hiç kablosu olmayan öğeler en alta,
   *      ayrı bir "serbest öğeler" ızgarasına konur.
   *   3. Her bantta çift BFS ile grafiğin en uzun ekseni bulunur (ağaç çapı
   *      kalıbı); o uçtan hesaplanan derinlik SÜTUN numarası olur.
   *   4. Sütun içi satır sırası, komşuların y ORTANCASINA göre birkaç
   *      ileri-geri geçişte düzeltilir — kablo kesişmelerini azaltan klasik
   *      Sugiyama adımı.
   *   5. Kutular gerçek boyutlarıyla (konektör yüksekliği pin sayısına bağlı)
   *      üst üste binmeyecek şekilde istiflenir ve ızgaraya yapıştırılır.
   *
   * Her sıralamada eşitlik, varlığın proje içindeki SABİT sırasıyla bozulur;
   * algoritmanın hiçbir yerinde rastgelelik yoktur.
   */

  const AL_COL_GAP = 160;        /* sütunlar arası yatay boşluk */
  const AL_ROW_GAP = 40;         /* aynı sütunda kutular arası dikey boşluk */
  const AL_BAND_GAP = 120;       /* ayrı demet blokları arası dikey boşluk */
  const AL_ORIGIN_X = 80;        /* yerleşimin sol üst başlangıcı */
  const AL_ORIGIN_Y = 80;
  const AL_FREE_COLS = 6;        /* bağlantısız öğe ızgarasının sütun sayısı */
  const AL_PASSES = 4;           /* ortanca sıralamasının ileri-geri geçiş sayısı */

  /* Yerleşimde bir varlığın kapladığı alan.
   *
   * computeLayout() BİLEREK kullanılmaz: o, kutunun genişliğini pinlerin
   * hangi kenara düştüğüne — yani MEVCUT konumlara — bakarak hesaplar;
   * yerleşim ise konumları daha yeni belirleyecektir (tavuk-yumurta). Ayrıca
   * layoutCache'i doldurur, bu da saf fonksiyon olma sözünü bozardı. Onun
   * yerine konumdan bağımsız, kutunun dışına taşan etiketleri de kapsayan
   * kaba bir alan kullanılır.
   *
   * ox/oy: alanın sol üst köşesinden varlığın SAKLANAN (x,y) noktasına olan
   * kayma. Demet noktasında (x,y) merkezdir, diğerlerinde sol üst köşedir. */
  function arrangeFootprint(kind, obj) {
    if (kind === 'connector') {
      const rows = Math.max(((obj && obj.pins) || []).length, 1);
      /* +26: kutunun altındaki aksesuar satırı (fitToView de bunu ekler) */
      return { w: CONN_W, h: TITLE_H + PAD_TOP + rows * ROW_H + PAD_BOTTOM + 26, ox: 0, oy: 0 };
    }
    if (kind === 'component') return { w: COMP_W + 60, h: COMP_H + 36, ox: 30, oy: 18 };
    if (kind === 'node') {
      return { w: NODE_R * 2 + 60, h: NODE_R * 2 + 44, ox: NODE_R + 30, oy: NODE_R + 22 };
    }
    /* terminal ve bilinmeyen türler */
    return { w: TERM_W + 60, h: TERM_H + 36, ox: 30, oy: 18 };
  }

  /* Sayı dizisinin ortancası (boşsa null). */
  function medianOf(vals) {
    if (!vals.length) return null;
    const s = vals.slice().sort((a, b) => a - b);
    const m = s.length >> 1;
    return (s.length % 2) ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  /* SAF HESAP — DOM'a hiç dokunmaz, state'i DEĞİŞTİRMEZ.
   *
   * Dönen değer: { varlıkId: { x, y, box: { x, y, w, h } } }
   *   x / y : varlığın SAKLANACAĞI koordinat (obj.x / obj.y ile aynı anlam)
   *   box   : o varlık için ayrılan alan — çakışma denetimi buradan yapılır.
   *
   * Boş projede boş nesne döner; tek öğeli projede de çökmez. */
  function autoArrangePositions(state) {
    const out = {};
    if (!state || !window.HSchema) return out;
    const items = HSchema.placedEntities(state);
    if (!items.length) return out;

    /* Proje içindeki sabit sıra: tüm eşitlik bozucuların ve determinizmin
     * tek dayanağı budur. */
    const order = new Map();
    const info = new Map();
    items.forEach((it, i) => {
      order.set(it.obj.id, i);
      info.set(it.obj.id, { kind: it.kind, box: arrangeFootprint(it.kind, it.obj) });
    });

    /* --- 1) Bağlantı grafiği --- */
    const adj = new Map();
    items.forEach((it) => adj.set(it.obj.id, []));
    (state.wires || []).forEach((w) => {
      const a = w && w.endA, b = w && w.endB;
      if (!a || !b || !a.refId || !b.refId) return;
      if (a.refId === b.refId) return;               /* kendine dönen kablo */
      if (!adj.has(a.refId) || !adj.has(b.refId)) return;  /* kopuk uç referansı */
      adj.get(a.refId).push(b.refId);
      adj.get(b.refId).push(a.refId);
    });
    /* Komşu listeleri tekilleştirilip sabit sıraya çekilir: aynı iki varlık
     * arasındaki birden çok kablo yerleşimi değiştirmez. */
    adj.forEach((list, id) => {
      const seenN = new Set();
      const uniq = [];
      list.forEach((n) => { if (!seenN.has(n)) { seenN.add(n); uniq.push(n); } });
      uniq.sort((p, q) => order.get(p) - order.get(q));
      adj.set(id, uniq);
    });

    /* --- 2) Ayrı demet parçaları --- */
    const visited = new Set();
    const bands = [];      /* kablolarla birbirine bağlı parçalar */
    const loose = [];      /* hiç kablosu olmayan öğeler */
    items.forEach((it) => {
      const id = it.obj.id;
      if (visited.has(id)) return;
      visited.add(id);
      if (!adj.get(id).length) { loose.push(id); return; }
      const comp = [];
      const stackIds = [id];
      while (stackIds.length) {
        const cur = stackIds.pop();
        comp.push(cur);
        adj.get(cur).forEach((n) => {
          if (visited.has(n)) return;
          visited.add(n);
          stackIds.push(n);
        });
      }
      comp.sort((p, q) => order.get(p) - order.get(q));
      bands.push(comp);
    });

    /* Verilen düğümden BFS: en uzak düğüm ve tüm uzaklıklar. Eşit uzaklıkta
     * sabit sıradaki ilk düğüm seçilir (determinizm). */
    function farthest(from) {
      const dist = new Map([[from, 0]]);
      const q = [from];
      let best = from;
      for (let i = 0; i < q.length; i++) {
        const cur = q[i];
        const d = dist.get(cur);
        if (d > dist.get(best) || (d === dist.get(best) && order.get(cur) < order.get(best))) best = cur;
        adj.get(cur).forEach((n) => {
          if (dist.has(n)) return;
          dist.set(n, d + 1);
          q.push(n);
        });
      }
      return { node: best, dist: dist };
    }

    /* --- 3) Sütunlar: çift BFS ile en uzun eksenin bir ucundan derinlik --- */
    function columnsOf(comp) {
      const root = farthest(comp[0]).node;
      const dist = farthest(root).dist;
      const cols = [];
      comp.forEach((id) => {
        const d = dist.has(id) ? dist.get(id) : 0;
        if (!cols[d]) cols[d] = [];
        cols[d].push(id);
      });
      for (let i = 0; i < cols.length; i++) if (!cols[i]) cols[i] = [];
      cols.forEach((c) => c.sort((p, q) => order.get(p) - order.get(q)));
      return cols;
    }

    /* Bir sütunun yüksekliği (boşluklar dahil) */
    function colHeight(col) {
      return col.reduce((a, id, i) => a + info.get(id).box.h + (i ? AL_ROW_GAP : 0), 0);
    }

    /* Sütunu bandın dikey ortasına hizalayarak istifler; kutu merkezlerini
     * cy haritasına yazar. */
    function stackColumn(col, centerY, cy) {
      let y = centerY - colHeight(col) / 2;
      col.forEach((id) => {
        const b = info.get(id).box;
        cy.set(id, y + b.h / 2);
        y += b.h + AL_ROW_GAP;
      });
    }

    function place(id, bx, by) {
      const b = info.get(id).box;
      const sx = snapVal(bx + b.ox);
      const sy = snapVal(by + b.oy);
      out[id] = { x: sx, y: sy, box: { x: sx - b.ox, y: sy - b.oy, w: b.w, h: b.h } };
    }

    let bandTop = AL_ORIGIN_Y;

    bands.forEach((comp) => {
      const cols = columnsOf(comp);
      const bandH = cols.reduce((a, c) => Math.max(a, colHeight(c)), 0);
      const centerY = bandTop + bandH / 2;

      const cy = new Map();
      cols.forEach((c) => stackColumn(c, centerY, cy));

      /* --- 4) Ortanca geçişleri: kesişmeleri azalt ---
       * Her sütun, komşu sütundaki bağlantı noktalarının ortancasına göre
       * yeniden sıralanır; sıra değişince istif yenilenir. Geçişler bir ileri
       * bir geri yapılır ki bilgi grafiğin iki yönünde de yayılsın. */
      for (let pass = 0; pass < AL_PASSES; pass++) {
        const fwd = (pass % 2) === 0;
        for (let k = 1; k < cols.length; k++) {
          const ci = fwd ? k : (cols.length - 1 - k);
          const ref = fwd ? ci - 1 : ci + 1;
          if (ref < 0 || ref >= cols.length) continue;
          const refSet = new Set(cols[ref]);
          const keyed = cols[ci].map((id) => {
            const vals = adj.get(id).filter((n) => refSet.has(n)).map((n) => cy.get(n));
            const m = medianOf(vals);
            /* Komşusu olmayan düğüm yerinde kalsın diye kendi y'si anahtar olur. */
            return { id: id, key: (m == null ? cy.get(id) : m) };
          });
          keyed.sort((a, b) => (a.key - b.key) || (order.get(a.id) - order.get(b.id)));
          cols[ci] = keyed.map((e) => e.id);
          stackColumn(cols[ci], centerY, cy);
        }
      }

      /* --- 5) Sütunları soldan sağa yerleştir --- */
      let x = AL_ORIGIN_X;
      cols.forEach((col) => {
        const w = col.reduce((a, id) => Math.max(a, info.get(id).box.w), 0);
        col.forEach((id) => {
          const b = info.get(id).box;
          /* Dar kutular sütunun ortasına hizalanır. */
          place(id, x + (w - b.w) / 2, cy.get(id) - b.h / 2);
        });
        x += w + AL_COL_GAP;
      });

      bandTop += bandH + AL_BAND_GAP;
    });

    /* --- Bağlantısız öğeler: en altta düzenli bir ızgara --- */
    if (loose.length) {
      const cellW = loose.reduce((a, id) => Math.max(a, info.get(id).box.w), 0) + AL_COL_GAP;
      let rowTop = bandTop;
      for (let i = 0; i < loose.length; i += AL_FREE_COLS) {
        const row = loose.slice(i, i + AL_FREE_COLS);
        const rowH = row.reduce((a, id) => Math.max(a, info.get(id).box.h), 0);
        row.forEach((id, j) => place(id, AL_ORIGIN_X + j * cellW, rowTop));
        rowTop += rowH + AL_ROW_GAP;
      }
    }

    return out;
  }

  /* Alt bardaki durum satırı. app.js'teki setStatus dışa açılmadığı için
   * hedef metin düğümü doğrudan yazılır; eleman yoksa (test ortamı) sessizce
   * geçilir. */
  function setStatusText(msg) {
    const e = document.getElementById('statusText');
    if (e) e.textContent = msg;
  }

  /* Saf hesabın sonucunu kanvasa uygular. Tek onChange ile bittiği için
   * Ctrl+Z yerleşimi TEK ADIMDA geri alır. Uygulandıktan sonra hiçbir şey
   * kilitlenmez: her öğe yine elle taşınabilir. */
  function autoArrange() {
    const state = getState();
    const pos = autoArrangePositions(state);
    const ids = Object.keys(pos);
    if (!ids.length) {
      setStatusText('Otomatik yerleşim: kanvasta düzenlenecek öğe yok.');
      toast('Kanvasta düzenlenecek öğe yok.', 'warn');
      return 0;
    }

    let moved = 0;
    HSchema.placedEntities(state).forEach((it) => {
      const p = pos[it.obj.id];
      if (!p) return;
      if (it.obj.x === p.x && it.obj.y === p.y) return;
      it.obj.x = p.x;
      it.obj.y = p.y;
      moved++;
    });

    if (!moved) {
      setStatusText('Otomatik yerleşim: düzen zaten güncel (' + ids.length + ' öğe).');
      toast('Yerleşim zaten düzenli.');
      return 0;
    }

    onChange('otomatik-yerlesim');
    fitToView();
    setStatusText('Otomatik yerleşim uygulandı — ' + moved + ' öğe yeniden konumlandırıldı. ' +
      'Ctrl+Z ile geri alabilir, öğeleri elle taşımaya devam edebilirsiniz.');
    toast(moved + ' öğe yeniden yerleştirildi.');
    return moved;
  }

  /* ================= Sağ tık menüsü =================
   *
   * Menü index.html'e gömülmez; kanvasın üstünde konumlanan geçici bir DOM
   * katmanı olarak burada kurulur. Görsel dili araç çubuğundaki .dropdown-menu
   * ile aynıdır. Dışarı tıklama, Esc, tekerlek ve pencere boyutu değişimi
   * menüyü kapatır.
   */

  let ctxMenu = null;               /* açık menünün kök elemanı */
  let ctxLengthMm = 1000;           /* son girilen takım uzunluğu (varsayılan) */

  function closeContextMenu() {
    if (!ctxMenu) return;
    if (ctxMenu.parentNode) ctxMenu.parentNode.removeChild(ctxMenu);
    ctxMenu = null;
    document.removeEventListener('mousedown', onCtxOutside, true);
    document.removeEventListener('keydown', onCtxKey, true);
    window.removeEventListener('resize', closeContextMenu);
  }

  function onCtxOutside(e) {
    if (ctxMenu && ctxMenu.contains(e.target)) return;
    closeContextMenu();
  }

  /* Menüdeki seçilebilir (etkin) girdiler */
  function ctxItems() {
    if (!ctxMenu) return [];
    return Array.prototype.filter.call(
      ctxMenu.querySelectorAll('button.dropdown-item'), (b) => !b.disabled);
  }

  /* Klavye: Esc kapatır, ok tuşları gezinir, Enter çalıştırır.
   * Uzunluk kutusundayken ok tuşları sayıyı değiştirsin diye metin alanında
   * gezinme devralınmaz. */
  function onCtxKey(e) {
    if (!ctxMenu) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      closeContextMenu();
      return;
    }
    if (isTypingTarget(e.target)) return;

    const items = ctxItems();
    if (!items.length) return;
    const idx = items.indexOf(document.activeElement);

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      const next = idx < 0
        ? items[dir > 0 ? 0 : items.length - 1]
        : items[(idx + dir + items.length) % items.length];
      if (next) next.focus();
      return;
    }
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      e.stopPropagation();
      items[e.key === 'Home' ? 0 : items.length - 1].focus();
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && idx >= 0) {
      e.preventDefault();
      e.stopPropagation();
      items[idx].click();
    }
  }

  function ctxEl(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* opts.keepOpen: menüyü kapatmadan çalıştırır. Sayfa değiştiren girdiler
   * (katalog listesi, geri) bunu kullanır; menü kapatılsaydı sayfa DOM'dan
   * kopmuş bir eleman üzerine kurulur ve hiç görünmezdi. */
  function ctxItem(label, hint, onPick, opts) {
    const b = ctxEl('button', 'dropdown-item');
    b.type = 'button';
    b.appendChild(ctxEl('span', null, label));
    if (hint) b.appendChild(ctxEl('span', 'ctx-item-hint', hint));
    if (opts && opts.title) b.title = opts.title;
    if (opts && opts.disabled) {
      b.disabled = true;
      b.classList.add('ctx-disabled');
      return b;
    }
    b.addEventListener('click', () => {
      if (!(opts && opts.keepOpen)) closeContextMenu();
      onPick();
    });
    return b;
  }

  /* Uzunluk alanı: menü içinde durur, seçim yapılınca o değer kullanılır. */
  function ctxLengthRow() {
    const wrap = ctxEl('div', 'ctx-len-row');
    wrap.appendChild(ctxEl('label', null, 'Uzunluk (mm)'));
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.min = '1';
    inp.step = '10';
    inp.value = String(ctxLengthMm);
    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      if (v > 0) ctxLengthMm = Math.round(v);
    });
    wrap.appendChild(inp);
    return wrap;
  }

  /* Katalog listesi sayfası. pick(cableId) seçilen kaydı alır. */
  function ctxCatalogPage(body, opts) {
    body.appendChild(ctxEl('div', 'dropdown-head', opts.title || 'Hazır Kablaj Ekle'));
    body.appendChild(ctxLengthRow());

    if (opts.recommended) {
      const e = HCables.findById(opts.recommended);
      if (e) {
        body.appendChild(ctxEl('div', 'dropdown-head', 'Önerilen — konektöre uygun'));
        body.appendChild(ctxItem(e.name, e.conductorCount + ' damar', () => opts.pick(e.id)));
        body.appendChild(ctxEl('div', 'dropdown-sep'));
      }
    }

    HCables.categories().forEach((cat) => {
      const list = HCables.byCategory(cat).filter((e) => e.id !== opts.recommended);
      if (!list.length) return;
      body.appendChild(ctxEl('div', 'dropdown-head', HCables.categoryLabel(cat)));
      list.forEach((e) => {
        const asm = HCables.assembliesForCable(e.id)[0];
        const lib = asm && window.HLibrary ? HLibrary.findById(asm.connectorId) : null;
        body.appendChild(ctxItem(e.name,
          e.conductorCount + ' damar' + (lib ? ' · ' + lib.name + ' uçlu' : ''),
          () => opts.pick(e.id)));
      });
    });
  }

  /* Menüyü kurar ve ekranda konumlandırır. */
  function openContextMenu(clientX, clientY, hit) {
    closeContextMenu();
    const state = getState();
    const menu = ctxEl('div', 'ctx-menu');
    ctxMenu = menu;

    /* Menüyü tıklama noktasına yerleştirir, ekran dışına taşmasını engeller.
     * Sayfa değişince menünün boyu değiştiği için HER SAYFADA yeniden çağrılır;
     * yoksa uzun katalog listesi pencerenin altından taşar. */
    const place = () => {
      if (!menu.parentNode) return;
      menu.style.left = '0px';
      menu.style.top = '0px';
      const r = menu.getBoundingClientRect();
      menu.style.left = Math.max(6, Math.min(clientX, window.innerWidth - r.width - 8)) + 'px';
      menu.style.top = Math.max(6, Math.min(clientY, window.innerHeight - r.height - 8)) + 'px';
    };

    /* Menü içeriği iki "sayfa" arasında geçiş yapabilir (kök / katalog). */
    const showPage = (builder) => {
      menu.innerHTML = '';
      builder(menu);
      menu.scrollTop = 0;
      place();
    };

    const backRow = (body) => {
      const back = ctxItem('‹ Geri', null, () => showPage(rootPage), { keepOpen: true });
      back.classList.add('ctx-back');
      body.appendChild(back);
    };

    const catalogPage = (opts) => showPage((body) => {
      backRow(body);
      ctxCatalogPage(body, opts);
    });

    /* Tip listesi alt sayfası (terminal / nokta / eleman tipleri) */
    const typePage = (opts) => showPage((body) => {
      backRow(body);
      body.appendChild(ctxEl('div', 'dropdown-head', opts.title));
      (opts.list || []).forEach((t) => {
        body.appendChild(ctxItem(t.tr, opts.hint || null, () => opts.pick(t.id)));
      });
    });

    /* Kütüphane kaydı uygulama alt sayfası (konektör) */
    /* Kütüphane kaydı uygulama alt sayfası (konektör)
     *
     * Liste artık KONEKTÖRÜN PİN SAYISINA göre gruplanır: uyanlar üstte,
     * pin sayısı bilinmeyenler ayrı ve nötr bir grupta, farklı pin sayılı
     * olanlar en altta. Gruplama ve gerekçe libraryMenuGroups'tan gelir;
     * buradaki iş yalnızca çizmektir.
     *
     * HİÇBİR KAYIT FİLTRELENMEZ. Uymayan kaydı gizlemek daha temiz bir liste
     * verirdi ama kullanıcı bilerek 4 pinli bir kutuya 9 pinli bir kayıt
     * uygulamak isteyebilir (kayıt uygulandıktan sonra pin sayısını o
     * belirler); göremediği şeyi seçemez. */
    const libraryPage = (conn) => showPage((body) => {
      backRow(body);
      const pinCount = HSchema.signalPins(conn).length;
      body.appendChild(ctxEl('div', 'dropdown-head',
        conn.refDes + ' — Kütüphaneden Uygula · ' + pinCount + ' pin'));
      if (!window.HLibrary) {
        body.appendChild(ctxEl('div', 'ctx-item-hint', 'Kütüphane yüklenmedi.'));
        return;
      }
      const groups = libraryMenuGroups(HLibrary.all(), pinCount);
      groups.forEach((grp, gi) => {
        if (gi) body.appendChild(ctxEl('div', 'dropdown-sep'));
        body.appendChild(ctxEl('div', 'dropdown-head', grp.title + ' (' + grp.items.length + ')'));
        grp.items.forEach((r) => {
          const e = r.entry;
          const pn = [e.manufacturer, e.partPattern].filter(Boolean).join(' · ');
          const it = ctxItem(e.name, r.reason || pn, () => {
            HLibrary.applyToConnector(conn, e);
            onChange('kutuphane-uygula');
            toast(conn.refDes + ' konektörüne "' + e.name + '" kaydı uygulandı.');
          });
          it.classList.add('ctx-lib', 'ctx-fit-' + r.fit);
          /* Rozet SATIRIN SONUNA eklenir ama CSS ile sağ üste konumlanır:
           * satır zaten dikey akışlı (ad / gerekçe), rozeti araya sokmak
           * insertBefore gerektirirdi ve akışı bozardı.
           *
           * Rozet METNİ kısa olmak ZORUNDA: sabit genişlikte, tek satırlık
           * bir alan. Modülün tam ifadesi ("Bu pin sayısını desteklemiyor")
           * oraya sığmaz, o yüzden ipucu olarak eklenir — sözlük yine tek,
           * yalnızca kısaltılmış hâli gösteriliyor. */
          const badge = ctxEl('span', 'ctx-fit-badge', FIT_TR[r.fit] || r.fit);
          badge.title = fitLabel(r.fit);
          it.appendChild(badge);
          if (r.reason && pn) it.appendChild(ctxEl('span', 'ctx-lib-pn', pn));
          body.appendChild(it);
        });
      });
    });

    /* --- Ortak bölümler --- */

    const addGroupCommands = (body, wireIds) => {
      const cmds = groupCommands(state, wireIds);
      if (!cmds.length) return false;
      body.appendChild(ctxEl('div', 'dropdown-head', 'Damar Grubu (' + wireIds.length + ' kablo)'));
      cmds.forEach((c) => {
        body.appendChild(ctxItem(c.label, c.ok ? null : c.reason,
          () => createWireGroup(c.type, wireIds),
          { disabled: !c.ok, title: c.reason }));
      });
      return true;
    };

    const addFitRow = (body) => {
      body.appendChild(ctxEl('div', 'dropdown-sep'));
      body.appendChild(ctxItem('Ekrana Sığdır', 'Ctrl+0', () => fitToView()));
    };

    const addDeleteRow = (body, sel, label) => {
      const del = ctxItem(label || 'Sil', null, () => {
        if (sel) setSelections(sel);
        const n = deleteSelection();
        if (n) toast(n > 1 ? (n + ' öğe silindi.') : 'Seçili öğe silindi.');
      });
      del.classList.add('ctx-danger');
      body.appendChild(del);
    };

    /* --- "Aynı Adı Yay" (pin noktasına sağ tık) ---
     *
     * Karar core/pinpropagate.js'te verilir; buradaki iş yalnızca SAYIYI
     * göstermek ve ÇAKIŞMA varsa onay almaktır. Kaç uca yazılacağı satırın
     * altında peşinen yazar: kullanıcı, tıklamadan önce işlemin büyüklüğünü
     * görmelidir — geri alınabilir olması yeterli değil, şaşırtmamalı. */
    const runPropagate = (end, p) => {
      let overwrite = false;
      if (p.conflicts.length) {
        const shown = p.conflicts.slice(0, 8)
          .map((c) => '  · ' + c.label + '  →  "' + c.current + '"').join('\n');
        overwrite = window.confirm(
          p.conflicts.length + ' uçta FARKLI bir sinyal adı var:\n\n' + shown +
          (p.conflicts.length > 8 ? '\n  … (+' + (p.conflicts.length - 8) + ')' : '') +
          '\n\nBunların üzerine "' + p.signal + '" yazılsın mı?\n' +
          'Hayır: yalnızca boş olan ' + p.targets.length + ' uç doldurulur.');
        if (!overwrite && !p.targets.length) { toast('Yayma yapılmadı.'); return; }
      }
      const n = HPinPropagate.apply(getState(), end, { overwrite: overwrite });
      if (!n) { toast('Yazılacak uç kalmadı.'); return; }
      onChange('pin-adi-yay');
      toast(n + ' uca "' + p.signal + '" yazıldı.');
    };

    const addPropagateRow = (body, end) => {
      if (!end || !window.HPinPropagate) return;
      let p = null;
      try { p = HPinPropagate.preview(state, end); } catch (e) { p = null; }
      if (!p) return;

      /* Yapılamıyorsa satır GİZLENMEZ, sebebiyle birlikte sönük gösterilir:
       * "önce ad girin" bilgisi, komutun hiç görünmemesinden yararlıdır. */
      if (!p.ok) {
        body.appendChild(ctxItem('Aynı Adı Yay', p.reason, () => {},
          { disabled: true, title: p.reason }));
        return;
      }
      const bits = [p.targets.length + ' uca yazılacak'];
      if (p.conflicts.length) bits.push(p.conflicts.length + ' çakışma');
      if (p.sameName.length) bits.push(p.sameName.length + ' zaten aynı');
      if (p.skipped.length) bits.push(p.skipped.length + ' atlandı');
      /* Dallanma noktasında durulduysa söylenir; yoksa kullanıcı eksik yayma
       * sanır (bkz. core/pinpropagate.js "DALLANMA NOKTASI YAYMAYI DURDURUR"). */
      if (p.stoppedAtBreakout.length) {
        bits.push(p.stoppedAtBreakout.join(', ') + ' dallanmasında durdu');
      }
      const nothing = !p.targets.length && !p.conflicts.length;
      body.appendChild(ctxItem(
        'Aynı Adı Yay — ' + p.signal,
        bits.join(' · '),
        () => runPropagate(end, p),
        {
          disabled: nothing,
          title: nothing
            ? 'Bu netteki tüm uçlarda ad zaten doğru.'
            : p.source.label + ' pinindeki adı aynı elektriksel netteki uçlara yazar.'
        }));
    };

    const rootPage = (body) => {
      const wireIds = selectedWireIds();
      const entitySel = selections.filter((s) => s.type !== 'wire');
      const multi = selections.length > 1;

      /* --- Çoklu seçim başlığı: grup komutları + toplu işlemler --- */
      if (multi) {
        body.appendChild(ctxEl('div', 'dropdown-head',
          'Seçim · ' + selections.length + ' öğe' +
          (wireIds.length ? ' (' + wireIds.length + ' kablo)' : '')));
        if (wireIds.length >= 2) addGroupCommands(body, wireIds);
        if (entitySel.length) {
          body.appendChild(ctxItem('Seçilenleri Çoğalt', entitySel.length + ' varlık', () => {
            const n = duplicateEntities(entitySel);
            if (n) toast(n + ' öğe çoğaltıldı.');
          }));
        }
        addDeleteRow(body, null, 'Seçilenleri Sil');
        body.appendChild(ctxEl('div', 'dropdown-sep'));
      }

      /* --- Kablo üzerinde --- */
      if (hit && hit.type === 'wire') {
        const w = HSchema.findWire(state, hit.id);
        if (!w) { closeContextMenu(); return; }
        body.appendChild(ctxEl('div', 'dropdown-head', HSchema.computeWireLabel(state, w)));
        body.appendChild(ctxItem('Uçları Yer Değiştir', null, () => {
          const t = w.endA; w.endA = w.endB; w.endB = t;
          onChange('uc-degistir');
        }));

        /* Netteki kabloları topluca seç. Net tanımı olarak EKRANDAKİ net
         * (netsOf / buildNets) kullanılır, core/drc.js'inki değil: kullanıcı
         * seçimin, "Netleri Vurgula" ile sarıya boyanan kümenin AYNISI
         * olmasını bekler. İki farklı "net" göstermek, hangisinin doğru
         * olduğu sorusunu doğururdu. */
        const wireNet = (() => {
          const info = netsOf(state);
          const id = info.byWire[w.id];
          const n = id ? info.nets[id] : null;
          return n ? Array.from(n.wires) : [w.id];
        })();
        body.appendChild(ctxItem('Netteki Kabloları Seç', wireNet.length + ' kablo',
          () => {
            setSelections(wireNet.map((id) => ({ type: 'wire', id: id })));
            toast(wireNet.length + ' kablo seçildi.');
          },
          {
            disabled: wireNet.length < 2,
            title: wireNet.length < 2
              ? 'Bu kablo tek başına bir net; seçilecek başka kablo yok.'
              : 'Bu hatla elektriksel olarak aynı nette olan tüm kabloları seçer.'
          }));
        if (!multi && wireIds.length >= 2) addGroupCommands(body, wireIds);
        const inGroups = HSchema.groupsOfWire(state, w.id);
        if (inGroups.length) {
          body.appendChild(ctxItem('Gruptan Çıkar',
            inGroups.map((g) => g.refDes).join(', '),
            () => detachWireFromGroups(w.id)));
        }
        if (!multi) addDeleteRow(body, [{ type: 'wire', id: w.id }]);
        addFitRow(body);
        return;
      }

      /* --- Konektör üzerinde --- */
      if (hit && hit.type === 'connector') {
        const conn = HSchema.findConnector(state, hit.id);
        if (!conn) { closeContextMenu(); return; }
        const asm = window.HCables ? HCables.readyAssemblyFor(conn.libraryId) : null;
        const rec = asm ? HCables.findById(asm.cableId) : null;

        body.appendChild(ctxEl('div', 'dropdown-head',
          conn.refDes + (conn.name ? ' · ' + conn.name : '')
          + (hit.end ? ' · ' + HSchema.endpointInfo(state, hit.end).short : '')));

        /* Pin noktasına tıklandıysa uca özel komut EN ÜSTTE durur: kullanıcı
         * o küçük noktayı bilerek hedeflediyse aradığı şey odur. */
        if (hit.end) {
          addPropagateRow(body, hit.end);
          body.appendChild(ctxEl('div', 'dropdown-sep'));
        }

        if (rec) {
          body.appendChild(ctxItem('Hazır Kablaj Ekle — ' + rec.name,
            rec.conductorCount + ' damar · ' + ctxLengthMm + ' mm',
            () => addReadyAssemblyFrom(conn.id, rec.id, ctxLengthMm)));
          body.appendChild(ctxItem('Hazır Kablaj Ekle — başka kablo…', 'katalogdan seç',
            () => catalogPage({
              title: conn.refDes + ' için hazır kablaj',
              recommended: rec.id,
              pick: (id) => addReadyAssemblyFrom(conn.id, id, ctxLengthMm)
            }), { keepOpen: true }));
        } else {
          body.appendChild(ctxItem('Hazır Kablaj Ekle…',
            'bu konektör için tanımlı eşleşme yok, katalogdan seçin',
            () => catalogPage({
              title: conn.refDes + ' için hazır kablaj',
              pick: (id) => addReadyAssemblyFrom(conn.id, id, ctxLengthMm)
            }), { keepOpen: true }));
        }
        body.appendChild(ctxEl('div', 'dropdown-sep'));
        body.appendChild(ctxItem('Kütüphaneden Uygula…', 'seri / parça numarası deseni',
          () => libraryPage(conn), { keepOpen: true }));
        body.appendChild(ctxItem('Çoğalt', 'kopyasını yanına koyar', () => {
          if (duplicateEntities([{ type: 'connector', id: conn.id }])) toast('Konektör çoğaltıldı.');
        }));
        body.appendChild(ctxItem('Denetçide Düzenle', null, () => {
          setSelection({ type: 'connector', id: conn.id });
        }));
        if (!multi) addDeleteRow(body, [{ type: 'connector', id: conn.id }]);
        addFitRow(body);
        return;
      }

      /* --- Terminal / nokta / eleman üzerinde --- */
      if (hit) {
        const obj = HSchema.findEntity(state, hit.type, hit.id);
        body.appendChild(ctxEl('div', 'dropdown-head',
          (HSchema.KIND_LABELS[hit.type] || '') + (obj ? ' · ' + obj.refDes : '')));
        /* Terminal ve eleman bacağı da birer uçtur; onların sinyal adı da
         * aynı net üzerinden yayılabilir (demet noktalarının adı yoktur —
         * addPropagateRow onları sönük satırla ve gerekçesiyle karşılar). */
        if (hit.end) {
          addPropagateRow(body, hit.end);
          body.appendChild(ctxEl('div', 'dropdown-sep'));
        }
        body.appendChild(ctxItem('Çoğalt', 'kopyasını yanına koyar', () => {
          if (duplicateEntities([{ type: hit.type, id: hit.id }])) toast('Öğe çoğaltıldı.');
        }));
        body.appendChild(ctxItem('Denetçide Düzenle', null, () => {
          setSelection({ type: hit.type, id: hit.id });
        }));
        if (!multi) addDeleteRow(body, [{ type: hit.type, id: hit.id }]);
        addFitRow(body);
        return;
      }

      /* --- Boşluk --- */
      const at = {
        x: snapVal((clientX - svg.getBoundingClientRect().left - view.panX) / view.zoom),
        y: snapVal((clientY - svg.getBoundingClientRect().top - view.panY) / view.zoom)
      };
      body.appendChild(ctxEl('div', 'dropdown-head', 'Kanvas'));
      body.appendChild(ctxItem('Konektör Ekle', null, () => { addConnector(); toast('Konektör eklendi.'); }));
      body.appendChild(ctxItem('Terminal Ekle…', 'tip seçin',
        () => typePage({
          title: 'Terminal Tipleri',
          list: HSchema.TERMINAL_TYPES,
          pick: (id) => { addTerminal(id); toast('Terminal eklendi.'); }
        }), { keepOpen: true }));
      body.appendChild(ctxItem('Demet Noktası Ekle…', 'ek / dallanma / şase',
        () => typePage({
          title: 'Demet Üzerindeki Noktalar',
          list: HSchema.NODE_TYPES,
          pick: (id) => { addNode(id); toast('Demet noktası eklendi.'); }
        }), { keepOpen: true }));
      body.appendChild(ctxItem('Eleman Ekle…', 'diyot / direnç / röle…',
        () => typePage({
          title: 'Hat Üstü Elemanlar',
          list: HSchema.COMPONENT_TYPES,
          pick: (id) => { addComponent(id); toast('Eleman eklendi.'); }
        }), { keepOpen: true }));
      body.appendChild(ctxEl('div', 'dropdown-sep'));
      body.appendChild(ctxItem('Hazır Kablaj Ekle…',
        'iki ucu konektörlü bağımsız takım',
        () => catalogPage({
          title: 'Hazır Kablaj Ekle',
          pick: (id) => addReadyAssembly(id, ctxLengthMm, at)
        }), { keepOpen: true }));
      body.appendChild(ctxEl('div', 'dropdown-sep'));
      /* Araç çubuğundaki "Otomatik Yerleşim" düğmesiyle aynı komut. */
      body.appendChild(ctxItem('Otomatik Yerleşim', 'Ctrl+L', () => autoArrange()));
      body.appendChild(ctxItem('Tümünü Seç', 'Ctrl+A', () => { selectAll(); }));
      body.appendChild(ctxItem('Ekrana Sığdır', 'Ctrl+0', () => fitToView()));
      /* Arama katmanının ikinci giriş yolu; araç çubuğuna düğme eklenmedi. */
      if (window.HApp && HApp.openSearch) {
        body.appendChild(ctxItem('Ara…', 'Ctrl+F', () => HApp.openSearch()));
      }
    };

    document.body.appendChild(menu);
    showPage(rootPage);

    document.addEventListener('mousedown', onCtxOutside, true);
    document.addEventListener('keydown', onCtxKey, true);
    window.addEventListener('resize', closeContextMenu);
  }

  /* Olayın hangi varlığın üstünde olduğunu SVG grubundan çözer. */
  const CTX_HIT_MAP = [
    ['g.conn-group', 'connector'],
    ['g.term-group', 'terminal'],
    ['g.node-group', 'node'],
    ['g.comp-group', 'component'],
    ['g.wire-group', 'wire']
  ];

  /* 'kind:refId:pinId' -> { kind, refId, pinId }. Anahtarı endKey() üretir;
   * varlık ve pin kimlikleri iki nokta içermediği için düz bölme yeterlidir. */
  function endFromKey(key) {
    const p = String(key || '').split(':');
    if (p.length < 2 || !p[0] || !p[1]) return null;
    return { kind: p[0], refId: p[1], pinId: p[2] || undefined };
  }

  function hitFromEvent(e) {
    const t = e.target;
    if (!t || typeof t.closest !== 'function') return null;

    /* PİN NOKTASI: menüde uca özel komutlar (ör. "Aynı Adı Yay") çıkabilsin
     * diye ayrıca çözülür. Dönen isabet yine VARLIK isabetidir — seçim,
     * çoğaltma ve silme satırları hiç değişmeden çalışmaya devam etsin diye;
     * uç bilgisi yanına `end` alanı olarak eklenir. */
    const dot = t.closest('.pin-dot[data-end]');
    if (dot) {
      const end = endFromKey(dot.getAttribute('data-end'));
      const g = dot.closest('g[data-id]');
      if (end && g) return { type: end.kind, id: g.getAttribute('data-id'), end: end };
    }

    for (let i = 0; i < CTX_HIT_MAP.length; i++) {
      const g = t.closest(CTX_HIT_MAP[i][0]);
      if (g && g.getAttribute('data-id')) {
        return { type: CTX_HIT_MAP[i][1], id: g.getAttribute('data-id') };
      }
    }
    return null;
  }

  /* ================= Başlatma ================= */

  function init(opts) {
    svg = opts.svg;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
    onSelectionChange = opts.onSelectionChange;

    /* Kayıtlı ızgara / yapıştırma tercihi açılışta uygulanır. */
    applyCanvasViewOptions();

    while (svg.firstChild) svg.removeChild(svg.firstChild);
    defsEl = el('defs', { id: 'canvasDefs' }, svg);
    gridEl = el('g', { id: 'layerGrid', class: 'layer-grid' }, svg);
    viewport = el('g', { id: 'viewport' }, svg);
    wiresEl = el('g', { id: 'layerWires' }, viewport);
    entsEl = el('g', { id: 'layerEntities' }, viewport);
    overlayEl = el('g', { id: 'layerOverlay' }, viewport);

    svg.addEventListener('mousemove', onCanvasMouseMove);

    svg.addEventListener('mousedown', (e) => {
      /* Orta tuş veya sağ tuş: kaydırma */
      if (e.button === 1 || e.button === 2) {
        e.preventDefault();
        closeContextMenu();
        panMoved = false;
        panning = { sx: e.clientX, sy: e.clientY, px: view.panX, py: view.panY };
        svg.classList.add('panning');
        document.addEventListener('mousemove', onPanMove);
        document.addEventListener('mouseup', onPanEnd);
        return;
      }
      /* Sol tuş + boş alan: kement seçimi (kablo çizimi sürüyorsa iptal) */
      if (e.button === 0 && isEmptyTarget(e.target)) {
        if (pendingFrom) { cancelPending(); return; }
        startMarquee(e);
      }
    });

    /* Sağ tık menüsü. Sağ tuş aynı zamanda kaydırma tuşudur; kullanıcı gerçekten
     * kaydırdıysa menü açılmaz, yalnızca yerinde tıklamada açılır.
     *
     * KARAR NEDEN BAYRAKLA DEĞİL ZAMAN DAMGASIYLA VERİLİYOR
     *   Eskiden bir `panMoved` bayrağı vardı ve bayrağı SIFIRLAYAN tek yer bu
     *   dinleyiciydi. Kaydırma kanvasın dışında bittiğinde (fare denetçi
     *   panelinin, alt araç çubuğunun ya da pencerenin dışına çıkmışsa)
     *   contextmenu olayı bu svg'ye HİÇ ULAŞMIYOR, bayrak açık kalıyordu —
     *   ve bir SONRAKİ, yerinde yapılmış sağ tık sessizce yutuluyordu.
     *   Kullanıcının "konektörde Çoğalt / Sil yok" dediği kusur buydu: menü
     *   eksik değil, hiç açılmamış oluyordu. Aynı sızıntının ikinci yolu da
     *   vardı: pin noktası mousedown'ı yutunca bayrak burada sıfırlanamıyordu.
     *   Zaman damgası kendi kendini iyileştirir; unutulmuş bir bayrak
     *   bırakmaz, çünkü contextmenu her zaman kaydırmayı bitiren mouseup'ın
     *   hemen ardından gelir. */
    svg.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (Date.now() - panEndedAt < CTX_AFTER_PAN_MS) return;
      const hit = hitFromEvent(e);
      /* Menü, seçili olmayan bir öğe üzerinde açıldıysa seçimi ona taşı;
       * zaten seçiliyse çoklu seçim korunur. */
      if (hit && !isSelected(hit.type, hit.id)) setSelections([hit]);
      openContextMenu(e.clientX, e.clientY, hit);
    });

    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      closeContextMenu();
      if (e.ctrlKey || e.metaKey || !e.shiftKey) {
        zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12);
      } else {
        view.panX -= e.deltaX;
        view.panY -= e.deltaY;
        applyView();
      }
    }, { passive: false });

    window.addEventListener('resize', drawGrid);
    document.addEventListener('keydown', onKeyDown);

    view.panX = 40;
    view.panY = 40;
    applyView();
    render();
  }

  /* Kanvasın boş zemini mi? (ızgara ve svg'nin kendisi boş sayılır) */
  function isEmptyTarget(t) {
    return t === svg || t === gridEl || (t && t.parentNode === gridEl);
  }

  function isTypingTarget(t) {
    if (!t) return false;
    const tag = (t.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
  }

  function modalOpen() {
    return Array.from(document.querySelectorAll('.modal-overlay'))
      .some((o) => o.style.display !== 'none');
  }

  /* Klavye: Ctrl/Cmd+A tümünü seçer, Esc seçimi temizler.
   * Delete tuşu uygulama kabuğu (app.js) tarafından deleteSelection'a
   * yönlendirilir; burada tekrar ele alınmaz.
   *
   * Görünüm anahtarlarının TEK HARFLİ kısayolları da buradadır — çünkü
   * "yalnızca blok şema etkinken" koşulunu sağlayan canMeasure() denetimi
   * zaten burada. Uygulama menüsüne accelerator olarak eklenmezler: menü
   * kısayolu metin kutusundayken de tetiklenir ve odak denetimi yapılamaz
   * (bkz. DEVAM.md "bilinen tuzaklar"). */
  function onKeyDown(e) {
    if (isTypingTarget(e.target)) return;
    if (!canMeasure()) return;          /* blok şema görünür değilse karışma */
    const ctrl = e.ctrlKey || e.metaKey;

    if (ctrl && (e.key === 'a' || e.key === 'A')) {
      e.preventDefault();
      selectAll();
      return;
    }
    if (e.key === 'Escape') {
      if (modalOpen()) return;          /* önce pencereyi app.js kapatır */
      if (marquee) { cancelMarquee(); return; }
      if (pendingFrom) return;          /* kablo çizimini app.js iptal eder */
      if (selections.length) setSelections([]);
      return;
    }
    /* Ctrl+L — otomatik yerleşim (Layout). Aşağıdaki "değiştirici tuş varsa
     * çık" korumasından ÖNCE durmalı, yoksa hiç tetiklenmez. */
    if (ctrl && !e.shiftKey && (e.key === 'l' || e.key === 'L')) {
      e.preventDefault();
      autoArrange();
      return;
    }

    /* Değiştirici tuş basılıysa karışılmaz: Ctrl+N / Ctrl+P gibi uygulama
     * kısayolları çıplak harf kısayollarıyla ele geçirilmemeli. */
    if (ctrl || e.altKey) return;
    if (modalOpen()) return;
    const optId = VIEW_KEY_BY_LETTER[String(e.key || '').toUpperCase()];
    if (optId) {
      e.preventDefault();
      toggleViewOption(optId);          /* durum metnini app.js olaydan yazar */
    }
  }

  function onPanMove(e) {
    if (!panning) return;
    if (Math.hypot(e.clientX - panning.sx, e.clientY - panning.sy) > DRAG_THRESHOLD) panMoved = true;
    view.panX = panning.px + (e.clientX - panning.sx);
    view.panY = panning.py + (e.clientY - panning.sy);
    applyView();
  }

  function onPanEnd() {
    /* Damga MOUSEUP'ta basılır: contextmenu hemen ardından gelir ve pencerenin
     * neresinde doğduğuna bakmaksızın doğru kararı verir. */
    if (panMoved) panEndedAt = Date.now();
    panMoved = false;
    panning = null;
    svg.classList.remove('panning');
    document.removeEventListener('mousemove', onPanMove);
    document.removeEventListener('mouseup', onPanEnd);
  }

  function setGrid(on) { view.grid = !!on; applyView(); }
  function setSnap(on) { view.snap = !!on; }
  function getView() { return view; }

  window.HDiagram = {
    init, render, renderSvg,
    setSelection, getSelection,            /* tek öğe (geriye dönük) */
    setSelections, getSelections, selectAll, toggleSelection,
    deleteSelection, duplicateEntities,
    addConnector, addTerminal, addNode, addComponent,
    addReadyAssembly, addReadyAssemblyFrom,
    openContextMenu, closeContextMenu,
    cancelPending, fitToView, onShown, setZoom, zoomAt, setGrid, setSnap, getView,
    computeLayout, endpointPos, entityBox,
    /* Otomatik yerleşim: autoArrangePositions saf hesaptır (state'i
     * değiştirmez), autoArrange onu kanvasa uygular. */
    autoArrange, autoArrangePositions,
    /* Görünüm anahtarları */
    VIEW_OPTIONS, VIEW_BAR, getViewOption, getViewOptions, setViewOption, toggleViewOption,
    invalidateWarnings, drcSignature,
    /* Arama */
    foldTr, searchProject, setSearchHighlight, searchHighlightKeys,
    focusEntity, centerOn,
    /* Etiket yerleşimi (saf geometri — test edilebilir) */
    planWireLabels, buildNets,
    /* Kanvas üstü düzenleme — saf kısımlar dışarıdan sınanabilsin diye açık.
     * libraryMenuGroups menü sıralamasını DOM kurmadan doğrulatır. */
    libraryMenuGroups, nextPinCount
  };
})();

/* Harness Designer - baskıya hazır, kendi kendine yeten HTML üretimi (A4 yatay) */
(function () {
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* Sayfa adları. Konektör yüz sayfası projedeki konektör sayısına göre
   * çoğaldığından sayfa numarası sabit değildir; başlık, gerçek sayfa
   * numarasıyla birlikte pageHeader() içinde kurulur. */
  const SHEET = {
    assembly: 'Harness Montaj Çizimi',
    formboard: 'Formboard — 1:1 Üretim Şablonu',
    block: 'Kablaj Blok Şeması',
    wiring: 'Wiring Diagram (Elektriksel Bağlantı Şeması)',
    faces: 'Konektör Yüz Diyagramları ve Pin Tabloları',
    notes: 'Montaj ve Entegrasyon Notları',
    bom: 'Malzeme Listesi (BOM)',
    crimp: 'Kıvırma Çizelgesi ve Alet Listesi',
    test: 'Test Planı'
  };

  /* ---- Üst bant: gizlilik + başlık + doküman değişiklik çizelgesi ----
   * Başlık ve antetteki sayfa numarası, baskı belgesindeki sayfalayıcı
   * (bkz. paginateDocument) tarafından yeniden yazılır; bu yüzden sayfa adı
   * data-sheet içinde ayrıca saklanır. */
  /* Doküman Değişiklik Çizelgesi YALNIZCA ilk yaprakta basılır. Eskiden her
   * sayfada tekrarlanıyordu: aynı revizyon listesi 13 yaprakta 13 kez, her
   * seferinde ~18 mm yer kaplayarak. Sonraki yapraklar yerine ince bir kimlik
   * şeridi alır; doküman no / rev / sayfa bilgisi zaten antette her yaprakta
   * duruyor, bu yüzden bilgi kaybı yoktur.
   *
   * Devam yaprakları üst bandı KOPYALAYARAK açılır (bkz. paginateDocument →
   * newSheetAfter); oradaki temizlik adımı kopyalanan çizelgeyi kaldırır. */
  function pageHeader(state, sheetName, pageNum) {
    const title = (pageNum != null ? 'Sayfa ' + pageNum + ' — ' : '') + sheetName;
    const m = state.meta;
    if (pageNum !== 1) return slimHeader(state, sheetName, title);
    let revRows = '';
    (state.revisionHistory || []).forEach((r) => {
      revRows += '<tr>' +
        '<td>' + (esc(r.no) || '-') + '</td><td>' + (esc(r.date) || '-') + '</td>' +
        '<td>' + (esc(r.bs) || '-') + '</td><td>' + (esc(r.tr) || '-') + '</td>' +
        '<td class="desc">' + (esc(r.description) || '-') + '</td></tr>';
    });
    if (!revRows) revRows = '<tr><td>-</td><td>-</td><td>-</td><td>-</td><td class="desc">-</td></tr>';

    return '<div class="pdf-top-row">' +
      '<div class="pdf-top-left">' +
      '  <div class="pdf-classif-box">GİZLİLİK DERECESİ<span>' + esc(m.classification) + '</span></div>' +
      '  <div class="pdf-sheet-title js-sheet-title" data-sheet="' + esc(sheetName) + '">' + esc(title) + '</div>' +
      '  <div class="pdf-proj-line">' + esc(m.projectName) + '</div>' +
      '</div>' +
      '<table class="pdf-dcc-table">' +
      '  <tr><th colspan="5" class="dcc-head">Doküman Değişiklik Çizelgesi</th></tr>' +
      '  <tr><th colspan="2">Yayın</th><th colspan="2">Değişiklik</th><th rowspan="2" class="desc">Açıklama</th></tr>' +
      '  <tr><th>No</th><th>Tarih</th><th>B/S<sup>(1)</sup></th><th>Tr<sup>(2)</sup></th></tr>' +
      revRows + '</table></div>' +
      '<div class="pdf-dcc-foot">(1) Değişen sayfa ve/veya bölüm &nbsp;&nbsp; ' +
      '(2) Değişiklik türü "E": Ekleme, "S": Silme, "G": Güncelleme</div>';
  }

  /* İlk yaprak dışındaki yaprakların üst bandı: tek satır, tek çizgi.
   * Sol uçta gizlilik derecesi, ortada sayfa adı, sağ uçta proje adı —
   * üçü de aynı taban çizgisinde durur. */
  function slimHeader(state, sheetName, title) {
    const m = state.meta;
    return '<div class="pdf-top-slim">' +
      '<span class="pdf-slim-classif">' + esc(m.classification) + '</span>' +
      '<span class="pdf-sheet-title js-sheet-title" data-sheet="' + esc(sheetName) + '">' + esc(title) + '</span>' +
      '<span class="pdf-slim-proj">' + esc(m.projectName) + '</span>' +
      '</div>';
  }

  /* ---- Sağ alt antet ---- */
  /* sideBlock: antetin SOLUNDAKİ alana (105 mm) yerleşen blok. Bu alan eskiden
   * her yaprakta boş duruyordu ve sayfanın alt kenarı yarım kalmış görünüyordu;
   * teknik resim pratiğinde antetin solu genel notlara ayrılır. Devam
   * yapraklarında paginateDocument bu bloğu boşaltır (not listesi tekrarlanmaz). */
  function pageFooter(state, pageNum, totalPages, sideBlock) {
    const m = state.meta;
    const logo = (typeof window !== 'undefined' && window.EHSIM_LOGO) ? window.EHSIM_LOGO : '';
    const ver = (window.HVersion ? window.HVersion.APP_VERSION : '');
    return '<div class="pdf-page-bottom">' +
      '<div class="pdf-bottom-left">' + (sideBlock || '') + '</div>' +
      '<div class="pdf-bottom-right">' +
      '<div class="pdf-tool-stamp">Harness Designer v' + esc(ver) + '</div>' +
      '<table class="pdf-antet">' +
      '<tr>' +
      '  <td class="logo-cell" rowspan="6">' + (logo ? '<img src="' + logo + '" alt="EHSİM" />' : '<div class="logo-fallback">EHSİM</div>') + '</td>' +
      '  <td class="cat" rowspan="2">Tasarım</td><td class="role">Çizen</td><td class="name">' + (esc(m.drawnBy) || '&nbsp;') + '</td>' +
      '  <td class="val wide" colspan="5" rowspan="2"><b>Tanım :</b> ' + esc(m.description) + '</td>' +
      '</tr>' +
      '<tr><td class="role">Tasarım</td><td class="name">' + (esc(m.designerName) || '&nbsp;') + '</td></tr>' +
      '<tr>' +
      '  <td class="cat" rowspan="3">Kontrol</td><td class="role">Grup Lideri</td><td class="name">' + (esc(m.groupLeader) || '&nbsp;') + '</td>' +
      /* Parça No satırı ikiye bölünür: müşteri/proje parça numarası (3 sütun) +
         EHSİM iç parça numarası (2 sütun). Satır sayısı ve antet YÜKSEKLİĞİ
         değişmez — baskı sayfalayıcısı (paginateDocument) antet yüksekliğine
         bağlıdır. Alan boşken hücre kaldırılmaz, yalnızca değeri boş bırakılır;
         böylece antet ızgarası her projede aynı kalır (Çizen/Kalite gibi ad
         hücrelerinde de aynı kalıp kullanılıyor). */
      '  <td class="val wide" colspan="3"><b>Parça No :</b> ' + (esc(m.partNumber) || '&nbsp;') + '</td>' +
      '  <td class="val wide" colspan="2"><b>EHSİM P/N :</b> ' + (esc(m.ehsimPartNumber) || '&nbsp;') + '</td>' +
      '</tr>' +
      '<tr>' +
      '  <td class="role">Konfigürasyon</td><td class="name">' + (esc(m.configuration) || '&nbsp;') + '</td>' +
      '  <td class="val wide" colspan="5"><b>Dok. No :</b> ' + esc(m.drawingNumber) + '</td>' +
      '</tr>' +
      '<tr>' +
      '  <td class="role">Kalite</td><td class="name">' + (esc(m.quality) || '&nbsp;') + '</td>' +
      '  <td class="box" rowspan="2"><span class="box-lab">Rev.No</span><span class="box-val">' + esc(m.revision) + '</span></td>' +
      '  <td class="box" rowspan="2"><span class="box-lab">Syf. Boyutu</span><span class="box-val">' + esc(m.sheetSize) + '</span></td>' +
      '  <td class="box" rowspan="2"><span class="box-lab">Ölçek</span><span class="box-val">' + esc(m.scale) + '</span></td>' +
      '  <td class="box" rowspan="2"><span class="box-lab">CAGE KODU</span><span class="box-val">' + esc(m.cageCode) + '</span></td>' +
      '  <td class="box"><span class="box-lab">TARİH / DATE</span><span class="box-val">' + esc(m.date) + '</span></td>' +
      '</tr>' +
      '<tr>' +
      '  <td class="cat">Onay</td><td class="role">Proje Yöneticisi</td><td class="name">' + (esc(m.projectManager) || '&nbsp;') + '</td>' +
      '  <td class="box"><span class="box-lab">SAYFA</span><span class="box-val js-page-num">' + pageNum + ' / ' + totalPages + '</span></td>' +
      '</tr>' +
      '</table></div></div>';
  }

  /* ---- Kanvas SVG'sini baskıya kopyala ---- */
  function cloneSvgMarkup(svgEl) {
    if (!svgEl) return '<div class="pdf-empty-box">Blok şema bulunamadı.</div>';
    const vp = svgEl.querySelector('#viewport');
    let bbox = { x: 0, y: 0, width: 900, height: 560 };
    try {
      if (vp) {
        const bb = vp.getBBox();
        if (bb.width > 0 && bb.height > 0) bbox = bb;
      }
    } catch (e) { /* yoksay */ }

    const clone = svgEl.cloneNode(true);
    ['#layerGrid', '#layerOverlay', '#pendingWireLine'].forEach((sel) => {
      const n = clone.querySelector(sel);
      if (n) n.remove();
    });
    const cvp = clone.querySelector('#viewport');
    if (cvp) cvp.removeAttribute('transform');

    clone.removeAttribute('width');
    clone.removeAttribute('height');
    clone.removeAttribute('style');
    const pad = 30;
    clone.setAttribute('viewBox',
      (bbox.x - pad) + ' ' + (bbox.y - pad) + ' ' + (bbox.width + pad * 2) + ' ' + (bbox.height + pad * 2));
    clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    clone.setAttribute('class', 'pdf-diagram-svg');
    return clone.outerHTML;
  }

  /* ---- Renk hücresi ---- */
  function colorCell(color) {
    const code = HColors.codeLabel(color);
    if (!code) return '<td>—</td>';
    const hex = HColors.hexOf(color.base);
    const st = HColors.stripeHexOf(color);
    const bg = st ? 'repeating-linear-gradient(60deg,' + hex + ' 0 4px,' + st + ' 4px 7px)' : hex;
    return '<td><span class="pdf-swatch" style="background:' + bg + '"></span>' + esc(code) + '</td>';
  }

  /* ---- Tablolar ---- */
  /* Bağlantı listesi — belgedeki TEK tam kablo listesi.
   *
   * Eskiden aynı yaprakta bir de "ETİKET DETAYLARI" yan tablosu vardı ve o da
   * her kablonun adını basıyordu; liste tek yaprakta iki kez duruyordu. Yan
   * tablo kaldırıldı, kullanıcının elle yazdığı etiket metni (marker) bilgi
   * kaybı olmasın diye "Bağlantı Adı" hücresinin altına alındı — yalnızca
   * hesaplanan addan farklıysa basılır, aksi halde aynı metin tekrarlanırdı. */
  function buildConnectionsTable(state) {
    let rows = '';
    state.wires.forEach((w, i) => {
      const a = HSchema.endpointInfo(state, w.endA);
      const b = HSchema.endpointInfo(state, w.endB);
      const color = HSchema.wireColor(state, w);
      const label = HSchema.computeWireLabel(state, w);
      const marker = String(w.markerText || '').trim();
      rows += '<tr>' +
        '<td class="c">' + (i + 1) + '</td>' +
        '<td class="b">' + esc(label) +
        (marker && marker !== label ? '<span class="mk">Etiket: ' + esc(marker) + '</span>' : '') + '</td>' +
        '<td>' + esc(a.label) + '</td><td>' + esc(a.signal) + '</td>' +
        '<td>' + esc(b.label) + '</td><td>' + esc(b.signal) + '</td>' +
        '<td>' + esc(HSchema.labelOf(HSchema.CABLE_TYPES, w.cableType)) + '</td>' +
        '<td class="c">' + esc(HSchema.wireAwg(state, w)) + '</td>' +
        colorCell(color) +
        '<td class="c">' + (w.shielded ? 'E' : '—') + '</td>' +
        '<td class="c">' + (w.twisted ? 'E' : '—') + '</td>' +
        '<td class="c">' + esc(w.lengthMm) + '</td>' +
        '</tr>';
    });
    if (!rows) rows = '<tr><td colspan="12" class="empty">Bağlantı tanımlanmadı.</td></tr>';
    return '<table class="pdf-table small"><thead><tr>' +
      '<th>#</th><th>Bağlantı Adı</th><th>Uç A</th><th>Sinyal A</th><th>Uç B</th><th>Sinyal B</th>' +
      '<th>Kablo Tipi</th><th>AWG</th><th>Renk</th><th>Ekran</th><th>Büküm</th><th>Uzunluk (mm)</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>';
  }

  /* Konektör listesi — ÇİZİM listesidir, tedarik listesi değil.
   *
   * "Parça No" ve "EHSİM Stok No" sütunları kaldırıldı: aynı bilgi Malzeme
   * Listesi (BOM) yaprağında konektör satırlarında (parça no + stok no + adet
   * + üretici) zaten var; iki listeyi yan yana tutmak malzeme listesinin
   * ikinci kez basılması demekti. Burada çizimi okumak için gerekenler kalır:
   * ref des, ad, cinsiyet, pin sayısı, gövde, keying, aksesuar. Tablo başına
   * konan atıf satırı tedarik bilgisinin hangi yaprakta olduğunu söyler. */
  function buildConnectorTable(state) {
    let rows = '';
    state.connectors.forEach((c) => {
      const A = c.accessories;
      const accs = [];
      if (A.boot.type !== 'none') accs.push('Buşon: ' + HSchema.labelOf(HSchema.BOOT_TYPES, A.boot.type).split(' (')[0]);
      if (A.backshell.type !== 'none') accs.push('Backshell: ' + HSchema.labelOf(HSchema.BACKSHELL_TYPES, A.backshell.type).split(' (')[0]);
      if (A.dustCover.present) accs.push('Toz kapağı');
      if (A.lockRing.present) accs.push('Kilit');
      if (A.jamNut.present) accs.push('Jam nut');
      if (A.grommet.present) accs.push('Grommet');
      rows += '<tr>' +
        '<td class="b">' + esc(c.refDes) + '</td>' +
        '<td>' + esc(c.name) + '</td>' +
        '<td>' + esc(HSchema.labelOf(HSchema.GENDERS, c.gender)) + '</td>' +
        '<td class="c">' + HSchema.signalPins(c).length + '</td>' +
        '<td class="c">' + (c.shell.present ? (c.shell.size ? 'Var (' + esc(c.shell.size) + ')' : 'Var') : '—') + '</td>' +
        '<td class="c">' + esc(c.shell.keying || '—') + '</td>' +
        '<td>' + esc(accs.join(', ') || '—') + '</td>' +
        '</tr>';
    });
    if (!rows) rows = '<tr><td colspan="7" class="empty">Konektör tanımlanmadı.</td></tr>';
    return '<table class="pdf-table small"><thead><tr>' +
      '<th>Ref Des</th><th>Adı</th><th>Cinsiyet</th><th>Pin</th><th>Gövde</th><th>Keying</th><th>Aksesuarlar</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>';
  }

  /* Bir listenin tamamının hangi yaprakta olduğunu söyleyen tek satırlık atıf.
   * Özetin yanına konur; okuyucu eksik bilgiyi nerede bulacağını bilir, liste
   * ikinci kez basılmaz. */
  function refLine(text) {
    return '<div class="pdf-ref-line">' + esc(text) + '</div>';
  }

  function buildMfgNotes(state) {
    let items = '';
    (state.manufacturingNotes || []).forEach((n) => {
      if (n && n.trim()) items += '<li>' + esc(n) + '</li>';
    });
    if (!items) return '';
    return '<div class="pdf-notes-box"><div class="pdf-notes-title">NOTLAR:</div>' +
      '<ol class="pdf-notes-list">' + items + '</ol></div>';
  }

  /* ================= Sayfalar =================
   *
   * Her sayfa: üst bant + akış (.pdf-flow) + antet. İçerik bir A4 yatay yaprağa
   * sığmazsa baskı belgesindeki sayfalayıcı akışı bölüp yeni yaprak açar; bu
   * yüzden içerik ayrı bir kapsayıcıda tutulur. */
  function sheet(state, sheetName, n, total, content, sideBlock) {
    return '<section class="pdf-page">' + pageHeader(state, sheetName, n) +
      '<div class="pdf-flow">' + content + '</div>' +
      pageFooter(state, n, total, sideBlock) + '</section>';
  }

  function pageAssembly(state, n, total) {
    const res = window.HAssembly ? window.HAssembly.build(state) : { svg: '', labels: [], warnings: [] };
    let labelRows = '';
    res.labels.forEach((l) => { labelRows += '<tr><td class="num">' + l.no + '</td><td>' + esc(l.text) + '</td></tr>'; });
    if (!labelRows) labelRows = '<tr><td colspan="2" class="empty">—</td></tr>';

    let warn = '';
    (res.warnings || []).forEach((w) => { warn += '<div class="pdf-warn">⚠ ' + esc(w) + '</div>'; });

    const guide = window.HAssembly ? window.HAssembly.buildCoveringGuide(state) : '';

    /* "ETİKET DETAYLARI" belgede YALNIZCA burada basılır: bu tablo, montaj
     * çizimindeki balon numaralarının karşılığıdır (no → parça) ve çizim
     * olmadan okunamaz. Blok şema yaprağındaki aynı başlıklı ikinci tablo
     * (kablo etiketleri) kaldırıldı — orada Bağlantı Listesi zaten aynı
     * adları basıyordu. */
    return sheet(state, SHEET.assembly, n, total,
      '<div class="pdf-asm-row" data-split-inner="1">' +
      '  <div class="pdf-asm-wrap">' + res.svg + '</div>' +
      '  <div class="pdf-side-col">' +
      '    <table class="pdf-side-table"><thead><tr><th colspan="2">ETİKET DETAYLARI</th></tr>' +
      '    <tr><th>NO</th><th>AÇIKLAMA</th></tr></thead><tbody>' + labelRows + '</tbody></table>' +
      '    <div class="pdf-guide-wrap">' + guide + '</div>' +
      '  </div>' +
      '</div>' + warn,
      /* Notlar akışın sonunda değil, antetin solundaki ayrılmış alanda durur:
       * akışta olduğunda çizim uzayınca alta itiliyor, taşınca da kendi
       * başına yarım boş bir yaprak açıyordu. */
      buildMfgNotes(state));
  }

  /* ---- Formboard yaprakları (1:1 üretim şablonu) ----
   *
   * Montaj çizimi ölçeksizdir; formboard onun tersidir ve GERÇEK ölçektedir.
   * Bu yüzden PDF'e girerken iki kural geçerlidir:
   *
   *   1) SVG kendi ölçüsünü mm cinsinden taşır (width="272mm" …); kapsayıcıya
   *      göre esnetilmez. `.pdf-fb-sheet` sınıfına genişlik verilmez.
   *   2) Sayfalayıcının küçültme adımı (`pdf-fitbox`) bu yaprakları ATLAR.
   *      İşaret, yaprağın içindeki `.pdf-noscale` kutusudur; paginateDocument
   *      hem bölmeyi hem küçültmeyi bu işarete bakarak es geçer. Yaprak zaten
   *      sığacak boyuttadır (145 mm çizim + ~17 mm üst bant < 168 mm kullanılır
   *      alan), işaret güvenlik kilididir.
   *
   * HFormboard yüklenmemişse (index.html'e script satırı henüz eklenmemişse)
   * boş dizi döner ve belge eskisi gibi üretilir; hiçbir yerde çökme olmaz. */
  function formboardSheets(state) {
    /* VARSAYILAN KAPALI. Formboard 1:1 olduğu için doğası gereği çok yaprak
     * eder — W-2201 örneğinde 42 yaprak, 11 sayfalık belgeyi 53'e çıkarıyordu.
     * Bu, tezgâha inerken basılan bir üretim yardımcısıdır; tasarımı gözden
     * geçirirken her PDF dışa aktarımına eklenmesi belgeyi kullanılamaz hale
     * getirir. Antet penceresindeki anahtarla açılır. */
    if (!(state && state.meta && state.meta.includeFormboard)) return [];
    if (!window.HFormboard || typeof HFormboard.build !== 'function') return [];
    try {
      const res = HFormboard.build(state);
      if (!res || !Array.isArray(res.sheets)) return [];
      if (res.layout && res.layout.empty) return [];      /* çizilecek demet yok */
      return res.sheets.map((s) => s.svg);
    } catch (e) {
      return [];
    }
  }

  function pageFormboard(state, svg, n, total) {
    return sheet(state, SHEET.formboard, n, total,
      '<div class="pdf-fb-sheet pdf-noscale">' + svg + '</div>');
  }

  /* Blok şema yaprağı: çizim + konektör listesi + bağlantı listesi.
   * Çizimin yanındaki "ETİKET DETAYLARI" yan tablosu kaldırıldığı için şema
   * artık yaprağın tam genişliğini kullanır (68 mm daha geniş). */
  function pageBlock(state, svgEl, n, total) {
    return sheet(state, SHEET.block, n, total,
      '<div class="pdf-diagram-row">' +
      '  <div class="pdf-diagram-wrap">' + cloneSvgMarkup(svgEl) + '</div>' +
      '</div>' +
      '<div class="pdf-section-title">Konektör Listesi</div>' +
      refLine('Parça numarası, EHSİM stok numarası, miktar ve üretici bilgisi ' + SHEET.bom +
        ' yaprağındadır; kavite / kontak ayrıntısı için ' + SHEET.faces + ' yaprağına bakınız.') +
      buildConnectorTable(state) +
      '<div class="pdf-section-title">Bağlantı Listesi</div>' + buildConnectionsTable(state));
  }

  function pageWiring(state, n, total) {
    const svg = window.HWireDrawing ? window.HWireDrawing.buildSvg(state) : '';
    return sheet(state, SHEET.wiring, n, total,
      /* İmalat notları BURADA TEKRARLANMAZ: aynı liste montaj çizimi
       * yaprağında zaten basılıyor ve buradaki kopyası, wiring çizimi
       * yaprağı doldurduğu için tek başına yarım boş bir yaprak açıyordu. */
      '<div class="pdf-wiring-wrap">' + svg + '</div>');
  }

  /* Konektör yüz diyagramları + pin tabloları.
   * Konektör sayısı fazlaysa sayfa başına 3 konektör olacak şekilde bölünür. */
  function pagesFaces(state, startNo, total) {
    if (!window.HFace || !state.connectors.length) return [];
    const PER_PAGE = 3;
    const pages = [];
    for (let i = 0; i < state.connectors.length; i += PER_PAGE) {
      const chunk = state.connectors.slice(i, i + PER_PAGE);
      let cards = '';
      chunk.forEach((c) => {
        const svg = HFace.buildSvg(c, { state, view: c.faceView });
        let rows = '';
        c.pins.forEach((p) => {
          const used = HSchema.wiresAtPin(state, 'connector', c.id, p.id);
          const w = used[0];
          rows += '<tr' + (p.isShell ? ' class="shell"' : '') + '>' +
            '<td class="b c">' + esc(p.isShell ? 'SH' : p.num) + '</td>' +
            '<td>' + esc(p.signal || '—') + '</td>' +
            '<td class="c">' + esc(p.contactSize || '—') + '</td>' +
            '<td>' + esc(p.contactPN || '—') + '</td>' +
            '<td class="c">' + (w ? esc(HSchema.wireAwg(state, w)) : '—') + '</td>' +
            '<td class="c">' + (w ? esc(HColors.codeLabel(HSchema.wireColor(state, w)) || '—') : '—') + '</td>' +
            '<td>' + (used.length ? esc(HSchema.endpointInfo(state,
              (used[0].endA.refId === c.id && used[0].endA.pinId === p.id) ? used[0].endB : used[0].endA).label) : 'boş') + '</td>' +
            '</tr>';
        });
        cards += '<div class="pdf-face-card">' +
          '<div class="pdf-face-svg">' + svg + '</div>' +
          '<table class="pdf-table small pdf-face-table"><thead><tr>' +
          '<th>Kavite</th><th>Sinyal</th><th>Kontak</th><th>Kontak P/N</th><th>AWG</th><th>Renk</th><th>Karşı Uç</th>' +
          '</tr></thead><tbody>' + rows + '</tbody></table>' +
          '</div>';
      });
      const pageNo = startNo + pages.length;
      pages.push(sheet(state, SHEET.faces, pageNo, total,
        '<div class="pdf-face-list">' + cards + '</div>'));
    }
    return pages;
  }

  /* Kıvırma çizelgesi — üretim sahasına verilen sayfa */
  function pageCrimp(state, n, total) {
    if (!window.HCrimp) return '';
    const rows = HCrimp.buildRows(state);
    if (!rows.length) return '';

    let body = '';
    rows.forEach((r, i) => {
      body += '<tr' + (r.mismatch ? ' class="mm"' : '') + '>' +
        '<td class="c">' + (i + 1) + '</td>' +
        '<td class="b">' + esc(r.refDes) + '</td>' +
        '<td class="c">' + esc(r.cavity) + '</td>' +
        '<td>' + esc(r.signal || '—') + '</td>' +
        '<td>' + esc(r.contactType) + '</td>' +
        '<td class="c">' + esc(r.size || '—') + '</td>' +
        '<td>' + esc(r.pn || '—') + '</td>' +
        '<td class="c">' + esc(r.awg || '—') + '</td>' +
        '<td class="c">' + esc(r.color || '—') + '</td>' +
        '<td class="c">' + esc(r.strip) + '</td>' +
        '<td>' + esc(r.tool || '—') + '</td>' +
        '<td>' + esc(r.positioner || '—') + '</td>' +
        '<td class="c">' + esc(r.pull) + '</td></tr>';
    });

    let tools = '';
    HCrimp.toolSummary(rows).forEach((t) => {
      tools += '<tr><td class="b">' + esc(t.tool) + '</td><td>' + esc(t.positioner || '—') +
        '</td><td class="c">' + esc(t.sizes.join(', ') || '—') + '</td><td class="c">' + t.count + '</td></tr>';
    });
    if (!tools) tools = '<tr><td colspan="4" class="empty">Alet bilgisi girilmedi.</td></tr>';

    /* "Kontak Sipariş Özeti" tablosu KALDIRILDI: kontak parça numarası, boyutu,
     * tipi, adedi ve hangi konektörlere gittiği Malzeme Listesi'nde "Kontak
     * (Crimp)" satırları olarak birebir aynı biçimde duruyordu — sipariş
     * listesi belgede iki kez basılıyordu. Yerine BOM yaprağına atıf konuldu.
     * Alet listesi kalır; alet / pozisyoner dökümü başka hiçbir yaprakta
     * toplu olarak yok ve tezgâh hazırlığını doğrudan değiştirir. */
    return sheet(state, SHEET.crimp, n, total,
      '<table class="pdf-table small"><thead><tr>' +
      '<th>#</th><th>Ref Des</th><th>Kavite</th><th>Sinyal</th><th>Kontak</th><th>Boyut</th><th>Kontak P/N</th>' +
      '<th>AWG</th><th>Renk</th><th>Soyma Boyu</th><th>Kıvırma Aleti</th><th>Pozisyoner</th><th>Asgari Çekme</th>' +
      '</tr></thead><tbody>' + body + '</tbody></table>' +
      '<div class="pdf-section-title">Hazırlanacak Alet Listesi</div>' +
      '<table class="pdf-table small"><thead><tr><th>Kıvırma Aleti</th><th>Pozisyoner</th><th>Kontak Boyutu</th><th>Uç Adedi</th></tr></thead>' +
      '<tbody>' + tools + '</tbody></table>' +
      refLine('Kontak parça numaraları, adetleri ve hangi konektöre kaç adet gittiği ' +
        SHEET.bom + ' yaprağındaki "Kontak (Crimp)" satırlarındadır.') +
      /* KABUL KRİTERLERİ iki maddeye indirildi: kalan iki madde çizelgedeki
       * gerçek değerlere (asgari çekme kuvveti, kıvırma yüksekliği) atıf yapar,
       * yani operatörün işini değiştirir. Çıkarılanlar her projede aynıydı:
       * IPC/WHMA-A-620 Sınıf 3 telcik/yalıtım kriteri (standardın kendisi ve
       * imalat notları zaten söylüyor) ve alet kalibrasyonu / ilk parça onayı
       * (kalite sisteminin genel kuralı, bu çizime özgü değil). */
      '<div class="pdf-notes-box"><div class="pdf-notes-title">KABUL KRİTERLERİ:</div>' +
      '<ol class="pdf-notes-list">' +
      '<li>Her kıvırma, çizelgede belirtilen asgari çekme kuvvetinde kopmadan dayanmalıdır.</li>' +
      '<li>' + esc(window.HCrimpSpec ? HCrimpSpec.CRIMP_HEIGHT_METHOD : '') + '</li>' +
      '</ol></div>');
  }

  function pageNotes(state, n, total) {
    let steps = '';
    state.assemblySteps.forEach((s) => { steps += '<li>' + esc(s.text) + '</li>'; });
    if (!steps) steps = '<li class="empty">Genel montaj adımı tanımlanmadı.</li>';

    /* Bağlantı bazlı özel notlar: YALNIZCA notu girilmiş kablolar listelenir.
     *
     * Eskiden her kablo için bir satır basılıyordu; satırların çoğu boş ("—")
     * ve satırın diğer sütunları (uçlar, kablo tipi, ekran) Bağlantı
     * Listesi'nin birebir kopyasıydı — 161 kablolu bir projede bağlantı
     * listesi belgede ikinci kez basılmış oluyordu. Artık tablo yalnızca
     * gerçekten okunacak notları taşır; kablo tipi / ekran sütunları
     * kaldırıldı, tam liste için atıf verilir. */
    let notedRows = '';
    state.wires.forEach((w) => {
      const note = String(w.notes || '').trim();
      if (!note) return;
      const a = HSchema.endpointInfo(state, w.endA);
      const b = HSchema.endpointInfo(state, w.endB);
      notedRows += '<tr>' +
        '<td class="b">' + esc(HSchema.computeWireLabel(state, w)) + '</td>' +
        '<td>' + esc(a.label) + ' ↔ ' + esc(b.label) + '</td>' +
        '<td>' + esc(note) + '</td></tr>';
    });
    const notesSection = notedRows
      ? '<div class="pdf-section-title">Bağlantı Bazlı Özel Notlar</div>' +
      refLine('Yalnızca özel notu olan bağlantılar listelenir; kabloların tam dökümü ' +
        SHEET.block + ' yaprağındaki Bağlantı Listesi\'ndedir.') +
      '<table class="pdf-table small"><thead><tr><th>Bağlantı Adı</th><th>Uçlar</th><th>Montaj / Özel Notu</th></tr></thead>' +
      '<tbody>' + notedRows + '</tbody></table>'
      : refLine('Bağlantı bazlı özel not girilmemiştir; kabloların tam dökümü ' +
        SHEET.block + ' yaprağındaki Bağlantı Listesi\'ndedir.');

    let nodeRows = '';
    state.nodes.forEach((nd) => {
      nodeRows += '<tr><td class="b">' + esc(nd.refDes) + '</td>' +
        '<td>' + esc(HSchema.labelOf(HSchema.NODE_TYPES, nd.type)) + '</td>' +
        '<td>' + esc(HSchema.labelOf(HSchema.SPLICE_METHODS, nd.method)) + '</td>' +
        '<td>' + esc(nd.partNumber || '—') + '</td>' +
        '<td>' + (esc(nd.note) || '<span class="empty">—</span>') + '</td></tr>';
    });

    return sheet(state, SHEET.notes, n, total,
      '<div class="pdf-section-title">Genel Montajcı Talimatları</div>' +
      '<ol class="pdf-steps">' + steps + '</ol>' +
      (nodeRows
        ? '<div class="pdf-section-title">Demet Noktaları (Dallanma / Ek / Topraklama)</div>' +
        '<table class="pdf-table small"><thead><tr><th>Ref Des</th><th>Tip</th><th>Yöntem</th><th>Parça No</th><th>Not</th></tr></thead>' +
        '<tbody>' + nodeRows + '</tbody></table>'
        : '') +
      notesSection);
  }

  /* Malzeme listesi 10 sütunludur: üretici parça numarasının yanında EHSİM'in
     kendi stok numarası da basılır. Yatayda taşmaması için tablo 7,4 punto
     ("bom" sınıfı) ile basılır ve dar sütunlara sabit genişlik verilir. */
  function pageBom(state, n, total) {
    let rows = '';
    state.bom.forEach((r, idx) => {
      rows += '<tr>' +
        '<td class="c">' + (idx + 1) + '</td><td>' + esc(r.item) + '</td><td>' + esc(r.refDes) + '</td>' +
        '<td>' + esc(r.partNumber) + '</td><td>' + esc(r.ehsimStockNo) + '</td><td>' + esc(r.description) + '</td>' +
        '<td class="c">' + esc(r.qty) + '</td><td class="c">' + esc(r.unit) + '</td>' +
        '<td>' + esc(r.manufacturer) + '</td><td>' + esc(r.notes) + '</td></tr>';
    });
    if (!rows) rows = '<tr><td colspan="10" class="empty">Malzeme listesi boş.</td></tr>';
    return sheet(state, SHEET.bom, n, total,
      '<table class="pdf-table bom"><thead><tr>' +
      '<th class="w-no">#</th><th>Kalem</th><th>Ref Des</th><th class="w-pn">Parça No</th><th class="w-stok">EHSİM Stok No</th>' +
      '<th>Açıklama</th><th class="w-qty">Miktar</th><th class="w-unit">Birim</th><th>Üretici</th><th>Not</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>');
  }

  function pageTest(state, n, total) {
    let rows = '';
    state.testPlan.forEach((r, idx) => {
      rows += '<tr>' +
        '<td class="c">' + (idx + 1) + '</td><td>' + esc(r.netLabel) + '</td><td class="b">' + esc(r.testName) + '</td>' +
        '<td>' + esc(r.procedure) + '</td><td>' + esc(r.equipment) + '</td><td>' + esc(r.expectedResult) + '</td></tr>';
    });
    if (!rows) rows = '<tr><td colspan="6" class="empty">Test planı boş.</td></tr>';

    /* Uygulanmayan standart testler, dokümanda gerekçesiyle birlikte belirtilir. */
    let scope = '';
    if (window.HTestStd) {
      const sk = HTestStd.skipped(state);
      if (sk.length) {
        let items = '';
        sk.forEach((x) => { items += '<li><b>' + esc(x.name) + '</b> — ' + esc(x.reason) + '</li>'; });
        scope = '<div class="pdf-notes-box"><div class="pdf-notes-title">KAPSAM DIŞI STANDART TESTLER:</div>' +
          '<ol class="pdf-notes-list">' + items + '</ol></div>';
      }
    }

    return sheet(state, SHEET.test, n, total,
      '<table class="pdf-table small"><thead><tr>' +
      '<th>#</th><th>Bağlantı / Ağ</th><th>Test Adı</th><th>Prosedür</th><th>Ekipman</th><th>Beklenen Sonuç</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>' + scope);
  }

  /* ================= Baskı CSS ================= */

  function printCss() {
    return [
      '* { box-sizing: border-box; }',
      '@page { size: A4 landscape; margin: 0; }',
      'html, body { margin: 0; padding: 0; font-family: Arial, "Segoe UI", sans-serif; color: #111; background: #fff; }',
      /* Yaprak düzeni — tek bir dış çerçeve ve ona hizalanmış üç bant:
       *
       *   ┌─ çerçeve (6 mm içeride) ───────────────────┐
       *   │ üst bant  (1. yaprakta çizelge, sonra şerit)│
       *   │ .pdf-flow  içerik                           │
       *   │ alt bant   notlar | antet                   │
       *   └─────────────────────────────────────────────┘
       *
       * Eskiden çerçeve yoktu; her blok kendi kutusuyla ayrı hizada duruyor,
       * sayfa dağınık görünüyordu. Çerçeve ::before ile absolute çizilir —
       * içerik akışına ve sayfalayıcının ölçümlerine karışmaz.
       *
       * padding-bottom, alt bandın GERÇEK yüksekliğinden büyük olmalıdır:
       * flowLimit() içeriği bu paya göre keser, pay küçük kalırsa içerik
       * antetin üstüne biner (eski değer 34 mm, antet 37,6 mm idi). */
      '.pdf-page { width: 297mm; min-height: 210mm; padding: 9mm 10mm 42mm 10mm; page-break-after: always; position: relative; background: #fff; }',
      '.pdf-page::before { content: ""; position: absolute; top: 6mm; left: 6mm; right: 6mm; bottom: 6mm; border: 0.4mm solid #14202c; pointer-events: none; }',
      '.pdf-page:last-child { page-break-after: auto; }',
      /* İçerik akışı: sayfalayıcı taşan kısmı buradan alıp yeni yaprağa taşır.
       * flow-root, çocukların alt boşluklarının kutudan sızmasını (margin
       * collapse) engeller; böylece ölçülen yükseklik yaprağın gerçek
       * yüksekliğiyle örtüşür. */
      '.pdf-flow { display: flow-root; }',

      '.pdf-top-row { display: flex; align-items: flex-start; gap: 6mm; margin-bottom: 1mm; }',
      '.pdf-top-left { flex: 1; }',
      '.pdf-classif-box { display: inline-block; border: 1px solid #14202c; padding: 0.8mm 2.5mm; font-size: 6.6pt; font-weight: 700; letter-spacing: 0.6px; color: #444; }',
      '.pdf-classif-box span { display: block; font-size: 8.5pt; letter-spacing: 1px; color: #14202c; text-align: center; margin-top: 0.4mm; }',
      '.pdf-sheet-title { font-size: 12pt; font-weight: 700; color: #14202c; margin-top: 3mm; }',
      '.pdf-proj-line { font-size: 9pt; color: #444; }',

      '.pdf-dcc-table { border-collapse: collapse; font-size: 6.3pt; width: 108mm; }',
      '.pdf-dcc-table th { background: #14202c; color: #fff; padding: 0.7mm 1.2mm; border: 1px solid #14202c; text-align: center; font-weight: 700; }',
      '.pdf-dcc-table th.dcc-head { font-size: 7.5pt; letter-spacing: 0.4px; }',
      '.pdf-dcc-table th.desc, .pdf-dcc-table td.desc { text-align: left; }',
      '.pdf-dcc-table td { border: 1px solid #b9c3cc; padding: 0.6mm 1.2mm; text-align: center; }',
      '.pdf-dcc-foot { font-size: 5.9pt; color: #666; text-align: right; margin-bottom: 2mm; }',

      /* İnce üst şerit (2. yapraktan itibaren): tek satır, altında tek çizgi.
       * Üç öğe de aynı taban çizgisinde; ortadaki başlık kalan yeri alır. */
      '.pdf-top-slim { display: flex; align-items: baseline; gap: 4mm; border-bottom: 0.3mm solid #14202c; padding-bottom: 1.2mm; margin-bottom: 2.5mm; }',
      '.pdf-top-slim .pdf-sheet-title { font-size: 10.5pt; margin-top: 0; flex: 1; }',
      '.pdf-slim-classif { font-size: 7pt; font-weight: 700; letter-spacing: 0.8px; color: #14202c; border: 0.3mm solid #14202c; padding: 0.5mm 2mm; white-space: nowrap; }',
      '.pdf-slim-proj { font-size: 8pt; color: #444; white-space: nowrap; }',

      '.pdf-diagram-row { display: flex; gap: 3mm; margin-bottom: 2.5mm; align-items: stretch; }',
      '.pdf-diagram-wrap { flex: 1; height: 74mm; border: 1px solid #ccc; overflow: hidden; }',
      '.pdf-side-col { width: 68mm; display: flex; flex-direction: column; gap: 2.5mm; }',
      '.pdf-side-table { width: 100%; border-collapse: collapse; font-size: 6.4pt; }',
      '.pdf-side-table th { background: #14202c; color: #fff; padding: 0.8mm 1.2mm; text-align: left; border: 1px solid #14202c; }',
      '.pdf-side-table td { border: 1px solid #d7dee4; padding: 0.7mm 1.2mm; }',
      '.pdf-side-table td.num { text-align: center; font-weight: 700; width: 8mm; }',
      '.pdf-side-table .empty { color: #999; text-align: center; }',

      '.pdf-notes-box { border: 1px solid #ccc; padding: 1.5mm 2.5mm; margin-bottom: 2.5mm; }',
      '.pdf-notes-title { font-size: 7.5pt; font-weight: 700; margin-bottom: 0.8mm; }',
      '.pdf-notes-list { margin: 0; padding-left: 5mm; font-size: 7pt; line-height: 1.35; }',
      '.pdf-diagram-svg { width: 100%; height: 100%; display: block; }',
      '.pdf-empty-box { height: 60mm; display: flex; align-items: center; justify-content: center; color: #999; font-size: 9pt; }',
      '.pdf-warn { border: 1px solid #c9820b; background: #fdf6e8; color: #8a5a06; font-size: 7pt; padding: 1.2mm 2mm; margin-bottom: 2mm; }',

      '.pdf-section-title { font-size: 9.5pt; font-weight: 700; color: #14202c; margin: 3mm 0 1.6mm; border-bottom: 1px solid #ccc; padding-bottom: 1mm; }',
      /* Atıf satırı: tam listenin hangi yaprakta olduğunu söyleyen tek satır.
       * Bölüm başlığının hemen altına oturur (başlığın alt boşluğunu yer). */
      '.pdf-ref-line { font-size: 6.4pt; color: #555; font-style: italic; margin: -0.8mm 0 1.6mm; }',
      /* Bağlantı adının altındaki elle yazılmış etiket (marker) metni */
      '.pdf-table td .mk { display: block; font-size: 5.8pt; font-weight: 400; color: #555; }',
      '.pdf-steps { margin: 0 0 4mm; padding-left: 5mm; font-size: 8.5pt; line-height: 1.5; }',
      '.pdf-steps li { margin-bottom: 1.5mm; }',

      '.pdf-table { width: 100%; border-collapse: collapse; font-size: 8pt; }',
      '.pdf-table.small { font-size: 6.6pt; }',
      '.pdf-table th { background: #14202c; color: #fff; text-align: left; padding: 1.2mm 1.6mm; }',
      '.pdf-table td { border: 1px solid #d7dee4; padding: 0.8mm 1.6mm; vertical-align: top; line-height: 1.25; }',
      '.pdf-table td.b { font-weight: 700; }',
      '.pdf-table td.c { text-align: center; }',
      '.pdf-table .empty { color: #999; font-style: italic; }',
      /* Malzeme listesi: 10 sütun A4 yatay yaprağa sığsın diye punto küçültülür
       * ve sayısal sütunlara dar sabit genişlik verilir. */
      '.pdf-table.bom { font-size: 7.4pt; table-layout: auto; }',
      '.pdf-table.bom th, .pdf-table.bom td { padding: 0.7mm 1.1mm; word-break: break-word; }',
      '.pdf-table.bom .w-no { width: 7mm; }',
      '.pdf-table.bom .w-qty { width: 14mm; }',
      '.pdf-table.bom .w-unit { width: 12mm; }',
      /* Parça ve stok numaraları satır ortasından bölünmesin diye yeterli
       * genişlik ayrılır; kalan yeri açıklama / üretici / not paylaşır. */
      '.pdf-table.bom .w-pn { width: 32mm; }',
      '.pdf-table.bom .w-stok { width: 26mm; }',
      '.pdf-table tr { page-break-inside: avoid; }',
      '.pdf-swatch { display: inline-block; width: 2.4mm; height: 2.4mm; border: 0.2mm solid #888; margin-right: 1mm; vertical-align: -0.3mm; }',

      /* Alt bant çerçevenin iç kenarına oturur ve TAM GENİŞLİĞİ kullanır:
       * solda notlar alanı, sağda antet. Eskiden antet sağa yaslıydı ve
       * solundaki 105 mm her yaprakta boş kalıyordu. */
      /* Sol/sağ kenarlar içerikle AYNI eksende (10 mm): çerçeve 6 mm'de, içerik
       * ve alt bant 10 mm'de — üç bant da tek bir dikey hatta hizalanır. */
      '.pdf-page-bottom { position: absolute; bottom: 8mm; left: 10mm; right: 10mm; display: flex; align-items: flex-end; gap: 3mm; }',
      '.pdf-bottom-left { flex: 1; min-width: 0; align-self: stretch; display: flex; align-items: flex-end; }',
      '.pdf-bottom-left .pdf-notes-box { margin-bottom: 0; width: 100%; }',
      '.pdf-bottom-left .pdf-notes-list { font-size: 6.4pt; line-height: 1.3; }',
      '.pdf-bottom-right { flex: 0 0 auto; }',
      '.pdf-tool-stamp { font-size: 5.4pt; color: #aaa; text-align: right; margin-bottom: 0.6mm; }',

      '.pdf-antet { border-collapse: collapse; font-size: 6.8pt; margin-left: auto; width: 172mm; }',
      '.pdf-antet td { border: 1px solid #14202c; padding: 0.7mm 1.4mm; }',
      '.pdf-antet .logo-cell { width: 20mm; text-align: center; vertical-align: middle; padding: 1mm; }',
      '.pdf-antet .logo-cell img { width: 17mm; height: auto; display: block; margin: 0 auto; }',
      '.pdf-antet .logo-fallback { font-size: 11pt; font-weight: 800; letter-spacing: 1px; color: #14202c; }',
      '.pdf-antet .cat { width: 13mm; text-align: center; font-weight: 700; background: #eef1f4; vertical-align: middle; }',
      '.pdf-antet .role { width: 20mm; font-size: 6.4pt; color: #444; }',
      '.pdf-antet .name { width: 26mm; font-weight: 600; }',
      '.pdf-antet .val { font-size: 7pt; }',
      '.pdf-antet .val.wide { vertical-align: middle; }',
      '.pdf-antet .box { width: 18.6mm; text-align: center; vertical-align: middle; padding: 0.6mm 1mm; }',
      '.pdf-antet .box-lab { display: block; font-size: 5.7pt; color: #555; letter-spacing: 0.2px; }',
      '.pdf-antet .box-val { display: block; font-size: 7.4pt; font-weight: 700; color: #14202c; margin-top: 0.3mm; }',

      /* Blok şema öğeleri — baskıya uygun sabit renkler */
      '.conn-box { fill: #fff; stroke: #000; stroke-width: 1.2; }',
      '.conn-title-bar { fill: #14202c; }',
      '.conn-title-text { fill: #fff; font-size: 11px; font-weight: 700; }',
      '.conn-title-badge { fill: rgba(255,255,255,0.75); font-size: 9px; }',
      '.conn-sub-text { fill: #333; font-size: 9px; }',
      '.conn-acc-text { fill: #1e7a3a; font-size: 8.5px; }',
      '.pin-dot { fill: #fff; stroke: #000; stroke-width: 1; }',
      '.pin-dot.connected { fill: #333; }',
      '.pin-dot.shell { stroke: #1e7a3a; stroke-width: 1.5; }',
      '.pin-dot.shell.connected { fill: #1e7a3a; }',
      '.pin-label { font-size: 9px; fill: #000; font-weight: 600; }',
      '.pin-label.shell { fill: #1e7a3a; }',
      '.pin-signal { font-size: 8px; fill: #555; }',
      '.term-box { fill: #fff; stroke: #8a5a06; stroke-width: 1.2; }',
      '.term-symbol rect, .term-symbol path, .term-symbol circle { fill: #fff; stroke: #000; stroke-width: 1.1; }',
      '.term-symbol line { stroke: #000; stroke-width: 1; fill: none; }',
      '.term-ref { font-size: 10px; fill: #000; font-weight: 700; }',
      '.term-sub { font-size: 8px; fill: #555; }',
      '.node-box { fill: #fff; stroke: #000; stroke-width: 1.2; }',
      '.node-symbol rect, .node-symbol circle { fill: none; stroke: #000; stroke-width: 1.1; }',
      '.node-symbol .as-node-dot { fill: #000; stroke: none; }',
      '.node-symbol line { stroke: #000; stroke-width: 1.3; }',
      '.node-ref { font-size: 9.5px; fill: #000; font-weight: 700; }',
      '.node-port { fill: none; stroke: none; }',
      '.comp-box { fill: #fff; stroke: #000; stroke-width: 1.2; }',
      '.comp-symbol rect, .comp-symbol path, .comp-symbol circle { fill: #fff; stroke: #000; stroke-width: 1.2; }',
      '.comp-symbol line { stroke: #000; stroke-width: 1.4; fill: none; }',
      '.comp-ref { font-size: 10px; fill: #000; font-weight: 700; }',
      '.comp-pin-label { font-size: 7.5px; fill: #555; }',
      '.wire-hit { display: none; }',
      '.wire-line { stroke: #333; stroke-width: 1.8; fill: none; }',
      '.wire-stripe { stroke-width: 1.8; fill: none; stroke-dasharray: 5 8; }',
      '.wire-twist { stroke: #666; stroke-width: 0.8; fill: none; stroke-dasharray: 3 4; }',
      '.wire-shield-outline { stroke: #888; stroke-width: 4.4; fill: none; stroke-dasharray: 6 4; opacity: 0.45; }',
      '.wire-label-bg { fill: #fff; opacity: 0.95; stroke: #ccc; stroke-width: 0.6; }',
      '.wire-label { font-size: 9px; fill: #000; font-weight: 700; }',
      '.wire-dim-text { font-size: 7.5px; fill: #444; }',
      '.balloon-circle { fill: #fff; stroke: #b93a3a; stroke-width: 1.2; }',
      '.balloon-text { font-size: 9px; fill: #b93a3a; font-weight: 700; }',

      '.pdf-wiring-wrap { width: 100%; height: 128mm; border: 1px solid #ccc; margin-bottom: 2.5mm; overflow: hidden; }',
      (window.HWireDrawing ? window.HWireDrawing.CSS : ''),

      '.pdf-asm-row { display: flex; gap: 3mm; margin-bottom: 2.5mm; align-items: stretch; }',
      '.pdf-asm-wrap { flex: 1; height: 108mm; border: 1px solid #ccc; overflow: hidden; }',
      '.pdf-guide-wrap { border: 1px solid #ccc; padding: 1mm; }',
      (window.HAssembly ? window.HAssembly.CSS : ''),

      /* Formboard yaprağı — 1:1 KRİTİK: kutuya genişlik/yükseklik VERİLMEZ,
       * içindeki SVG kendi mm ölçüsünü taşır. Yüzde genişlik verilirse şablon
       * kapsayıcıya göre ölçeklenir ve 1:1 olma özelliğini kaybeder. */
      '.pdf-fb-sheet { display: block; }',
      (window.HFormboard ? window.HFormboard.CSS : ''),

      /* Konektör yüz sayfası */
      '.pdf-face-list { display: flex; gap: 4mm; align-items: flex-start; }',
      '.pdf-face-card { flex: 1; min-width: 0; border: 1px solid #ccc; padding: 2mm; page-break-inside: avoid; }',
      '.pdf-face-svg { height: 62mm; margin-bottom: 2mm; }',
      '.pdf-face-svg .fc-svg { width: 100%; height: 100%; }',
      '.pdf-face-table { font-size: 5.9pt; }',
      '.pdf-face-table th { padding: 0.7mm 1mm; }',
      '.pdf-face-table td { padding: 0.5mm 1mm; }',
      '.pdf-face-table tr.shell td { background: #eaf4ec; font-weight: 700; }',
      '.pdf-table tr.mm td { background: #fdf3e0; }',
      (window.HFace ? window.HFace.CSS : '')
    ].join('\n');
  }

  /* ================= Baskı belgesindeki sayfalayıcı =================
   *
   * Bir sayfanın içeriği (uzun BOM / test planı / bağlantı listesi) A4 yatay
   * yaprağa sığmazsa tarayıcı onu kendiliğinden ikinci yaprağa taşırdı; o
   * yaprakta ne antet ne gizlilik bandı olurdu ve "SAYFA 8 / 8" yazısı basılan
   * yaprak sayısını tutmazdı. Aşağıdaki işlev, belge yüklendiğinde taşan
   * akışları ölçüp bölerek her yaprağı kendi üst bandı ve anteti ile
   * tamamlar, sonunda tüm sayfaları yeniden numaralar.
   *
   * Metin olarak baskı HTML'ine gömülür; uygulama global'lerini kullanmaz. */
  function paginateDocument(doc) {
    var MAX_PAGES = 400;
    /* Kırpma payı: alt kenara dayanan içerik, alt piksel yuvarlamaları ve
     * çöken alt boşluklar yüzünden yaprağı yarım piksel aşıp ikinci bir boş
     * yaprağa taşabiliyor. Küçük bir pay bunu tamamen keser. */
    var SAFETY = 3;

    /* 210 mm'nin piksel karşılığı — offsetHeight tam sayıya yuvarladığı için
     * ölçüm kesirli değeri veren getBoundingClientRect ile alınır. */
    var probe = doc.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;height:210mm;width:297mm;';
    doc.body.appendChild(probe);
    var sheetPx = probe.getBoundingClientRect().height;
    doc.body.removeChild(probe);
    if (!sheetPx) return;

    /* Akışın bölünebileceği kapsayıcılar: satır satır (tablo) ya da
     * çocuk çocuk (liste, konektör yüz kartları) taşınabilenler.
     *
     * Çizim + yan sütun satırlarında (montaj / blok şema sayfası) bölünecek
     * olan satırın kendisi değil, yan sütundaki uzun tablodur: çizim yerinde
     * kalır, tabloya sığmayan satırlar sonraki yaprağa geçer. */
    function splitPlan(el, fits) {
      if (el.tagName === 'TABLE') {
        var tb = el.tBodies && el.tBodies[0];
        return tb && tb.rows.length > 1 ? { box: el, units: Array.prototype.slice.call(tb.rows) } : null;
      }
      if (el.tagName === 'OL' || el.tagName === 'UL' ||
        (el.className && String(el.className).indexOf('pdf-face-list') >= 0)) {
        return el.children.length > 1 ? { box: el, units: Array.prototype.slice.call(el.children) } : null;
      }
      if (el.hasAttribute && el.hasAttribute('data-split-inner')) {
        /* Sınırı aşan ilk tablo bölünür: ilk satırı sayfada duran ama son
         * satırı taşan tablo. Tamamen sınırın altındaki (kılavuz) ya da
         * tamamen üstündeki tablolar bölünemez. */
        var tables = el.querySelectorAll('table');
        for (var i = 0; i < tables.length; i++) {
          var body = tables[i].tBodies && tables[i].tBodies[0];
          if (!body || body.rows.length < 2) continue;
          if (fits(body.rows[0]) && !fits(body.rows[body.rows.length - 1])) {
            return { box: tables[i], units: Array.prototype.slice.call(body.rows) };
          }
        }
      }
      return null;
    }

    /* Kapsayıcının, taşınan parçaları alacak boş kopyası (başlık satırı korunur) */
    function emptyClone(el) {
      if (el.tagName === 'TABLE') {
        var t = el.cloneNode(false);
        if (el.tHead) t.appendChild(el.tHead.cloneNode(true));
        t.appendChild(doc.createElement('tbody'));
        return t;
      }
      return el.cloneNode(false);
    }

    function targetOf(clone) {
      return clone.tagName === 'TABLE' ? clone.tBodies[0] : clone;
    }

    /* Kalın üst bandı (gizlilik kutusu + revizyon çizelgesi) ince şeride
     * indirger. Devam yaprağı hiçbir zaman ilk yaprak olamaz, dolayısıyla
     * Doküman Değişiklik Çizelgesi'ni taşımamalıdır: aynı liste her yaprakta
     * tekrarlanınca belge dağınık görünüyordu. Metinler kopyalanan bandın
     * kendi içinden okunur, dışarıdan veri gerekmez. */
    function slimify(row) {
      var slim = doc.createElement('div');
      slim.className = 'pdf-top-slim';
      var cls = row.querySelector('.pdf-classif-box span');
      var title = row.querySelector('.js-sheet-title');
      var proj = row.querySelector('.pdf-proj-line');

      var c = doc.createElement('span');
      c.className = 'pdf-slim-classif';
      c.textContent = cls ? cls.textContent : '';
      slim.appendChild(c);

      if (title) {
        title.className = 'pdf-sheet-title js-sheet-title';
        slim.appendChild(title);
      }

      var p = doc.createElement('span');
      p.className = 'pdf-slim-proj';
      p.textContent = proj ? proj.textContent : '';
      slim.appendChild(p);
      return slim;
    }

    /* Sayfanın üst bandı ve anteti kopyalanarak yeni yaprak açılır. Üst bant
     * kalın biçimdeyse ince şeride indirgenir, çizelge dipnotu düşürülür. */
    function newSheetAfter(page) {
      var next = doc.createElement('section');
      next.className = page.className;
      next.setAttribute('data-cont', '1');
      var i, kids = page.children;
      for (i = 0; i < kids.length; i++) {
        var k = kids[i];
        var cn = k.className ? String(k.className) : '';
        if (cn.indexOf('pdf-flow') >= 0) {
          var f = doc.createElement('div');
          f.className = 'pdf-flow';
          next.appendChild(f);
        } else if (cn.indexOf('pdf-dcc-foot') >= 0) {
          continue;                                   /* çizelge dipnotu taşınmaz */
        } else if (cn.indexOf('pdf-top-row') >= 0) {
          next.appendChild(slimify(k.cloneNode(true)));
        } else {
          next.appendChild(k.cloneNode(true));
        }
      }
      /* Antetin solundaki not alanı devam yaprağında boşaltılır: notlar
       * belgenin tamamı için geçerlidir, her yaprakta tekrarlanmaz. */
      var bl = next.querySelector('.pdf-bottom-left');
      if (bl) bl.innerHTML = '';
      page.parentNode.insertBefore(next, page.nextSibling);
      return next;
    }

    /* Akışın bu yaprakta kullanabileceği yükseklik: yaprağın alt kenarı eksi
     * antet payı. Ölçüler ekran kutularından alınır; yerleşim (flex, position)
     * ne olursa olsun geçerlidir. */
    function flowLimit(page, flow) {
      var padBottom = parseFloat(doc.defaultView.getComputedStyle(page).paddingBottom) || 0;
      return sheetPx - padBottom - SAFETY -
        (flow.getBoundingClientRect().top - page.getBoundingClientRect().top);
    }

    /* Bir yaprağın akışını sığdırır; taşan kısmı yeni yaprağa aktarır.
     * Geriye taşınacak içerik kaldıysa yeni yaprağı döndürür. */
    function reflow(page) {
      var flow = page.querySelector('.pdf-flow');
      if (!flow) return null;
      /* 1:1 basılan yapraklar (formboard) bölünmez: içerikleri tek parça bir
       * şablondur ve gerçek ölçüsü anlamlıdır. */
      if (page.querySelector('.pdf-noscale')) return null;
      var flowTop = flow.getBoundingClientRect().top;
      var limit = flowLimit(page, flow);
      if (limit <= 0) return null;

      var bottomOf = function (el) { return el.getBoundingClientRect().bottom - flowTop; };
      var kids = Array.prototype.slice.call(flow.children);
      if (!kids.length || bottomOf(kids[kids.length - 1]) <= limit + 1) return null;

      /* Sığmayan ilk çocuk */
      var idx = 0;
      while (idx < kids.length && bottomOf(kids[idx]) <= limit) idx++;
      if (idx >= kids.length) return null;

      var target = kids[idx];
      var plan = splitPlan(target, function (el) { return bottomOf(el) <= limit; });
      var moveFrom = idx;          /* bu çocuktan itibaren komple taşınacak */
      var tail = null;             /* bölünen kapsayıcının devamı */

      if (plan) {
        var units = plan.units;
        var u = 0;
        while (u < units.length && bottomOf(units[u]) <= limit) u++;

        /* Dul / yetim satır denetimi.
         *
         * Kesme noktası olduğu gibi kullanılınca yaprak sonunda tek satırlık
         * bir kuyruk ("Test Planı (devam)" yaprağında 1 satır) ya da yaprak
         * başında tek satırlık bir baş kalabiliyordu; belgenin dağınık
         * görünmesinin en somut nedeni buydu.
         *
         *   MIN_KEEP  bu yaprakta kalması gereken en az satır
         *   MIN_MOVE  sonraki yaprağa geçmesi gereken en az satır
         *
         * Kuyruk çok kısaysa kesme noktası yukarı çekilir; bu da bu yaprakta
         * yeterli satır bırakmıyorsa tablo hiç bölünmez, tamamı sonraki
         * yaprağa taşınır. */
        var MIN_KEEP = 3, MIN_MOVE = 2;
        if (u > 0 && u < units.length && units.length - u < MIN_MOVE) {
          u = units.length - MIN_MOVE;
        }
        if (u > 0 && u < MIN_KEEP) u = 0;

        if (u > 0 && u < units.length) {
          tail = emptyClone(plan.box);
          var dest = targetOf(tail);
          for (var j = u; j < units.length; j++) dest.appendChild(units[j]);
          moveFrom = idx + 1;      /* kapsayıcının kendisi bu yaprakta kalır */
        }
      }
      /* İlk çocuk hiç bölünemiyorsa (tek parça çizim) olduğu gibi bırakılır;
       * aksi halde boş yaprak açıp sonsuz döngüye girerdik. */
      if (!tail && moveFrom === 0) moveFrom = 1;
      if (!tail && moveFrom >= kids.length) return null;

      var next = newSheetAfter(page);
      var nflow = next.querySelector('.pdf-flow');
      if (tail) nflow.appendChild(tail);
      for (var k2 = moveFrom; k2 < kids.length; k2++) nflow.appendChild(kids[k2]);
      return nflow.children.length ? next : null;
    }

    /* Antetin solundaki not alanı SABİT yüksekliktedir (antet kadar). Not
     * listesi uzunsa oraya sığmaz ve çerçevenin dışına taşardı; bu durumda
     * notlar akışa geri alınır ve normal sayfalama kuralları işler.
     * Ölçüm reflow'dan ÖNCE yapılır: akış henüz bölünmediği için not kutusunun
     * gerçek yüksekliği okunabilir. */
    var bands = doc.querySelectorAll('.pdf-page-bottom');
    for (var bi = 0; bi < bands.length; bi++) {
      var left = bands[bi].querySelector('.pdf-bottom-left');
      var kutu = left && left.firstElementChild;
      if (!kutu) continue;
      var antet = bands[bi].querySelector('.pdf-antet');
      var yer = antet ? antet.getBoundingClientRect().height : 0;
      if (kutu.getBoundingClientRect().height <= yer + 2) continue;
      var sayfa = bands[bi].parentNode;
      var akis = sayfa && sayfa.querySelector('.pdf-flow');
      if (akis) akis.appendChild(kutu);
    }

    var page = doc.querySelector('.pdf-page');
    var guard = 0;
    while (page && guard++ < MAX_PAGES) {
      var made = reflow(page);
      page = made || page.nextElementSibling;
    }

    /* Bölünemeyen tek parça içerik (büyük bir çizim) hâlâ taşıyorsa, içerik
     * kırpılmasın diye yaprağa sığacak kadar küçültülür — böylece "SAYFA n / m"
     * her zaman basılan yaprak sayısını tutar. Okunaksız olmaması için
     * küçültme %70 ile sınırlıdır. */
    var all = doc.querySelectorAll('.pdf-page');
    for (var f = 0; f < all.length; f++) {
      /* 1:1 yapraklar KÜÇÜLTÜLMEZ. Formboard'un tek anlamı gerçek ölçekte
       * basılmasıdır; %70'e kadar küçültülmüş bir şablon işe yaramaz. */
      if (all[f].querySelector('.pdf-noscale')) continue;
      var fl = all[f].querySelector('.pdf-flow');
      if (!fl) continue;
      var lim = flowLimit(all[f], fl);
      if (lim <= 0 || fl.getBoundingClientRect().height <= lim) continue;

      /* İçerik bir kutuya alınıp ölçeklenir. transform (zoom değil) kullanılır:
       * dönüşüm yerleşim yüksekliğini değiştirmediği için kutunun yüksekliğini
       * sınıra sabitleyebiliyoruz — yaprak baskıda da büyüyemez. */
      var inner = doc.createElement('div');
      inner.className = 'pdf-fitbox';
      while (fl.firstChild) inner.appendChild(fl.firstChild);
      fl.appendChild(inner);

      var k = Math.max(0.5, Math.min(1, lim / inner.getBoundingClientRect().height));
      inner.style.width = (100 / k) + '%';           /* ölçekten önce genişlet */
      k = Math.max(0.5, Math.min(1, lim / inner.getBoundingClientRect().height));
      inner.style.transformOrigin = 'top left';
      inner.style.transform = 'scale(' + k + ')';
      fl.style.height = lim + 'px';
      fl.style.overflow = 'hidden';
    }

    /* Yeniden numaralama: başlık ve antet gerçek yaprak sayısını gösterir */
    var pages = doc.querySelectorAll('.pdf-page');
    for (var p = 0; p < pages.length; p++) {
      var t = pages[p].querySelector('.js-sheet-title');
      if (t) {
        t.textContent = 'Sayfa ' + (p + 1) + ' — ' + (t.getAttribute('data-sheet') || '') +
          (pages[p].getAttribute('data-cont') ? ' (devam)' : '');
      }
      var num = pages[p].querySelector('.js-page-num');
      if (num) num.textContent = (p + 1) + ' / ' + pages.length;
    }
  }

  function buildPdfHtml(state, svgEl) {
    /* Konektör yüz sayfaları sayıya göre çoğaldığı için toplam önce hesaplanır. */
    const faceCount = state.connectors.length ? Math.ceil(state.connectors.length / 3) : 0;
    const hasCrimp = !!(window.HCrimp && HCrimp.buildRows(state).length);
    /* Formboard yaprak sayısı demetin gerçek ölçüsünden çıkar; toplam sayfa
     * sayısı hesaplanmadan önce bir kez üretilir (iki kez kurulmasın diye). */
    const fbSheets = formboardSheets(state);
    const total = 6 + faceCount + (hasCrimp ? 1 : 0) + fbSheets.length;

    let n = 1;
    const pages = [];
    pages.push(pageAssembly(state, n++, total));
    /* Formboard montaj çiziminin hemen ardında: aynı demeti anlatır, biri
     * ölçeksiz genel görünüş, öteki 1:1 tezgâh şablonudur. */
    fbSheets.forEach((svg) => { pages.push(pageFormboard(state, svg, n++, total)); });
    pages.push(pageBlock(state, svgEl, n++, total));
    pages.push(pageWiring(state, n++, total));
    pagesFaces(state, n, total).forEach((p) => { pages.push(p); n++; });
    if (hasCrimp) { pages.push(pageCrimp(state, n++, total)); }
    pages.push(pageNotes(state, n++, total));
    pages.push(pageBom(state, n++, total));
    pages.push(pageTest(state, n++, total));

    /* Sayfalayıcı belgenin sonunda, gövde yerleştikten hemen sonra çalışır;
     * printToPDF / yazdırma bu noktadan sonra tetiklendiği için ölçümler
     * gerçek yaprak düzenini yansıtır. */
    const pager = '<script>(' + paginateDocument.toString() + ')(document);<\/script>';

    return '<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8" />' +
      '<title>' + esc(state.meta.projectName) + '</title>' +
      '<style>' + printCss() + '</style></head><body>' + pages.join('\n') + pager + '</body></html>';
  }

  window.HPdf = { buildPdfHtml, cloneSvgMarkup, paginateDocument };
})();

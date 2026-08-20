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
    block: 'Kablaj Blok Şeması',
    wiring: 'Wiring Diagram (Elektriksel Bağlantı Şeması)',
    faces: 'Konektör Yüz Diyagramları ve Pin Tabloları',
    notes: 'Montaj ve Entegrasyon Notları',
    bom: 'Malzeme Listesi (BOM)',
    crimp: 'Kıvırma Çizelgesi ve Alet Listesi',
    test: 'Test Planı'
  };

  /* ---- Üst bant: gizlilik + başlık + doküman değişiklik çizelgesi ---- */
  function pageHeader(state, sheetName, pageNum) {
    const title = (pageNum != null ? 'Sayfa ' + pageNum + ' — ' : '') + sheetName;
    const m = state.meta;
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
      '  <div class="pdf-sheet-title">' + esc(title) + '</div>' +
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

  /* ---- Sağ alt antet ---- */
  function pageFooter(state, pageNum, totalPages) {
    const m = state.meta;
    const logo = (typeof window !== 'undefined' && window.EHSIM_LOGO) ? window.EHSIM_LOGO : '';
    const ver = (window.HVersion ? window.HVersion.APP_VERSION : '');
    return '<div class="pdf-page-bottom">' +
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
      '  <td class="val wide" colspan="5"><b>Parça No :</b> ' + esc(m.partNumber) + '</td>' +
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
      '  <td class="box"><span class="box-lab">SAYFA</span><span class="box-val">' + pageNum + ' / ' + totalPages + '</span></td>' +
      '</tr>' +
      '</table></div>';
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
  function buildConnectionsTable(state) {
    let rows = '';
    state.wires.forEach((w, i) => {
      const a = HSchema.endpointInfo(state, w.endA);
      const b = HSchema.endpointInfo(state, w.endB);
      const color = HSchema.wireColor(state, w);
      rows += '<tr>' +
        '<td class="c">' + (i + 1) + '</td>' +
        '<td class="b">' + esc(HSchema.computeWireLabel(state, w)) + '</td>' +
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
        '<td>' + esc(c.partNumber) + '</td>' +
        '<td>' + esc(HSchema.labelOf(HSchema.GENDERS, c.gender)) + '</td>' +
        '<td class="c">' + HSchema.signalPins(c).length + '</td>' +
        '<td class="c">' + (c.shell.present ? (c.shell.size ? 'Var (' + esc(c.shell.size) + ')' : 'Var') : '—') + '</td>' +
        '<td class="c">' + esc(c.shell.keying || '—') + '</td>' +
        '<td>' + esc(accs.join(', ') || '—') + '</td>' +
        '</tr>';
    });
    if (!rows) rows = '<tr><td colspan="8" class="empty">Konektör tanımlanmadı.</td></tr>';
    return '<table class="pdf-table small"><thead><tr>' +
      '<th>Ref Des</th><th>Adı</th><th>Parça No</th><th>Cinsiyet</th><th>Pin</th><th>Gövde</th><th>Keying</th><th>Aksesuarlar</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>';
  }

  function buildLabelLegend(state) {
    let rows = '';
    state.wires.forEach((w, idx) => {
      const label = HSchema.computeWireLabel(state, w);
      rows += '<tr><td class="num">' + (idx + 1) + '</td><td>' + esc(w.markerText || label) + '</td></tr>';
    });
    if (!rows) rows = '<tr><td colspan="2" class="empty">—</td></tr>';
    return '<table class="pdf-side-table"><thead>' +
      '<tr><th colspan="2">ETİKET DETAYLARI</th></tr><tr><th>NO</th><th>AÇIKLAMA</th></tr>' +
      '</thead><tbody>' + rows + '</tbody></table>';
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

  /* ================= Sayfalar ================= */

  function pageAssembly(state, n, total) {
    const res = window.HAssembly ? window.HAssembly.build(state) : { svg: '', labels: [], warnings: [] };
    let labelRows = '';
    res.labels.forEach((l) => { labelRows += '<tr><td class="num">' + l.no + '</td><td>' + esc(l.text) + '</td></tr>'; });
    if (!labelRows) labelRows = '<tr><td colspan="2" class="empty">—</td></tr>';

    let warn = '';
    (res.warnings || []).forEach((w) => { warn += '<div class="pdf-warn">⚠ ' + esc(w) + '</div>'; });

    const guide = window.HAssembly ? window.HAssembly.buildCoveringGuide() : '';

    return '<section class="pdf-page">' + pageHeader(state, SHEET.assembly, n) +
      '<div class="pdf-asm-row">' +
      '  <div class="pdf-asm-wrap">' + res.svg + '</div>' +
      '  <div class="pdf-side-col">' +
      '    <table class="pdf-side-table"><thead><tr><th colspan="2">ETİKET DETAYLARI</th></tr>' +
      '    <tr><th>NO</th><th>AÇIKLAMA</th></tr></thead><tbody>' + labelRows + '</tbody></table>' +
      '    <div class="pdf-guide-wrap">' + guide + '</div>' +
      '  </div>' +
      '</div>' + warn + buildMfgNotes(state) + pageFooter(state, n, total) + '</section>';
  }

  function pageBlock(state, svgEl, n, total) {
    return '<section class="pdf-page">' + pageHeader(state, SHEET.block, n) +
      '<div class="pdf-diagram-row">' +
      '  <div class="pdf-diagram-wrap">' + cloneSvgMarkup(svgEl) + '</div>' +
      '  <div class="pdf-side-col">' + buildLabelLegend(state) + '</div>' +
      '</div>' +
      '<div class="pdf-section-title">Konektör Listesi</div>' + buildConnectorTable(state) +
      '<div class="pdf-section-title">Bağlantı Listesi</div>' + buildConnectionsTable(state) +
      pageFooter(state, n, total) + '</section>';
  }

  function pageWiring(state, n, total) {
    const svg = window.HWireDrawing ? window.HWireDrawing.buildSvg(state) : '';
    return '<section class="pdf-page">' + pageHeader(state, SHEET.wiring, n) +
      '<div class="pdf-wiring-wrap">' + svg + '</div>' + buildMfgNotes(state) +
      pageFooter(state, n, total) + '</section>';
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
      pages.push('<section class="pdf-page">' + pageHeader(state, SHEET.faces, pageNo) +
        '<div class="pdf-face-list">' + cards + '</div>' +
        pageFooter(state, pageNo, total) + '</section>');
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

    let contacts = '';
    HCrimp.contactSummary(rows).forEach((c) => {
      contacts += '<tr><td class="b">' + esc(c.pn || '—') + '</td><td class="c">' + esc(c.size || '—') +
        '</td><td>' + esc(c.type) + '</td><td class="c">' + c.count + '</td><td>' + esc(c.refs.join(', ')) + '</td></tr>';
    });
    if (!contacts) contacts = '<tr><td colspan="5" class="empty">—</td></tr>';

    return '<section class="pdf-page">' + pageHeader(state, SHEET.crimp, n) +
      '<table class="pdf-table small"><thead><tr>' +
      '<th>#</th><th>Ref Des</th><th>Kavite</th><th>Sinyal</th><th>Kontak</th><th>Boyut</th><th>Kontak P/N</th>' +
      '<th>AWG</th><th>Renk</th><th>Soyma Boyu</th><th>Kıvırma Aleti</th><th>Pozisyoner</th><th>Asgari Çekme</th>' +
      '</tr></thead><tbody>' + body + '</tbody></table>' +
      '<div class="pdf-crimp-row">' +
      '  <div><div class="pdf-section-title">Hazırlanacak Alet Listesi</div>' +
      '    <table class="pdf-table small"><thead><tr><th>Kıvırma Aleti</th><th>Pozisyoner</th><th>Kontak Boyutu</th><th>Uç Adedi</th></tr></thead>' +
      '    <tbody>' + tools + '</tbody></table></div>' +
      '  <div><div class="pdf-section-title">Kontak Sipariş Özeti</div>' +
      '    <table class="pdf-table small"><thead><tr><th>Kontak P/N</th><th>Boyut</th><th>Tip</th><th>Adet</th><th>Konektörler</th></tr></thead>' +
      '    <tbody>' + contacts + '</tbody></table></div>' +
      '</div>' +
      '<div class="pdf-notes-box"><div class="pdf-notes-title">KABUL KRİTERLERİ:</div>' +
      '<ol class="pdf-notes-list">' +
      '<li>Tel telciklerinin tamamı kıvırma namlusunda olmalı; yalıtım kıvırma bölgesinde yalıtım kavranmış, iletken kıvırmasında dışarıda telcik kalmamış olmalıdır (IPC/WHMA-A-620 Sınıf 3).</li>' +
      '<li>Her kıvırma, çizelgede belirtilen asgari çekme kuvvetinde kopmadan dayanmalıdır.</li>' +
      '<li>' + esc(window.HCrimpSpec ? HCrimpSpec.CRIMP_HEIGHT_METHOD : '') + '</li>' +
      '<li>Kıvırma aletleri kalibrasyon geçerlilik süresi içinde olmalı; her vardiya başında ilk parça onayı yapılmalıdır.</li>' +
      '</ol></div>' +
      pageFooter(state, n, total) + '</section>';
  }

  function pageNotes(state, n, total) {
    let steps = '';
    state.assemblySteps.forEach((s) => { steps += '<li>' + esc(s.text) + '</li>'; });
    if (!steps) steps = '<li class="empty">Genel montaj adımı tanımlanmadı.</li>';

    let rows = '';
    state.wires.forEach((w) => {
      const a = HSchema.endpointInfo(state, w.endA);
      const b = HSchema.endpointInfo(state, w.endB);
      rows += '<tr>' +
        '<td class="b">' + esc(HSchema.computeWireLabel(state, w)) + '</td>' +
        '<td>' + esc(a.label) + '</td><td>' + esc(b.label) + '</td>' +
        '<td>' + esc(HSchema.labelOf(HSchema.CABLE_TYPES, w.cableType)) + '</td>' +
        '<td class="c">' + (w.shielded ? 'Evet' : 'Hayır') + '</td>' +
        '<td>' + (esc(w.notes) || '<span class="empty">—</span>') + '</td></tr>';
    });
    if (!rows) rows = '<tr><td colspan="6" class="empty">Bağlantı tanımlanmadı.</td></tr>';

    let nodeRows = '';
    state.nodes.forEach((nd) => {
      nodeRows += '<tr><td class="b">' + esc(nd.refDes) + '</td>' +
        '<td>' + esc(HSchema.labelOf(HSchema.NODE_TYPES, nd.type)) + '</td>' +
        '<td>' + esc(HSchema.labelOf(HSchema.SPLICE_METHODS, nd.method)) + '</td>' +
        '<td>' + esc(nd.partNumber || '—') + '</td>' +
        '<td>' + (esc(nd.note) || '<span class="empty">—</span>') + '</td></tr>';
    });

    return '<section class="pdf-page">' + pageHeader(state, SHEET.notes, n) +
      '<div class="pdf-section-title">Genel Montajcı Talimatları</div>' +
      '<ol class="pdf-steps">' + steps + '</ol>' +
      (nodeRows
        ? '<div class="pdf-section-title">Demet Noktaları (Dallanma / Ek / Topraklama)</div>' +
        '<table class="pdf-table small"><thead><tr><th>Ref Des</th><th>Tip</th><th>Yöntem</th><th>Parça No</th><th>Not</th></tr></thead>' +
        '<tbody>' + nodeRows + '</tbody></table>'
        : '') +
      '<div class="pdf-section-title">Bağlantı Bazlı Özel Notlar</div>' +
      '<table class="pdf-table small"><thead><tr><th>Bağlantı Adı</th><th>Uç A</th><th>Uç B</th><th>Kablo Tipi</th><th>Ekran</th><th>Montaj / Özel Notu</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      pageFooter(state, n, total) + '</section>';
  }

  function pageBom(state, n, total) {
    let rows = '';
    state.bom.forEach((r, idx) => {
      rows += '<tr>' +
        '<td class="c">' + (idx + 1) + '</td><td>' + esc(r.item) + '</td><td>' + esc(r.refDes) + '</td>' +
        '<td>' + esc(r.partNumber) + '</td><td>' + esc(r.description) + '</td>' +
        '<td class="c">' + esc(r.qty) + '</td><td class="c">' + esc(r.unit) + '</td>' +
        '<td>' + esc(r.manufacturer) + '</td><td>' + esc(r.notes) + '</td></tr>';
    });
    if (!rows) rows = '<tr><td colspan="9" class="empty">Malzeme listesi boş.</td></tr>';
    return '<section class="pdf-page">' + pageHeader(state, SHEET.bom, n) +
      '<table class="pdf-table"><thead><tr>' +
      '<th>#</th><th>Kalem</th><th>Ref Des</th><th>Parça No</th><th>Açıklama</th><th>Miktar</th><th>Birim</th><th>Üretici</th><th>Not</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>' +
      pageFooter(state, n, total) + '</section>';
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

    return '<section class="pdf-page">' + pageHeader(state, SHEET.test, n) +
      '<table class="pdf-table small"><thead><tr>' +
      '<th>#</th><th>Bağlantı / Ağ</th><th>Test Adı</th><th>Prosedür</th><th>Ekipman</th><th>Beklenen Sonuç</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table>' + scope +
      pageFooter(state, n, total) + '</section>';
  }

  /* ================= Baskı CSS ================= */

  function printCss() {
    return [
      '* { box-sizing: border-box; }',
      '@page { size: A4 landscape; margin: 0; }',
      'html, body { margin: 0; padding: 0; font-family: Arial, "Segoe UI", sans-serif; color: #111; background: #fff; }',
      '.pdf-page { width: 297mm; min-height: 210mm; padding: 8mm 10mm 34mm 10mm; page-break-after: always; position: relative; background: #fff; }',
      '.pdf-page:last-child { page-break-after: auto; }',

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
      '.pdf-steps { margin: 0 0 4mm; padding-left: 5mm; font-size: 8.5pt; line-height: 1.5; }',
      '.pdf-steps li { margin-bottom: 1.5mm; }',

      '.pdf-table { width: 100%; border-collapse: collapse; font-size: 8pt; }',
      '.pdf-table.small { font-size: 6.6pt; }',
      '.pdf-table th { background: #14202c; color: #fff; text-align: left; padding: 1.2mm 1.6mm; }',
      '.pdf-table td { border: 1px solid #d7dee4; padding: 0.8mm 1.6mm; vertical-align: top; line-height: 1.25; }',
      '.pdf-table td.b { font-weight: 700; }',
      '.pdf-table td.c { text-align: center; }',
      '.pdf-table .empty { color: #999; font-style: italic; }',
      '.pdf-table tr { page-break-inside: avoid; }',
      '.pdf-swatch { display: inline-block; width: 2.4mm; height: 2.4mm; border: 0.2mm solid #888; margin-right: 1mm; vertical-align: -0.3mm; }',

      '.pdf-page-bottom { position: absolute; bottom: 3mm; left: 10mm; right: 10mm; }',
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

      /* Konektör yüz sayfası */
      '.pdf-face-list { display: flex; gap: 4mm; align-items: flex-start; }',
      '.pdf-face-card { flex: 1; min-width: 0; border: 1px solid #ccc; padding: 2mm; page-break-inside: avoid; }',
      '.pdf-face-svg { height: 62mm; margin-bottom: 2mm; }',
      '.pdf-face-svg .fc-svg { width: 100%; height: 100%; }',
      '.pdf-face-table { font-size: 5.9pt; }',
      '.pdf-face-table th { padding: 0.7mm 1mm; }',
      '.pdf-face-table td { padding: 0.5mm 1mm; }',
      '.pdf-face-table tr.shell td { background: #eaf4ec; font-weight: 700; }',
      '.pdf-crimp-row { display: flex; gap: 4mm; margin-top: 2mm; }',
      '.pdf-crimp-row > div { flex: 1; min-width: 0; }',
      '.pdf-table tr.mm td { background: #fdf3e0; }',
      (window.HFace ? window.HFace.CSS : '')
    ].join('\n');
  }

  function buildPdfHtml(state, svgEl) {
    /* Konektör yüz sayfaları sayıya göre çoğaldığı için toplam önce hesaplanır. */
    const faceCount = state.connectors.length ? Math.ceil(state.connectors.length / 3) : 0;
    const hasCrimp = !!(window.HCrimp && HCrimp.buildRows(state).length);
    const total = 6 + faceCount + (hasCrimp ? 1 : 0);

    let n = 1;
    const pages = [];
    pages.push(pageAssembly(state, n++, total));
    pages.push(pageBlock(state, svgEl, n++, total));
    pages.push(pageWiring(state, n++, total));
    pagesFaces(state, n, total).forEach((p) => { pages.push(p); n++; });
    if (hasCrimp) { pages.push(pageCrimp(state, n++, total)); }
    pages.push(pageNotes(state, n++, total));
    pages.push(pageBom(state, n++, total));
    pages.push(pageTest(state, n++, total));

    return '<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8" />' +
      '<title>' + esc(state.meta.projectName) + '</title>' +
      '<style>' + printCss() + '</style></head><body>' + pages.join('\n') + '</body></html>';
  }

  window.HPdf = { buildPdfHtml, cloneSvgMarkup };
})();

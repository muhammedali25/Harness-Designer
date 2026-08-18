/* Harness Designer - builds a self-contained print HTML (4 pages, A4 landscape) */
(function () {
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* Ust bant: solda gizlilik derecesi, ortada sayfa basligi,
     sagda Dokuman Degisiklik Cizelgesi (Visio antedindeki gibi). */
  function pageHeader(state, title, pageNum, totalPages) {
    const m = state.meta;
    let revRows = '';
    (state.revisionHistory || []).forEach((r) => {
      revRows += `<tr>
        <td>${esc(r.no) || '-'}</td><td>${esc(r.date) || '-'}</td>
        <td>${esc(r.bs) || '-'}</td><td>${esc(r.tr) || '-'}</td>
        <td class="desc">${esc(r.description) || '-'}</td></tr>`;
    });
    if (!revRows) revRows = '<tr><td>-</td><td>-</td><td>-</td><td>-</td><td class="desc">-</td></tr>';

    return `
      <div class="pdf-top-row">
        <div class="pdf-top-left">
          <div class="pdf-classif-box">GIZLILIK DERECESI<span>${esc(m.classification)}</span></div>
          <div class="pdf-sheet-title">${esc(title)}</div>
          <div class="pdf-proj-line">${esc(m.projectName)}</div>
        </div>
        <table class="pdf-dcc-table">
          <tr><th colspan="5" class="dcc-head">Dokuman Degisiklik Cizelgesi</th></tr>
          <tr><th colspan="2">Yayin</th><th colspan="2">Degisiklik</th><th rowspan="2" class="desc">Aciklama</th></tr>
          <tr><th>No</th><th>Tarih</th><th>B/S<sup>(1)</sup></th><th>Tr<sup>(2)</sup></th></tr>
          ${revRows}
        </table>
      </div>
      <div class="pdf-dcc-foot">(1) Degisen sayfa ve/veya bolum &nbsp;&nbsp; (2) Degisiklik turu "E": Ekleme, "S": Silme, "G": Guncelleme</div>`;
  }

  /* Sag alt antet: logo + onay bloklari + parca/dokuman bilgileri (Visio ile ayni yerlesim) */
  function pageFooter(state, pageNum, totalPages) {
    const m = state.meta;
    const logo = (typeof window !== 'undefined' && window.EHSIM_LOGO) ? window.EHSIM_LOGO : '';
    return `
      <div class="pdf-page-bottom">
        <table class="pdf-antet">
          <tr>
            <td class="logo-cell" rowspan="6">
              ${logo ? `<img src="${logo}" alt="EHSIM" />` : '<div class="logo-fallback">EHSIM</div>'}
            </td>
            <td class="cat" rowspan="2">Tasarim</td>
            <td class="role">Cizen</td>
            <td class="name">${esc(m.drawnBy) || '&nbsp;'}</td>
            <td class="val wide" colspan="5" rowspan="2"><b>Tanim :</b> ${esc(m.description)}</td>
          </tr>
          <tr>
            <td class="role">Tasarim</td>
            <td class="name">${esc(m.designerName) || '&nbsp;'}</td>
          </tr>
          <tr>
            <td class="cat" rowspan="3">Kontrol</td>
            <td class="role">Grup Lideri</td>
            <td class="name">${esc(m.groupLeader) || '&nbsp;'}</td>
            <td class="val wide" colspan="5"><b>Parca No :</b> ${esc(m.partNumber)}</td>
          </tr>
          <tr>
            <td class="role">Konfigurasyon</td>
            <td class="name">${esc(m.configuration) || '&nbsp;'}</td>
            <td class="val wide" colspan="5"><b>Dok. No :</b> ${esc(m.drawingNumber)}</td>
          </tr>
          <tr>
            <td class="role">Kalite</td>
            <td class="name">${esc(m.quality) || '&nbsp;'}</td>
            <td class="box" rowspan="2"><span class="box-lab">Rev.No</span><span class="box-val">${esc(m.revision)}</span></td>
            <td class="box" rowspan="2"><span class="box-lab">Syf. Boyutu</span><span class="box-val">${esc(m.sheetSize)}</span></td>
            <td class="box" rowspan="2"><span class="box-lab">Olcek</span><span class="box-val">${esc(m.scale)}</span></td>
            <td class="box" rowspan="2"><span class="box-lab">CAGE KODU</span><span class="box-val">${esc(m.cageCode)}</span></td>
            <td class="box"><span class="box-lab">TARIH / DATE</span><span class="box-val">${esc(m.date)}</span></td>
          </tr>
          <tr>
            <td class="cat">Onay</td>
            <td class="role">Proje Yoneticisi</td>
            <td class="name">${esc(m.projectManager) || '&nbsp;'}</td>
            <td class="box"><span class="box-lab">SAYFA</span><span class="box-val">${pageNum} / ${totalPages}</span></td>
          </tr>
        </table>
      </div>`;
  }

  function computeContentBBox(svgEl) {
    try {
      const bb = svgEl.getBBox();
      if (bb.width > 0 && bb.height > 0) return bb;
    } catch (e) { /* ignore */ }
    return { x: 0, y: 0, width: 800, height: 500 };
  }

  function cloneSvgMarkup(svgEl) {
    const bbox = computeContentBBox(svgEl);
    const clone = svgEl.cloneNode(true);
    const pending = clone.querySelector('#pendingWireLine');
    if (pending) pending.remove();
    clone.removeAttribute('width');
    clone.removeAttribute('height');
    const pad = 24;
    clone.setAttribute('viewBox', `${bbox.x - pad} ${bbox.y - pad} ${bbox.width + pad * 2} ${bbox.height + pad * 2}`);
    clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    clone.setAttribute('class', 'pdf-diagram-svg');
    return clone.outerHTML;
  }

  function buildConnectionsTable(state) {
    let rows = '';
    state.wires.forEach((w) => {
      const a = HState.endpointInfo(state, w.endA);
      const b = HState.endpointInfo(state, w.endB);
      rows += `<tr>
        <td class="b">${esc(HState.computeWireLabel(state, w))}</td>
        <td>${esc(a.label)}</td>
        <td>${esc(a.signal)}</td>
        <td>${esc(b.label)}</td>
        <td>${esc(b.signal)}</td>
        <td>${esc(w.cableType)}</td>
        <td>${esc(w.awg)}</td>
        <td>${esc(w.color)}</td>
        <td>${w.shielded ? 'Evet' : 'Hayir'}</td>
        <td>${esc(w.lengthMm)}</td>
      </tr>`;
    });
    if (!rows) rows = '<tr><td colspan="10" class="empty">Baglanti tanimlanmadi.</td></tr>';
    return `<table class="pdf-table small">
      <thead><tr>
        <th>Baglanti Adi</th><th>Uc A</th><th>Sinyal A</th><th>Uc B</th><th>Sinyal B</th>
        <th>Kablo Tipi</th><th>AWG</th><th>Renk</th><th>Ekran</th><th>Uzunluk(mm)</th>
      </tr></thead>
      <tbody>${rows}</tbody></table>`;
  }

  function buildRevisionTable(state) {
    let rows = '';
    (state.revisionHistory || []).forEach((r) => {
      rows += `<tr><td>${esc(r.rev)}</td><td>${esc(r.description)}</td><td>${esc(r.drawnBy)}</td><td>${esc(r.date)}</td></tr>`;
    });
    if (!rows) rows = '<tr><td colspan="4" class="empty">-</td></tr>';
    return `<table class="pdf-side-table">
      <thead><tr><th colspan="4">REVIZYON GECMISI</th></tr>
      <tr><th>REV</th><th>ACIKLAMA</th><th>HAZIRLAYAN</th><th>TARIH</th></tr></thead>
      <tbody>${rows}</tbody></table>`;
  }

  function buildLabelLegend(state) {
    let rows = '';
    state.wires.forEach((w, idx) => {
      const label = HState.computeWireLabel(state, w);
      rows += `<tr><td class="num">${idx + 1}</td><td>${esc(w.markerText || label)}</td></tr>`;
    });
    if (!rows) rows = '<tr><td colspan="2" class="empty">-</td></tr>';
    return `<table class="pdf-side-table">
      <thead><tr><th colspan="2">ETIKET DETAYLARI</th></tr>
      <tr><th>NO</th><th>ACIKLAMA</th></tr></thead>
      <tbody>${rows}</tbody></table>`;
  }

  function buildMfgNotes(state) {
    let items = '';
    (state.manufacturingNotes || []).forEach((n) => {
      if (n && n.trim()) items += `<li>${esc(n)}</li>`;
    });
    if (!items) return '';
    return `<div class="pdf-notes-box">
      <div class="pdf-notes-title">NOTLAR:</div>
      <ol class="pdf-notes-list">${items}</ol>
    </div>`;
  }

  function buildPage1(state, svgEl, pageNum, totalPages) {
    return `<section class="pdf-page">
      ${pageHeader(state, 'Sayfa 2 - Kablaj Blok Semasi', pageNum, totalPages)}
      <div class="pdf-diagram-row">
        <div class="pdf-diagram-wrap">${cloneSvgMarkup(svgEl)}</div>
        <div class="pdf-side-col">
          ${buildLabelLegend(state)}
        </div>
      </div>
      ${buildMfgNotes(state)}
      ${buildConnectionsTable(state)}
      ${pageFooter(state, pageNum, totalPages)}
    </section>`;
  }

  /* Montaj (Assembly) teknik cizimi - PDF sayfa 1 */
  function buildAssemblyPage(state, pageNum, totalPages) {
    const res = (typeof window !== 'undefined' && window.HAssembly)
      ? window.HAssembly.build(state) : { svg: '', labels: [] };
    let labelRows = '';
    res.labels.forEach((l) => {
      labelRows += `<tr><td class="num">${l.no}</td><td>${esc(l.text)}</td></tr>`;
    });
    if (!labelRows) labelRows = '<tr><td colspan="2" class="empty">-</td></tr>';

    const guide = (typeof window !== 'undefined' && window.HAssembly)
      ? window.HAssembly.buildCoveringGuide() : '';

    return `<section class="pdf-page">
      ${pageHeader(state, 'Sayfa 1 - Harness Montaj Cizimi', pageNum, totalPages)}
      <div class="pdf-asm-row">
        <div class="pdf-asm-wrap">${res.svg}</div>
        <div class="pdf-side-col">
          <table class="pdf-side-table">
            <thead><tr><th colspan="2">ETIKET DETAYLARI</th></tr>
            <tr><th>NO</th><th>ACIKLAMA</th></tr></thead>
            <tbody>${labelRows}</tbody>
          </table>
          <div class="pdf-guide-wrap">${guide}</div>
        </div>
      </div>
      ${buildMfgNotes(state)}
      ${pageFooter(state, pageNum, totalPages)}
    </section>`;
  }

  /* Wire Drawing sayfasi: elektriksel baglanti semasi */
  function buildWiringPage(state, pageNum, totalPages) {
    const svg = (typeof window !== 'undefined' && window.HWireDrawing)
      ? window.HWireDrawing.buildSvg(state) : '';
    return `<section class="pdf-page">
      ${pageHeader(state, 'Sayfa 3 - Wiring Diagram (Elektriksel Baglanti Semasi)', pageNum, totalPages)}
      <div class="pdf-wiring-wrap">${svg}</div>
      ${buildMfgNotes(state)}
      ${pageFooter(state, pageNum, totalPages)}
    </section>`;
  }

  function buildPage2(state, pageNum, totalPages) {
    let steps = '';
    state.assemblySteps.forEach((s, idx) => {
      steps += `<li>${esc(s.text)}</li>`;
    });
    if (!steps) steps = '<li class="empty">Genel montaj adimi tanimlanmadi.</li>';

    let rows = '';
    state.wires.forEach((w) => {
      const a = HState.endpointInfo(state, w.endA);
      const b = HState.endpointInfo(state, w.endB);
      rows += `<tr>
        <td class="b">${esc(HState.computeWireLabel(state, w))}</td>
        <td>${esc(a.label)}</td>
        <td>${esc(b.label)}</td>
        <td>${esc(w.cableType)}</td>
        <td>${w.shielded ? 'Evet' : 'Hayir'}</td>
        <td>${esc(w.notes) || '<span class="empty">-</span>'}</td>
      </tr>`;
    });
    if (!rows) rows = '<tr><td colspan="6" class="empty">Baglanti tanimlanmadi.</td></tr>';

    return `<section class="pdf-page">
      ${pageHeader(state, 'Sayfa 4 - Montaj ve Entegrasyon Notlari', pageNum, totalPages)}
      <div class="pdf-section-title">Genel Montajci Talimatlari</div>
      <ol class="pdf-steps">${steps}</ol>
      <div class="pdf-section-title">Baglanti Bazli Ozel Notlar</div>
      <table class="pdf-table small">
        <thead><tr><th>Baglanti Adi</th><th>Uc A</th><th>Uc B</th><th>Kablo Tipi</th><th>Ekran</th><th>Montaj / Ozel Notu</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${pageFooter(state, pageNum, totalPages)}
    </section>`;
  }

  function buildPage3(state, pageNum, totalPages) {
    let rows = '';
    state.bom.forEach((r, idx) => {
      rows += `<tr>
        <td>${idx + 1}</td>
        <td>${esc(r.item)}</td>
        <td>${esc(r.refDes)}</td>
        <td>${esc(r.partNumber)}</td>
        <td>${esc(r.description)}</td>
        <td>${esc(r.qty)}</td>
        <td>${esc(r.unit)}</td>
        <td>${esc(r.manufacturer)}</td>
        <td>${esc(r.notes)}</td>
      </tr>`;
    });
    if (!rows) rows = '<tr><td colspan="9" class="empty">BOM bos.</td></tr>';
    return `<section class="pdf-page">
      ${pageHeader(state, 'Sayfa 5 - Malzeme Listesi (BOM)', pageNum, totalPages)}
      <table class="pdf-table">
        <thead><tr><th>#</th><th>Kalem</th><th>Ref Des</th><th>Parca No</th><th>Aciklama</th><th>Miktar</th><th>Birim</th><th>Uretici</th><th>Not</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${pageFooter(state, pageNum, totalPages)}
    </section>`;
  }

  function buildPage4(state, pageNum, totalPages) {
    let rows = '';
    state.testPlan.forEach((r, idx) => {
      rows += `<tr>
        <td>${idx + 1}</td>
        <td>${esc(r.netLabel)}</td>
        <td>${esc(r.testName)}</td>
        <td>${esc(r.procedure)}</td>
        <td>${esc(r.equipment)}</td>
        <td>${esc(r.expectedResult)}</td>
      </tr>`;
    });
    if (!rows) rows = '<tr><td colspan="6" class="empty">Test plani bos.</td></tr>';
    return `<section class="pdf-page">
      ${pageHeader(state, 'Sayfa 6 - Test Plani', pageNum, totalPages)}
      <table class="pdf-table small">
        <thead><tr><th>#</th><th>Baglanti / Ag</th><th>Test Adi</th><th>Prosedur</th><th>Ekipman</th><th>Beklenen Sonuc</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${pageFooter(state, pageNum, totalPages)}
    </section>`;
  }

  const PRINT_CSS = `
    * { box-sizing: border-box; }
    @page { size: A4 landscape; margin: 0; }
    html, body { margin: 0; padding: 0; font-family: Arial, "Segoe UI", sans-serif; color: #111; }
    .pdf-page { width: 297mm; min-height: 210mm; padding: 8mm 10mm 34mm 10mm; page-break-after: always; position: relative; }
    .pdf-page:last-child { page-break-after: auto; }

    /* ---- Ust bant: gizlilik + baslik + Dokuman Degisiklik Cizelgesi ---- */
    .pdf-top-row { display: flex; align-items: flex-start; gap: 6mm; margin-bottom: 1mm; }
    .pdf-top-left { flex: 1; }
    .pdf-classif-box { display: inline-block; border: 1px solid #14202c; padding: 0.8mm 2.5mm; font-size: 6.6pt; font-weight: 700; letter-spacing: 0.6px; color: #444; }
    .pdf-classif-box span { display: block; font-size: 8.5pt; letter-spacing: 1px; color: #14202c; text-align: center; margin-top: 0.4mm; }
    .pdf-sheet-title { font-size: 12pt; font-weight: 700; color: #14202c; margin-top: 3mm; }
    .pdf-proj-line { font-size: 9pt; color: #444; }

    .pdf-dcc-table { border-collapse: collapse; font-size: 6.3pt; width: 108mm; }
    .pdf-dcc-table th { background: #14202c; color: #fff; padding: 0.7mm 1.2mm; border: 1px solid #14202c; text-align: center; font-weight: 700; }
    .pdf-dcc-table th.dcc-head { font-size: 7.5pt; letter-spacing: 0.4px; }
    .pdf-dcc-table th.desc, .pdf-dcc-table td.desc { text-align: left; }
    .pdf-dcc-table td { border: 1px solid #b9c3cc; padding: 0.6mm 1.2mm; text-align: center; }
    .pdf-dcc-foot { font-size: 5.9pt; color: #666; text-align: right; margin-bottom: 2mm; }

    .pdf-diagram-row { display: flex; gap: 3mm; margin-bottom: 2.5mm; align-items: stretch; }
    .pdf-diagram-wrap { flex: 1; height: 84mm; border: 1px solid #ccc; overflow: hidden; }
    .pdf-side-col { width: 68mm; display: flex; flex-direction: column; gap: 2.5mm; }
    .pdf-side-table { width: 100%; border-collapse: collapse; font-size: 6.4pt; }
    .pdf-side-table th { background: #14202c; color: #fff; padding: 0.8mm 1.2mm; text-align: left; border: 1px solid #14202c; }
    .pdf-side-table td { border: 1px solid #d7dee4; padding: 0.7mm 1.2mm; }
    .pdf-side-table td.num { text-align: center; font-weight: 700; width: 8mm; }
    .pdf-side-table .empty { color: #999; text-align: center; }

    .pdf-notes-box { border: 1px solid #ccc; padding: 1.5mm 2.5mm; margin-bottom: 2.5mm; }
    .pdf-notes-title { font-size: 7.5pt; font-weight: 700; margin-bottom: 0.8mm; }
    .pdf-notes-list { margin: 0; padding-left: 5mm; font-size: 7pt; line-height: 1.35; }
    .pdf-diagram-svg { width: 100%; height: 100%; display: block; }

    .pdf-section-title { font-size: 10.5pt; font-weight: 700; color: #14202c; margin: 3mm 0 2mm; border-bottom: 1px solid #ccc; padding-bottom: 1mm; }
    .pdf-steps { margin: 0 0 4mm; padding-left: 5mm; font-size: 9pt; line-height: 1.5; }
    .pdf-steps li { margin-bottom: 1.5mm; }

    .pdf-table { width: 100%; border-collapse: collapse; font-size: 8pt; }
    .pdf-table.small { font-size: 7pt; }
    .pdf-table th { background: #14202c; color: #fff; text-align: left; padding: 1.4mm 2mm; }
    .pdf-table td { border: 1px solid #d7dee4; padding: 0.9mm 2mm; vertical-align: top; line-height: 1.25; }
    .pdf-table td.b { font-weight: 700; }
    .pdf-table .empty { color: #999; font-style: italic; }
    .pdf-table tr { page-break-inside: avoid; }

    .pdf-page-bottom { position: absolute; bottom: 3mm; left: 10mm; right: 10mm; }

    /* ---- Sag alt antet (Visio DCL sablonu yerlesimi) ---- */
    .pdf-antet { border-collapse: collapse; font-size: 6.8pt; margin-left: auto; width: 172mm; }
    .pdf-antet td { border: 1px solid #14202c; padding: 0.7mm 1.4mm; }
    .pdf-antet .logo-cell { width: 20mm; text-align: center; vertical-align: middle; padding: 1mm; }
    .pdf-antet .logo-cell img { width: 17mm; height: auto; display: block; margin: 0 auto; }
    .pdf-antet .logo-fallback { font-size: 11pt; font-weight: 800; letter-spacing: 1px; color: #14202c; }
    .pdf-antet .cat { width: 13mm; text-align: center; font-weight: 700; background: #eef1f4; vertical-align: middle; }
    .pdf-antet .role { width: 20mm; font-size: 6.4pt; color: #444; }
    .pdf-antet .name { width: 26mm; font-weight: 600; }
    .pdf-antet .val { font-size: 7pt; }
    .pdf-antet .val.wide { vertical-align: middle; }
    .pdf-antet .box { width: 18.6mm; text-align: center; vertical-align: middle; padding: 0.6mm 1mm; }
    .pdf-antet .box-lab { display: block; font-size: 5.7pt; color: #555; letter-spacing: 0.2px; }
    .pdf-antet .box-val { display: block; font-size: 7.4pt; font-weight: 700; color: #14202c; margin-top: 0.3mm; }

    /* diagram element colors (print-safe, mirrors screen editor) */
    .conn-box { fill: #fff; stroke: #000; stroke-width: 1.2; }
    .conn-title-bar { fill: #14202c; }
    .conn-title-text { fill: #fff; font-size: 11px; font-weight: 700; }
    .conn-sub-text { fill: #333; font-size: 9px; }
    .pin-dot { fill: #fff; stroke: #000; stroke-width: 1; }
    .pin-label { font-size: 9px; fill: #000; }
    .pin-signal { font-size: 8px; fill: #444; }
    .loose-shape { fill: #fff8ea; stroke: #000; stroke-width: 1.2; }
    .loose-text { font-size: 9px; fill: #000; }
    .wire-line { stroke: #000; stroke-width: 1.2; fill: none; }
    .wire-label-bg { fill: #fff; opacity: 0.92; }
    .wire-label { font-size: 9px; fill: #000; font-weight: 700; }
    .wire-dim-text { font-size: 8px; fill: #333; }
    .balloon-circle { fill: #fff; stroke: #b93a3a; stroke-width: 1.2; }
    .balloon-text { font-size: 9px; fill: #b93a3a; font-weight: 700; }
    .conn-boot-text { font-size: 8px; fill: #1e7a3a; }

    /* Wire Drawing sayfasi */
    .pdf-wiring-wrap { width: 100%; height: 118mm; border: 1px solid #ccc; margin-bottom: 2.5mm; overflow: hidden; }
    ${(typeof window !== 'undefined' && window.HWireDrawing) ? window.HWireDrawing.CSS : ''}

    /* Montaj cizimi sayfasi */
    .pdf-asm-row { display: flex; gap: 3mm; margin-bottom: 2.5mm; align-items: stretch; }
    .pdf-asm-wrap { flex: 1; height: 96mm; border: 1px solid #ccc; overflow: hidden; }
    .pdf-guide-wrap { border: 1px solid #ccc; padding: 1mm; }
    ${(typeof window !== 'undefined' && window.HAssembly) ? window.HAssembly.CSS : ''}
  `;

  function buildPdfHtml(state, svgEl) {
    const total = 6;
    const pages = [
      buildAssemblyPage(state, 1, total),
      buildPage1(state, svgEl, 2, total),
      buildWiringPage(state, 3, total),
      buildPage2(state, 4, total),
      buildPage3(state, 5, total),
      buildPage4(state, 6, total)
    ].join('\n');
    return `<!DOCTYPE html>
<html lang="tr"><head><meta charset="UTF-8" /><title>${esc(state.meta.projectName)}</title>
<style>${PRINT_CSS}</style></head>
<body>${pages}</body></html>`;
  }

  window.HPdf = { buildPdfHtml };
})();

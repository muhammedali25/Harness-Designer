/* Harness Designer - Wiring Diagram (elektriksel bağlantı şeması)
 *
 * Solda ana konektörün pin kolonu, ortada renk/AWG etiketli yatay hatlar,
 * sağda hedef konektör / terminal / nokta ve balon numaraları.
 * Hatlar gerçek kablo renginde çizilir; şeritli kablolar çift renkli gösterilir.
 */
(function () {
  const ROW_H = 26;
  const CELL_W = 32;
  const CELL_H = 18;
  const LEFT_X = 160;
  const RIGHT_X = 740;
  const TOP_Y = 74;
  const GROUP_GAP_ROWS = 0.5;

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function pickMain(state) {
    const counts = {};
    state.wires.forEach((w) => {
      [w.endA, w.endB].forEach((e) => {
        if (e && e.kind === 'connector') counts[e.refId] = (counts[e.refId] || 0) + 1;
      });
    });
    let bestId = null, best = -1;
    Object.keys(counts).forEach((id) => { if (counts[id] > best) { best = counts[id]; bestId = id; } });
    return bestId ? HSchema.findConnector(state, bestId) : null;
  }

  function isMainEnd(w, connId, which) {
    const e = w[which];
    return e && e.kind === 'connector' && e.refId === connId;
  }
  function mainEnd(w, connId) { return isMainEnd(w, connId, 'endA') ? w.endA : w.endB; }
  function otherEnd(w, connId) { return isMainEnd(w, connId, 'endA') ? w.endB : w.endA; }

  function targetTitle(state, end) {
    const e = HSchema.findEntity(state, end.kind, end.refId);
    return e ? e.refDes : '?';
  }

  function targetDescription(state, end) {
    const e = HSchema.findEntity(state, end.kind, end.refId);
    if (!e) return '';
    if (end.kind === 'connector') return 'To ' + (e.name || e.refDes);
    if (end.kind === 'terminal') return 'To ' + (e.signal || HSchema.labelOf(HSchema.TERMINAL_TYPES, e.type));
    if (end.kind === 'node') return 'To ' + HSchema.labelOf(HSchema.NODE_TYPES, e.type);
    if (end.kind === 'component') return 'To ' + (e.value || HSchema.labelOf(HSchema.COMPONENT_TYPES, e.type));
    return '';
  }

  function pinNumOf(state, end) {
    if (end.kind !== 'connector' && end.kind !== 'component') return '';
    const e = HSchema.findEntity(state, end.kind, end.refId);
    if (!e) return '';
    const p = (e.pins || []).find((x) => x.id === end.pinId);
    return p ? p.num : '';
  }

  /* Sağ uçtaki serbest terminal / nokta sembolü */
  function endSymbol(state, end, x, y) {
    if (end.kind === 'terminal') {
      const t = HSchema.findTerminal(state, end.refId);
      const type = t ? t.type : 'loose';
      if (type === 'ring') {
        return '<circle cx="' + (x + 10) + '" cy="' + y + '" r="7" class="wd-term" />' +
          '<circle cx="' + (x + 10) + '" cy="' + y + '" r="3" class="wd-term-hole" />';
      }
      if (type === 'banana') return '<rect x="' + x + '" y="' + (y - 4) + '" width="20" height="8" rx="4" class="wd-term" />';
      if (type === 'spade') {
        return '<path d="M ' + x + ' ' + (y - 5) + ' L ' + (x + 16) + ' ' + (y - 5) +
          ' L ' + (x + 16) + ' ' + (y + 5) + ' L ' + x + ' ' + (y + 5) + ' Z" class="wd-term" />';
      }
      if (type === 'ferrule') return '<rect x="' + x + '" y="' + (y - 4) + '" width="18" height="8" class="wd-term" />';
      if (type === 'faston-m' || type === 'blade') {
        return '<rect x="' + x + '" y="' + (y - 5) + '" width="17" height="10" class="wd-term" />' +
          '<circle cx="' + (x + 8) + '" cy="' + y + '" r="2" class="wd-term-hole" />';
      }
      if (type === 'faston-f') {
        return '<rect x="' + x + '" y="' + (y - 6) + '" width="18" height="12" class="wd-term" />' +
          '<rect x="' + (x + 2) + '" y="' + (y - 3.4) + '" width="14" height="6.8" class="wd-term-hole" />';
      }
      return '<path d="M ' + x + ' ' + (y - 5) + ' L ' + (x + 14) + ' ' + y + ' L ' + x + ' ' + (y + 5) + ' Z" class="wd-term" />';
    }
    if (end.kind === 'node') {
      const n = HSchema.findNode(state, end.refId);
      if (n && n.type === 'ground') {
        return '<line x1="' + (x + 8) + '" y1="' + (y - 7) + '" x2="' + (x + 8) + '" y2="' + y + '" class="wd-line" />' +
          '<line x1="' + (x + 1) + '" y1="' + y + '" x2="' + (x + 15) + '" y2="' + y + '" class="wd-line" />' +
          '<line x1="' + (x + 4) + '" y1="' + (y + 3.5) + '" x2="' + (x + 12) + '" y2="' + (y + 3.5) + '" class="wd-line" />' +
          '<line x1="' + (x + 6.5) + '" y1="' + (y + 7) + '" x2="' + (x + 9.5) + '" y2="' + (y + 7) + '" class="wd-line" />';
      }
      if (n && n.type === 'splice') {
        return '<rect x="' + x + '" y="' + (y - 4) + '" width="18" height="8" class="wd-term" />' +
          '<line x1="' + (x + 9) + '" y1="' + (y - 4) + '" x2="' + (x + 9) + '" y2="' + (y + 4) + '" class="wd-line" />';
      }
      return '<circle cx="' + (x + 8) + '" cy="' + y + '" r="4.5" class="wd-node-dot" />';
    }
    return '<path d="M ' + x + ' ' + (y - 5) + ' L ' + (x + 14) + ' ' + y + ' L ' + x + ' ' + (y + 5) + ' Z" class="wd-term" />';
  }

  function buildSvg(state) {
    const main = pickMain(state);
    if (!main || !state.wires.length) {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 200" class="wd-svg">' +
        '<text x="450" y="100" text-anchor="middle" class="wd-empty">' +
        'Bağlantı tanımlanmadı — önce Blok Şema sayfasında kablo çizin.</text></svg>';
    }

    const wires = state.wires.filter((w) => isMainEnd(w, main.id, 'endA') || isMainEnd(w, main.id, 'endB'));
    const others = state.wires.filter((w) => wires.indexOf(w) < 0);

    const groups = [];
    const byKey = {};
    wires.forEach((w) => {
      const oe = otherEnd(w, main.id);
      const k = oe.kind + ':' + oe.refId;
      if (!byKey[k]) { byKey[k] = { key: k, end: oe, items: [] }; groups.push(byKey[k]); }
      byKey[k].items.push(w);
    });

    let row = 0;
    const rows = [];
    groups.forEach((gr, gi) => {
      gr.startRow = row;
      gr.items.forEach((w) => { rows.push({ wire: w, row, group: gr }); row++; });
      gr.endRow = row - 1;
      if (gi < groups.length - 1) row += GROUP_GAP_ROWS;
    });

    const rowY = (rw) => TOP_Y + rw * ROW_H;
    let bottom = rowY(row) + 40;
    const totalW = 1120;

    let out = '';
    let defs = '';

    out += '<text x="' + ((LEFT_X + RIGHT_X) / 2) + '" y="34" text-anchor="middle" class="wd-title">' +
      'WIRING DIAGRAM / ELEKTRİKSEL BAĞLANTI ŞEMASI</text>';

    /* --- Sol: ana konektör --- */
    out += '<text x="' + LEFT_X + '" y="' + (TOP_Y - 20) + '" class="wd-conn-label">' + esc(main.refDes) + '</text>';
    if (main.name) {
      out += '<text x="' + (LEFT_X + 46) + '" y="' + (TOP_Y - 20) + '" class="wd-note">' + esc(main.name) + '</text>';
    }

    const firstY = rowY(0) - CELL_H / 2;
    const lastY = rowY(rows[rows.length - 1].row) + CELL_H / 2;
    out += '<rect x="' + LEFT_X + '" y="' + firstY + '" width="' + CELL_W + '" height="' + (lastY - firstY) + '" class="wd-col-frame" />';

    /* --- Satırlar --- */
    rows.forEach((r, idx) => {
      const y = rowY(r.row);
      const w = r.wire;
      const me = mainEnd(w, main.id);
      const oe = otherEnd(w, main.id);
      const color = HSchema.wireColor(state, w);
      const hex = color.base ? HColors.hexOf(color.base) : '#14202c';
      const stripe = HColors.stripeHexOf(color);

      /* sol pin hücresi */
      const mePin = pinNumOf(state, me);
      const isShellRow = (() => {
        const p = (main.pins || []).find((x) => x.id === me.pinId);
        return p && p.isShell;
      })();
      out += '<rect x="' + LEFT_X + '" y="' + (y - CELL_H / 2) + '" width="' + CELL_W + '" height="' + CELL_H +
        '" class="wd-cell' + (isShellRow ? ' wd-cell-shell' : '') + '" />';
      out += '<text x="' + (LEFT_X + CELL_W / 2) + '" y="' + (y + 4) + '" text-anchor="middle" class="wd-pin">' + esc(mePin) + '</text>';

      /* yatay hat: gerçek renkte */
      const x1 = LEFT_X + CELL_W;
      const x2 = RIGHT_X;
      out += '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" class="wd-line-color" stroke="' + hex + '" />';
      if (stripe) {
        out += '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y +
          '" class="wd-line-stripe" stroke="' + stripe + '" />';
      }
      if (w.shielded) {
        out += '<line x1="' + x1 + '" y1="' + (y - 3.2) + '" x2="' + x2 + '" y2="' + (y - 3.2) + '" class="wd-shield" />';
        out += '<line x1="' + x1 + '" y1="' + (y + 3.2) + '" x2="' + x2 + '" y2="' + (y + 3.2) + '" class="wd-shield" />';
      }
      if (w.twisted) {
        let d = '';
        for (let x = x1 + 6; x < x2 - 10; x += 14) {
          d += 'M ' + x + ' ' + (y + 3.4) + ' Q ' + (x + 3.5) + ' ' + (y - 4.6) + ' ' + (x + 7) + ' ' + (y + 3.4) + ' ';
        }
        out += '<path d="' + d + '" class="wd-twist" />';
      }

      /* kablo spesifikasyonu */
      const awg = HSchema.wireAwg(state, w);
      const spec = (awg ? awg + '# ' : '') + (HColors.codeLabel(color) || '');
      const mx = (x1 + x2) / 2;
      const sw = spec.length * 6.8 + 10;
      out += '<rect x="' + (mx - sw / 2) + '" y="' + (y - 9.5) + '" width="' + sw + '" height="12" class="wd-spec-bg" />';
      out += '<text x="' + mx + '" y="' + (y - 1) + '" text-anchor="middle" class="wd-spec">' + esc(spec) + '</text>';

      /* net adı + uzunluk */
      const net = HSchema.computeWireLabel(state, w);
      out += '<text x="' + mx + '" y="' + (y + 11) + '" text-anchor="middle" class="wd-net">' +
        esc(net + (w.lengthMm ? '  ·  ' + w.lengthMm + ' mm' : '')) + '</text>';

      /* sağ uç */
      if (oe.kind === 'connector' || oe.kind === 'component') {
        out += '<rect x="' + x2 + '" y="' + (y - CELL_H / 2) + '" width="' + CELL_W + '" height="' + CELL_H + '" class="wd-cell" />';
        out += '<text x="' + (x2 + CELL_W / 2) + '" y="' + (y + 4) + '" text-anchor="middle" class="wd-pin">' + esc(pinNumOf(state, oe)) + '</text>';
      } else {
        out += endSymbol(state, oe, x2, y);
      }

      /* balon */
      const wireIndex = state.wires.indexOf(w) + 1;
      const bx = x2 + 160;
      out += '<line x1="' + (x2 + ((oe.kind === 'connector' || oe.kind === 'component') ? CELL_W : 20)) + '" y1="' + y +
        '" x2="' + (bx - 9) + '" y2="' + y + '" class="wd-leader" />';
      out += '<circle cx="' + bx + '" cy="' + y + '" r="9" class="wd-balloon" />';
      out += '<text x="' + bx + '" y="' + (y + 3.5) + '" text-anchor="middle" class="wd-balloon-text">' + wireIndex + '</text>';
    });

    /* --- Sağ: hedef etiketleri --- */
    groups.forEach((gr) => {
      const yTop = rowY(gr.startRow) - CELL_H / 2;
      const yBot = rowY(gr.endRow) + CELL_H / 2;
      const yMid = (yTop + yBot) / 2;
      if (gr.end.kind === 'connector' || gr.end.kind === 'component') {
        out += '<rect x="' + RIGHT_X + '" y="' + yTop + '" width="' + CELL_W + '" height="' + (yBot - yTop) + '" class="wd-col-frame" />';
      }
      out += '<text x="' + (RIGHT_X + CELL_W + 10) + '" y="' + (yMid + 2) + '" class="wd-conn-label-sm">' + esc(targetTitle(state, gr.end)) + '</text>';
      out += '<text x="' + (RIGHT_X + CELL_W + 10) + '" y="' + (yMid + 14) + '" class="wd-note">' + esc(targetDescription(state, gr.end)) + '</text>';
    });

    /* --- Diğer bağlantılar (ana konektöre değmeyenler) --- */
    if (others.length) {
      bottom += 10;
      out += '<text x="' + LEFT_X + '" y="' + bottom + '" class="wd-section">DİĞER BAĞLANTILAR</text>';
      bottom += 8;
      others.forEach((w) => {
        bottom += 15;
        const a = HSchema.endpointInfo(state, w.endA);
        const b = HSchema.endpointInfo(state, w.endB);
        const color = HSchema.wireColor(state, w);
        const hex = color.base ? HColors.hexOf(color.base) : '#14202c';
        out += '<line x1="' + LEFT_X + '" y1="' + (bottom - 3.5) + '" x2="' + (LEFT_X + 26) + '" y2="' + (bottom - 3.5) +
          '" class="wd-line-color" stroke="' + hex + '" />';
        out += '<text x="' + (LEFT_X + 34) + '" y="' + bottom + '" class="wd-note">' +
          esc(a.label + '  →  ' + b.label + '   ·   AWG' + HSchema.wireAwg(state, w) +
            '   ·   ' + (HColors.codeLabel(color) || '—') + '   ·   ' + (w.lengthMm || 0) + ' mm') + '</text>';
      });
      bottom += 10;
    }

    /* --- Ekran notu --- */
    if (state.wires.some((w) => w.shielded)) {
      bottom += 22;
      out += '<path d="M ' + LEFT_X + ' ' + (bottom - 9) + ' L ' + (LEFT_X + 11) + ' ' + (bottom + 3) +
        ' L ' + (LEFT_X - 11) + ' ' + (bottom + 3) + ' Z" class="wd-warn" />';
      out += '<text x="' + LEFT_X + '" y="' + (bottom + 1) + '" text-anchor="middle" class="wd-warn-text">!</text>';
      out += '<text x="' + (LEFT_X + 20) + '" y="' + (bottom + 2) + '" class="wd-note">' +
        'Kesikli çift çizgi ekranlı kabloyu, dalgalı çizgi bükümlü çifti gösterir. Ekran, belirtilen topraklama noktasına sonlandırılacaktır.</text>';
      bottom += 16;
    }

    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + totalW + ' ' + (bottom + 24) +
      '" class="wd-svg" preserveAspectRatio="xMidYMid meet"><defs>' + defs + '</defs>' + out + '</svg>';
  }

  const CSS = [
    '.wd-svg { width: 100%; height: 100%; display: block; }',
    '.wd-title { font-size: 13px; font-weight: 700; fill: #14202c; text-decoration: underline; }',
    '.wd-section { font-size: 11px; font-weight: 700; fill: #14202c; letter-spacing: 0.4px; }',
    '.wd-conn-label { font-size: 13px; font-weight: 700; fill: #14202c; }',
    '.wd-conn-label-sm { font-size: 11px; font-weight: 700; fill: #14202c; }',
    '.wd-col-frame { fill: none; stroke: #14202c; stroke-width: 1.4; }',
    '.wd-cell { fill: #fff; stroke: #14202c; stroke-width: 1; }',
    '.wd-cell-shell { fill: #e8f2e9; }',
    '.wd-pin { font-size: 10px; fill: #14202c; font-weight: 600; }',
    '.wd-line { stroke: #14202c; stroke-width: 1.1; fill: none; }',
    '.wd-line-color { stroke-width: 2.2; fill: none; }',
    '.wd-line-stripe { stroke-width: 2.2; fill: none; stroke-dasharray: 4 7; }',
    '.wd-shield { stroke: #6a7480; stroke-width: 0.7; stroke-dasharray: 5 3; }',
    '.wd-twist { stroke: #14202c; stroke-width: 0.8; fill: none; opacity: 0.55; }',
    '.wd-spec-bg { fill: #fff; }',
    '.wd-spec { font-size: 9px; fill: #14202c; font-weight: 700; }',
    '.wd-net { font-size: 7.5px; fill: #6a7480; }',
    '.wd-term { fill: #fff; stroke: #14202c; stroke-width: 1.2; }',
    '.wd-term-hole { fill: #fff; stroke: #14202c; stroke-width: 1; }',
    '.wd-node-dot { fill: #14202c; stroke: none; }',
    '.wd-leader { stroke: #b93a3a; stroke-width: 0.8; }',
    '.wd-balloon { fill: #fff; stroke: #b93a3a; stroke-width: 1.2; }',
    '.wd-balloon-text { font-size: 9.5px; fill: #b93a3a; font-weight: 700; }',
    '.wd-note { font-size: 8.5px; fill: #46566a; }',
    '.wd-warn { fill: #fff; stroke: #14202c; stroke-width: 1.2; }',
    '.wd-warn-text { font-size: 9px; fill: #14202c; font-weight: 700; }',
    '.wd-empty { font-size: 13px; fill: #8a97a3; }'
  ].join('\n');

  window.HWireDrawing = { buildSvg, CSS };
})();

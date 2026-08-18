/* Harness Designer - "Wire Drawing" (elektriksel baglanti semasi) uretici.
 * Solda ana konektorun pin kolonu, ortada AWG/renk etiketli yatay hatlar,
 * sagda hedef konektorler + balon numaralari. Standart harness cizim duzeni.
 */
(function () {
  const ROW_H = 24;
  const CELL_W = 30;
  const CELL_H = 17;
  const LEFT_X = 150;
  const RIGHT_X = 720;
  const TOP_Y = 70;
  const GROUP_GAP = 12;

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* Kablo uzerindeki etiket: "22# BLK" formati */
  function wireSpecLabel(w) {
    const parts = [];
    if (w.awg) parts.push(w.awg + '#');
    if (w.color) parts.push(w.color);
    return parts.join(' ') || '-';
  }

  /* En cok baglantiya sahip konektor = semanin solundaki ana konektor */
  function pickMainConnector(state) {
    const counts = {};
    state.wires.forEach((w) => {
      [w.endA, w.endB].forEach((e) => {
        if (e && e.kind === 'connector') counts[e.refId] = (counts[e.refId] || 0) + 1;
      });
    });
    let bestId = null, best = -1;
    Object.keys(counts).forEach((id) => { if (counts[id] > best) { best = counts[id]; bestId = id; } });
    return bestId ? HState.findConnector(state, bestId) : null;
  }

  function otherEnd(wire, connId) {
    const aIsMain = wire.endA.kind === 'connector' && wire.endA.refId === connId;
    return aIsMain ? wire.endB : wire.endA;
  }
  function mainEnd(wire, connId) {
    const aIsMain = wire.endA.kind === 'connector' && wire.endA.refId === connId;
    return aIsMain ? wire.endA : wire.endB;
  }

  function targetKey(end) {
    return end.kind + ':' + end.refId;
  }

  function targetTitle(state, end) {
    if (end.kind === 'connector') {
      const c = HState.findConnector(state, end.refId);
      return c ? c.refDes : '?';
    }
    const le = HState.findLooseEnd(state, end.refId);
    return le ? le.refDes : '?';
  }

  function targetDescription(state, end) {
    if (end.kind === 'connector') {
      const c = HState.findConnector(state, end.refId);
      if (!c) return '';
      return c.name ? 'To ' + c.name : 'To ' + c.refDes;
    }
    const le = HState.findLooseEnd(state, end.refId);
    if (!le) return '';
    return 'To ' + (le.signal || le.terminationType);
  }

  function pinNumOf(state, end) {
    if (end.kind !== 'connector') return '';
    const c = HState.findConnector(state, end.refId);
    if (!c) return '';
    const p = c.pins.find((x) => x.id === end.pinId);
    return p ? p.num : '';
  }

  /* Acik uc sembolu: ring terminal / banana vb. */
  function looseSymbol(state, end, x, y) {
    const le = HState.findLooseEnd(state, end.refId);
    const t = (le && le.terminationType) || '';
    if (/Ring/i.test(t)) {
      return `<circle cx="${x + 10}" cy="${y}" r="7" class="wd-term" />
              <circle cx="${x + 10}" cy="${y}" r="3" class="wd-term-hole" />`;
    }
    if (/Banana/i.test(t)) {
      return `<rect x="${x}" y="${y - 4}" width="20" height="8" rx="4" class="wd-term" />`;
    }
    if (/Spade/i.test(t)) {
      return `<path d="M ${x} ${y - 5} L ${x + 16} ${y - 5} L ${x + 16} ${y + 5} L ${x} ${y + 5} Z" class="wd-term" />`;
    }
    /* acik uc / diger */
    return `<path d="M ${x} ${y - 5} L ${x + 14} ${y} L ${x} ${y + 5} Z" class="wd-term" />`;
  }

  function buildSvg(state) {
    const main = pickMainConnector(state);
    if (!main || !state.wires.length) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 200" class="wd-svg">
        <text x="450" y="100" text-anchor="middle" class="wd-empty">Baglanti tanimlanmadi - once Diyagram sayfasinda kablo cizin.</text>
      </svg>`;
    }

    /* Ana konektore bagli kablolari hedefe gore grupla */
    const wires = state.wires.filter((w) =>
      (w.endA.kind === 'connector' && w.endA.refId === main.id) ||
      (w.endB.kind === 'connector' && w.endB.refId === main.id));

    const groups = [];
    const byKey = {};
    wires.forEach((w) => {
      const oe = otherEnd(w, main.id);
      const k = targetKey(oe);
      if (!byKey[k]) { byKey[k] = { key: k, end: oe, items: [] }; groups.push(byKey[k]); }
      byKey[k].items.push(w);
    });

    /* Satir atamalari */
    let row = 0;
    const rows = [];
    groups.forEach((gr, gi) => {
      gr.startRow = row;
      gr.items.forEach((w) => {
        rows.push({ wire: w, row, group: gr });
        row++;
      });
      gr.endRow = row - 1;
      if (gi < groups.length - 1) row += GROUP_GAP / ROW_H;
    });

    const rowY = (r) => TOP_Y + r * ROW_H;
    const totalH = rowY(row) + 90;
    const totalW = 1060;

    let out = '';

    /* --- Baslik --- */
    out += `<text x="${(LEFT_X + RIGHT_X) / 2}" y="34" text-anchor="middle" class="wd-title">WIRE DRAWING / ELEKTRIKSEL BAGLANTI SEMASI</text>`;

    /* --- Sol: ana konektor --- */
    out += `<text x="${LEFT_X}" y="${TOP_Y - 16}" class="wd-conn-label">${esc(main.refDes)}</text>`;
    if (main.name) {
      out += `<text x="${LEFT_X - 12}" y="${rowY(row - 1) + 34}" text-anchor="end" class="wd-note">${esc(main.name)}</text>`;
    }

    /* Sol kolon cercevesi */
    const firstY = rowY(0) - CELL_H / 2;
    const lastY = rowY(rows[rows.length - 1].row) + CELL_H / 2;
    out += `<rect x="${LEFT_X}" y="${firstY}" width="${CELL_W}" height="${lastY - firstY}" class="wd-col-frame" />`;

    /* --- Satirlar --- */
    rows.forEach((r, idx) => {
      const y = rowY(r.row);
      const w = r.wire;
      const me = mainEnd(w, main.id);
      const oe = otherEnd(w, main.id);

      /* sol pin hucresi */
      out += `<rect x="${LEFT_X}" y="${y - CELL_H / 2}" width="${CELL_W}" height="${CELL_H}" class="wd-cell" />`;
      out += `<text x="${LEFT_X + CELL_W / 2}" y="${y + 4}" text-anchor="middle" class="wd-pin">${esc(pinNumOf(state, me))}</text>`;

      /* yatay hat */
      const x1 = LEFT_X + CELL_W;
      const x2 = RIGHT_X;
      const cls = w.shielded ? 'wd-line wd-shielded' : 'wd-line';
      out += `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" class="${cls}" />`;

      /* kablo spesifikasyonu (22# BLK) */
      const mx = (x1 + x2) / 2;
      const spec = wireSpecLabel(w);
      out += `<rect x="${mx - spec.length * 3.4 - 4}" y="${y - 8}" width="${spec.length * 6.8 + 8}" height="11" class="wd-spec-bg" />`;
      out += `<text x="${mx}" y="${y - 0.5}" text-anchor="middle" class="wd-spec">${esc(spec)}</text>`;

      /* net adi (kucuk, hattin altinda) */
      const net = HState.computeWireLabel(state, w);
      out += `<text x="${mx}" y="${y + 9}" text-anchor="middle" class="wd-net">${esc(net)}</text>`;

      /* sag uc */
      if (oe.kind === 'connector') {
        out += `<rect x="${x2}" y="${y - CELL_H / 2}" width="${CELL_W}" height="${CELL_H}" class="wd-cell" />`;
        out += `<text x="${x2 + CELL_W / 2}" y="${y + 4}" text-anchor="middle" class="wd-pin">${esc(pinNumOf(state, oe))}</text>`;
      } else {
        out += looseSymbol(state, oe, x2, y);
      }

      /* balon numarasi (kablo sira no) */
      const wireIndex = state.wires.indexOf(w) + 1;
      const bx = x2 + 150;
      out += `<circle cx="${bx}" cy="${y}" r="9" class="wd-balloon" />`;
      out += `<text x="${bx}" y="${y + 3.5}" text-anchor="middle" class="wd-balloon-text">${wireIndex}</text>`;
      out += `<line x1="${x2 + (oe.kind === 'connector' ? CELL_W : 20)}" y1="${y}" x2="${bx - 9}" y2="${y}" class="wd-leader" />`;
    });

    /* --- Sag: hedef konektor etiketleri ve cerceveleri --- */
    groups.forEach((gr) => {
      const yTop = rowY(gr.startRow) - CELL_H / 2;
      const yBot = rowY(gr.endRow) + CELL_H / 2;
      const yMid = (yTop + yBot) / 2;

      if (gr.end.kind === 'connector') {
        out += `<rect x="${RIGHT_X}" y="${yTop}" width="${CELL_W}" height="${yBot - yTop}" class="wd-col-frame" />`;
      }
      out += `<text x="${RIGHT_X + CELL_W + 8}" y="${yMid + 4}" class="wd-conn-label-sm">${esc(targetTitle(state, gr.end))}</text>`;
      out += `<text x="${RIGHT_X + CELL_W + 8}" y="${yMid + 16}" class="wd-note">${esc(targetDescription(state, gr.end))}</text>`;
    });

    /* --- Ekran (shield) uyarisi --- */
    const shielded = rows.filter((r) => r.wire.shielded);
    if (shielded.length) {
      const ny = rowY(row) + 34;
      out += `<path d="M ${LEFT_X} ${ny - 9} L ${LEFT_X + 11} ${ny + 3} L ${LEFT_X - 11} ${ny + 3} Z" class="wd-warn" />`;
      out += `<text x="${LEFT_X}" y="${ny + 1}" text-anchor="middle" class="wd-warn-text">!</text>`;
      out += `<text x="${LEFT_X + 20}" y="${ny + 2}" class="wd-note">Ekranli kablolarda ekran, belirtilen topraklama noktasina lehimlenecektir.</text>`;
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" class="wd-svg" preserveAspectRatio="xMidYMid meet">${out}</svg>`;
  }

  const CSS = `
    .wd-svg { width: 100%; height: 100%; display: block; }
    .wd-title { font-size: 13px; font-weight: 700; fill: #14202c; text-decoration: underline; }
    .wd-conn-label { font-size: 13px; font-weight: 700; fill: #14202c; }
    .wd-conn-label-sm { font-size: 11px; font-weight: 700; fill: #14202c; }
    .wd-col-frame { fill: none; stroke: #14202c; stroke-width: 1.4; }
    .wd-cell { fill: #fff; stroke: #14202c; stroke-width: 1; }
    .wd-pin { font-size: 10px; fill: #14202c; font-weight: 600; }
    .wd-line { stroke: #14202c; stroke-width: 1.1; fill: none; }
    .wd-shielded { stroke-dasharray: 6 3; }
    .wd-spec-bg { fill: #fff; }
    .wd-spec { font-size: 9px; fill: #14202c; font-weight: 700; }
    .wd-net { font-size: 7.5px; fill: #6a7480; }
    .wd-term { fill: #fff; stroke: #14202c; stroke-width: 1.2; }
    .wd-term-hole { fill: #fff; stroke: #14202c; stroke-width: 1; }
    .wd-leader { stroke: #b93a3a; stroke-width: 0.8; }
    .wd-balloon { fill: #fff; stroke: #b93a3a; stroke-width: 1.2; }
    .wd-balloon-text { font-size: 9.5px; fill: #b93a3a; font-weight: 700; }
    .wd-note { font-size: 8.5px; fill: #46566a; }
    .wd-warn { fill: #fff; stroke: #14202c; stroke-width: 1.2; }
    .wd-warn-text { font-size: 9px; fill: #14202c; font-weight: 700; }
    .wd-empty { font-size: 13px; fill: #8a97a3; }
  `;

  window.HWireDrawing = { buildSvg, CSS };
})();

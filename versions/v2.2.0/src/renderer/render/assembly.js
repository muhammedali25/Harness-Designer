/* Harness Designer - Harness Montaj (Assembly) Teknik Çizimi
 *
 * Blok şemadaki bağlantılardan standart harness imalat çizimini üretir:
 * ana demet + dallar, konektör sembolleri, buşon / backshell, kaplama desenleri,
 * ölçü çizgileri, balon numaraları ve etiket listesi.
 *
 * Not: Ana demete bağlanmayan bağlantılar sessizce atılmaz; çizimin altında
 * "Ek Bağlantılar" listesinde ve uyarı olarak raporlanır.
 */
(function () {
  const VB_W = 1120;
  const TRUNK_Y = 250;
  const MAIN_EXIT = 155;
  const TRUNK_END = 860;
  const BRANCH_RUN = 180;
  const LANE_1 = 130;
  const LANE_STEP = 104;

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------------- Kaplama desenleri ---------------- */

  function coverSingle(x1, x2, y) {
    return '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" class="as-wire" />';
  }

  function coverHeatShrink(x1, x2, y) {
    const h = 5;
    let s = '<path d="M ' + x1 + ' ' + y + ' L ' + (x1 + 6) + ' ' + (y - h) + ' L ' + (x2 - 6) + ' ' + (y - h) +
      ' L ' + x2 + ' ' + y + ' L ' + (x2 - 6) + ' ' + (y + h) + ' L ' + (x1 + 6) + ' ' + (y + h) + ' Z" class="as-cover-fill" />';
    s += '<line x1="' + (x1 + 6) + '" y1="' + (y - h) + '" x2="' + (x2 - 6) + '" y2="' + (y - h) + '" class="as-cover-line" />';
    s += '<line x1="' + (x1 + 6) + '" y1="' + (y + h) + '" x2="' + (x2 - 6) + '" y2="' + (y + h) + '" class="as-cover-line" />';
    s += '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" class="as-wire-hidden" />';
    return s;
  }

  function coverConvoluted(x1, x2, y) {
    const h = 7;
    let s = '<rect x="' + x1 + '" y="' + (y - h) + '" width="' + (x2 - x1) + '" height="' + (h * 2) + '" class="as-cover-fill" />';
    for (let x = x1 + 3; x < x2 - 1; x += 5) {
      s += '<line x1="' + x + '" y1="' + (y - h) + '" x2="' + x + '" y2="' + (y + h) + '" class="as-cover-rib" />';
    }
    s += '<line x1="' + x1 + '" y1="' + (y - h) + '" x2="' + x2 + '" y2="' + (y - h) + '" class="as-cover-line" />';
    s += '<line x1="' + x1 + '" y1="' + (y + h) + '" x2="' + x2 + '" y2="' + (y + h) + '" class="as-cover-line" />';
    return s;
  }

  function coverBraiding(x1, x2, y) {
    const h = 7.5, step = 9;
    let s = '<rect x="' + x1 + '" y="' + (y - h) + '" width="' + (x2 - x1) + '" height="' + (h * 2) + '" class="as-cover-fill" />';
    for (let x = x1; x < x2; x += step) {
      const xe = Math.min(x + step, x2);
      s += '<line x1="' + x + '" y1="' + (y - h) + '" x2="' + xe + '" y2="' + (y + h) + '" class="as-cover-braid" />';
      s += '<line x1="' + x + '" y1="' + (y + h) + '" x2="' + xe + '" y2="' + (y - h) + '" class="as-cover-braid" />';
    }
    s += '<line x1="' + x1 + '" y1="' + (y - h) + '" x2="' + x2 + '" y2="' + (y - h) + '" class="as-cover-line" />';
    s += '<line x1="' + x1 + '" y1="' + (y + h) + '" x2="' + x2 + '" y2="' + (y + h) + '" class="as-cover-line" />';
    return s;
  }

  function coverEmiBraid(x1, x2, y) {
    let s = coverBraiding(x1, x2, y);
    s += '<line x1="' + x1 + '" y1="' + (y - 10) + '" x2="' + x2 + '" y2="' + (y - 10) + '" class="as-emi-line" />';
    return s;
  }

  function coverSpiral(x1, x2, y) {
    const h = 7;
    let s = '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" class="as-wire" />';
    for (let x = x1; x < x2 - 4; x += 8) {
      s += '<path d="M ' + x + ' ' + (y + h) + ' Q ' + (x + 4) + ' ' + (y - h - 3) + ' ' + (x + 8) + ' ' + (y + h) + '" class="as-cover-braid" />';
    }
    return s;
  }

  function coverTape(x1, x2, y) {
    const h = 6.5;
    let s = '<rect x="' + x1 + '" y="' + (y - h) + '" width="' + (x2 - x1) + '" height="' + (h * 2) + '" class="as-cover-fill" />';
    for (let x = x1; x < x2; x += 11) {
      s += '<line x1="' + x + '" y1="' + (y + h) + '" x2="' + Math.min(x + 7, x2) + '" y2="' + (y - h) + '" class="as-cover-rib" />';
    }
    s += '<rect x="' + x1 + '" y="' + (y - h) + '" width="' + (x2 - x1) + '" height="' + (h * 2) + '" class="as-cover-frame" />';
    return s;
  }

  const COVERS = {
    'none': coverSingle,
    'braid': coverBraiding,
    'heatshrink': coverHeatShrink,
    'spiral': coverSpiral,
    'convoluted': coverConvoluted,
    'tape': coverTape,
    'emi-braid': coverEmiBraid
  };

  function drawCover(type, x1, x2, y) {
    return (COVERS[type] || coverSingle)(x1, x2, y);
  }

  /* ---------------- Ölçü çizgisi ---------------- */

  function arrowHead(x, y, dir) {
    const d = dir > 0 ? 1 : -1;
    return '<path d="M ' + x + ' ' + y + ' L ' + (x - d * 7) + ' ' + (y - 2.6) + ' L ' + (x - d * 7) + ' ' + (y + 2.6) + ' Z" class="as-dim-arrow" />';
  }

  function dimLine(x1, x2, y, text, fromY1, fromY2) {
    let s = '';
    if (fromY1 != null) s += '<line x1="' + x1 + '" y1="' + fromY1 + '" x2="' + x1 + '" y2="' + (y + 7) + '" class="as-ext" />';
    if (fromY2 != null) s += '<line x1="' + x2 + '" y1="' + fromY2 + '" x2="' + x2 + '" y2="' + (y + 7) + '" class="as-ext" />';
    s += '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" class="as-dim" />';
    s += arrowHead(x1, y, -1) + arrowHead(x2, y, 1);
    const mid = (x1 + x2) / 2;
    const w = String(text).length * 6.8 + 10;
    s += '<rect x="' + (mid - w / 2) + '" y="' + (y - 12) + '" width="' + w + '" height="14" class="as-dim-bg" />';
    s += '<text x="' + mid + '" y="' + (y - 1.5) + '" text-anchor="middle" class="as-dim-text">' + esc(text) + '</text>';
    return s;
  }

  function balloon(x, y, n, leaderTo) {
    let s = '';
    if (leaderTo) s += '<line x1="' + x + '" y1="' + y + '" x2="' + leaderTo.x + '" y2="' + leaderTo.y + '" class="as-leader" />';
    s += '<circle cx="' + x + '" cy="' + y + '" r="14" class="as-balloon" />';
    s += '<text x="' + x + '" y="' + (y + 5) + '" text-anchor="middle" class="as-balloon-text">' + n + '</text>';
    return s;
  }

  function labelBox(x, y, text) {
    const lines = String(text).split('\n');
    const w = Math.max.apply(null, lines.map((l) => l.length)) * 6.3 + 14;
    const h = lines.length * 14 + 8;
    let s = '<rect x="' + (x - w / 2) + '" y="' + (y - h / 2) + '" width="' + w + '" height="' + h + '" class="as-label-box" />';
    lines.forEach((l, i) => {
      s += '<text x="' + x + '" y="' + (y - h / 2 + 15 + i * 14) + '" text-anchor="middle" class="as-label-text">' + esc(l) + '</text>';
    });
    return { svg: s, w, h };
  }

  /* ---------------- Veri hazırlama ---------------- */

  function pickMain(state) {
    const counts = {};
    state.wires.forEach((w) => {
      [w.endA, w.endB].forEach((e) => {
        if (e && e.kind === 'connector') counts[e.refId] = (counts[e.refId] || 0) + 1;
      });
    });
    let bestId = null, best = -1;
    Object.keys(counts).forEach((id) => { if (counts[id] > best) { best = counts[id]; bestId = id; } });
    return bestId ? HSchema.findConnector(state, bestId) : (state.connectors[0] || null);
  }

  function endInfo(state, end) {
    const e = HSchema.findEntity(state, end.kind, end.refId);
    if (!e) return null;
    if (end.kind === 'connector') {
      return {
        kind: 'connector', obj: e, refDes: e.refDes,
        symbol: e.symbol || 'circular-plug',
        boot: e.accessories.boot.type,
        backshell: e.accessories.backshell.type,
        bootMm: e.breakoutMm || 0,
        desc: e.name || e.partNumber || e.refDes
      };
    }
    if (end.kind === 'terminal') {
      return {
        kind: 'terminal', obj: e, refDes: e.refDes,
        symbol: HSymbols.symbolForTerminal(e.type),
        boot: 'none', backshell: 'none', bootMm: 0,
        desc: e.signal || HSchema.labelOf(HSchema.TERMINAL_TYPES, e.type)
      };
    }
    if (end.kind === 'node') {
      return {
        kind: 'node', obj: e, refDes: e.refDes, nodeType: e.type,
        symbol: null, boot: 'none', backshell: 'none', bootMm: 0,
        desc: HSchema.labelOf(HSchema.NODE_TYPES, e.type)
      };
    }
    if (end.kind === 'component') {
      return {
        kind: 'component', obj: e, refDes: e.refDes, compType: e.type,
        symbol: null, boot: 'none', backshell: 'none', bootMm: 0,
        desc: e.value || HSchema.labelOf(HSchema.COMPONENT_TYPES, e.type)
      };
    }
    return null;
  }

  function buildGroups(state, main) {
    const groups = [];
    const byKey = {};
    const orphans = [];

    state.wires.forEach((w) => {
      const aMain = w.endA.kind === 'connector' && w.endA.refId === main.id;
      const bMain = w.endB.kind === 'connector' && w.endB.refId === main.id;
      if (!aMain && !bMain) { orphans.push(w); return; }
      const other = aMain ? w.endB : w.endA;
      const key = other.kind + ':' + other.refId;
      if (!byKey[key]) {
        const info = endInfo(state, other);
        if (!info) return;
        byKey[key] = { key, info, wires: [], lengthMm: 0, sleeve: 'none' };
        groups.push(byKey[key]);
      }
      byKey[key].wires.push(w);
      byKey[key].lengthMm = Math.max(byKey[key].lengthMm, Number(w.lengthMm) || 0);
      if (w.sleeveType && w.sleeveType !== 'none') byKey[key].sleeve = w.sleeveType;
    });

    return { groups, orphans };
  }

  function trunkCover(state) {
    const counts = {};
    state.wires.forEach((w) => {
      const t = w.sleeveType || 'none';
      if (t !== 'none') counts[t] = (counts[t] || 0) + 1;
    });
    let best = 'braid', n = 0;
    Object.keys(counts).forEach((t) => { if (counts[t] > n) { n = counts[t]; best = t; } });
    return best;
  }

  /* Dal ucundaki sembol: konektör / terminal / nokta / eleman */
  function drawEndSymbol(info, x, y) {
    if (info.kind === 'node') {
      const m = HSymbols.renderNode(info.nodeType, x + 12, y, 1);
      return { svg: m.svg, len: 24 };
    }
    if (info.kind === 'component') {
      const m = HSymbols.renderComponent(info.compType, x + 22, y, 1);
      return { svg: m.svg, len: 44 };
    }
    const sym = HSymbols.renderConnector(info.symbol, x, y, 1, true);
    return { svg: sym.svg, len: sym.len };
  }

  /* ---------------- Ana çizim ---------------- */

  function build(state) {
    const empty = (msg) => ({
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 200" class="as-svg">' +
        '<text x="450" y="100" text-anchor="middle" class="as-empty">' + esc(msg) + '</text></svg>',
      labels: [], warnings: []
    });

    const main = pickMain(state);
    if (!main || !state.wires.length) {
      return empty('Bağlantı tanımlanmadı — önce Blok Şema sayfasında konektör ve kablo ekleyin.');
    }

    const { groups, orphans } = buildGroups(state, main);
    if (!groups.length) return empty('Ana konektörden çıkan kablo yok.');

    groups.sort((a, b) => a.lengthMm - b.lengthMm);
    const straight = groups[groups.length - 1];
    const branches = groups.slice(0, groups.length - 1);

    let out = '';
    const labels = [];
    const warnings = [];
    let balloonNo = 1;

    /* --- Ana konektör --- */
    const mainSym = HSymbols.renderConnector(main.symbol || 'circular-plug', MAIN_EXIT, TRUNK_Y, 1, false);
    out += mainSym.svg;
    const mainFaceX = MAIN_EXIT - mainSym.len;

    const mainBack = HSymbols.renderBackshell(main.accessories.backshell.type, MAIN_EXIT, TRUNK_Y, 1, false);
    out += mainBack.svg;
    const mainBoot = HSymbols.renderBoot(main.accessories.boot.type, MAIN_EXIT + mainBack.len, TRUNK_Y, 1, false);
    out += mainBoot.svg;
    const trunkStart = MAIN_EXIT + mainBack.len + mainBoot.len;

    const mainNo = balloonNo++;
    labels.push({
      no: mainNo,
      text: main.refDes + ' — ' + (main.name || main.partNumber || 'Ana Konektör') +
        ' (' + HSchema.signalPins(main).length + ' pin' + (main.shell.present ? ' + gövde' : '') + ')'
    });
    const mainLbl = labelBox(MAIN_EXIT + 96, TRUNK_Y - 68, main.refDes + ' To ' + (main.name || main.refDes));
    out += mainLbl.svg;
    out += '<line x1="' + (MAIN_EXIT + 96) + '" y1="' + (TRUNK_Y - 68 + mainLbl.h / 2) + '" x2="' + (trunkStart + 26) + '" y2="' + (TRUNK_Y - 12) + '" class="as-leader" />';
    out += balloon(MAIN_EXIT + 96, TRUNK_Y - 68 - mainLbl.h / 2 - 20, mainNo, { x: MAIN_EXIT + 96, y: TRUNK_Y - 68 - mainLbl.h / 2 });

    /* Ana konektörün aksesuar notu */
    const accBits = [];
    if (main.accessories.backshell.type !== 'none') accBits.push(HSchema.labelOf(HSchema.BACKSHELL_TYPES, main.accessories.backshell.type).split(' (')[0]);
    if (main.accessories.boot.type !== 'none') accBits.push(HSchema.labelOf(HSchema.BOOT_TYPES, main.accessories.boot.type).split(' (')[0]);
    if (accBits.length) {
      out += '<text x="' + MAIN_EXIT + '" y="' + (TRUNK_Y + 44) + '" class="as-acc-note">' + esc(accBits.join(' + ')) + '</text>';
    }

    /* --- Dal çıkış noktaları --- */
    const usable = (TRUNK_END - trunkStart) * 0.62;
    branches.forEach((g, i) => {
      g.breakoutX = trunkStart + 72 + (branches.length === 1 ? usable * 0.45 : (i * usable) / (branches.length - 1 || 1));
    });

    /* --- Ana demet --- */
    const cover = trunkCover(state);
    out += drawCover(cover, trunkStart, TRUNK_END, TRUNK_Y);

    const coverNo = balloonNo++;
    labels.push({ no: coverNo, text: 'Ana Demet Kaplaması — ' + HSchema.labelOf(HSchema.SLEEVE_TYPES, cover) + ' (' + state.wires.length + ' damar)' });
    const coverLblX = trunkStart + (TRUNK_END - trunkStart) * 0.62;
    const coverLbl = labelBox(coverLblX, TRUNK_Y + 66, 'Ana Demet\n' + state.wires.length + ' damar');
    out += coverLbl.svg;
    out += '<line x1="' + coverLblX + '" y1="' + (TRUNK_Y + 66 - coverLbl.h / 2) + '" x2="' + coverLblX + '" y2="' + (TRUNK_Y + 10) + '" class="as-leader" />';
    out += balloon(coverLblX, TRUNK_Y + 66 + coverLbl.h / 2 + 20, coverNo, { x: coverLblX, y: TRUNK_Y + 66 + coverLbl.h / 2 });

    /* --- Dallar --- */
    let upLane = 0, downLane = 0;
    const dims = [];

    branches.forEach((g, i) => {
      const up = i % 2 === 0;
      const lane = up ? upLane++ : downLane++;
      const endY = TRUNK_Y + (up ? -1 : 1) * (LANE_1 + lane * LANE_STEP);
      const endX = g.breakoutX + BRANCH_RUN;

      const bootDef = HSymbols.renderBoot(g.info.boot, endX, endY, 1, true);
      const wireEndX = endX - bootDef.len;

      out += '<path d="M ' + g.breakoutX + ' ' + TRUNK_Y + ' C ' + (g.breakoutX + 58) + ' ' + TRUNK_Y + ', ' +
        (wireEndX - 98) + ' ' + endY + ', ' + wireEndX + ' ' + endY + '" class="as-wire" />';

      if (g.sleeve && g.sleeve !== 'none') out += drawCover(g.sleeve, wireEndX - 60, wireEndX, endY);

      out += '<circle cx="' + g.breakoutX + '" cy="' + TRUNK_Y + '" r="3.4" class="as-breakout" />';
      out += bootDef.svg;

      const sym = drawEndSymbol(g.info, endX, endY);
      out += sym.svg;
      const faceX = endX + sym.len;

      out += '<text x="' + (faceX + 10) + '" y="' + (endY + 4) + '" class="as-conn-ref">' + esc(g.info.refDes) + '</text>';

      const no = balloonNo++;
      labels.push({ no, text: g.info.refDes + ' To ' + g.info.desc + '  (' + g.wires.length + ' damar)' });
      const lblX = (g.breakoutX + wireEndX) / 2 + 10;
      const lblY = endY + (up ? 42 : -42);
      const lbl = labelBox(lblX, lblY, g.info.refDes + ' To\n' + g.info.desc);
      out += lbl.svg;
      out += balloon(lblX, lblY + (up ? -1 : 1) * (lbl.h / 2 + 20), no, { x: lblX, y: lblY + (up ? -1 : 1) * (lbl.h / 2) });

      if (g.info.bootMm) out += dimLine(wireEndX, endX, endY + (up ? -28 : 28), g.info.bootMm + ' mm', endY, endY);

      dims.push({ x: faceX, len: g.lengthMm, y: endY, refDes: g.info.refDes });
    });

    /* --- Düz devam eden demet --- */
    const sBoot = HSymbols.renderBoot(straight.info.boot, TRUNK_END, TRUNK_Y, 1, true);
    out += sBoot.svg;
    const sSym = drawEndSymbol(straight.info, TRUNK_END, TRUNK_Y);
    out += sSym.svg;
    const sFaceX = TRUNK_END + sSym.len;
    out += '<text x="' + (sFaceX + 10) + '" y="' + (TRUNK_Y + 4) + '" class="as-conn-ref">' + esc(straight.info.refDes) + '</text>';

    const sNo = balloonNo++;
    labels.push({ no: sNo, text: straight.info.refDes + ' To ' + straight.info.desc + '  (' + straight.wires.length + ' damar)' });
    const sLbl = labelBox(TRUNK_END - 108, TRUNK_Y - 64, straight.info.refDes + ' To\n' + straight.info.desc);
    out += sLbl.svg;
    out += '<line x1="' + (TRUNK_END - 108) + '" y1="' + (TRUNK_Y - 64 + sLbl.h / 2) + '" x2="' + (TRUNK_END - 40) + '" y2="' + (TRUNK_Y - 10) + '" class="as-leader" />';
    out += balloon(TRUNK_END - 108, TRUNK_Y - 64 - sLbl.h / 2 - 20, sNo, { x: TRUNK_END - 108, y: TRUNK_Y - 64 - sLbl.h / 2 });

    if (straight.info.bootMm) out += dimLine(TRUNK_END - sBoot.len, TRUNK_END, TRUNK_Y - 28, straight.info.bootMm + ' mm', TRUNK_Y, TRUNK_Y);
    dims.push({ x: sFaceX, len: straight.lengthMm, y: TRUNK_Y, refDes: straight.info.refDes });

    if (main.breakoutMm) out += dimLine(MAIN_EXIT, trunkStart, TRUNK_Y + 36, main.breakoutMm + ' mm', TRUNK_Y, TRUNK_Y);

    /* --- Toplam uzunluk ölçüleri --- */
    let maxY = TRUNK_Y;
    branches.forEach((g, i) => {
      if (i % 2 !== 0) maxY = Math.max(maxY, TRUNK_Y + LANE_1 + Math.floor(i / 2) * LANE_STEP);
    });
    let dimY = maxY + 150;
    dims.sort((a, b) => a.len - b.len);
    dims.forEach((d) => {
      out += dimLine(mainFaceX, d.x, dimY, d.len + ' mm', null, d.y);
      dimY += 34;
    });

    /* --- Ana demete bağlanmayan bağlantılar --- */
    if (orphans.length) {
      warnings.push(orphans.length + ' bağlantı ana demet dışında kalıyor (konektörler arası doğrudan hat). ' +
        'Bunlar aşağıdaki listede verilmiştir; tam topolojik çizim için ara dallanma noktası (breakout) tanımlayın.');
      dimY += 16;
      out += '<path d="M ' + (MAIN_EXIT - 10) + ' ' + (dimY - 9) + ' L ' + (MAIN_EXIT + 1) + ' ' + (dimY + 3) +
        ' L ' + (MAIN_EXIT - 21) + ' ' + (dimY + 3) + ' Z" class="as-warn" />';
      out += '<text x="' + (MAIN_EXIT - 10) + '" y="' + (dimY + 1) + '" text-anchor="middle" class="as-warn-text">!</text>';
      out += '<text x="' + (MAIN_EXIT + 12) + '" y="' + (dimY + 2) + '" class="as-note">EK BAĞLANTILAR (ana demet dışı):</text>';
      dimY += 16;
      orphans.forEach((w) => {
        const a = HSchema.endpointInfo(state, w.endA);
        const b = HSchema.endpointInfo(state, w.endB);
        out += '<text x="' + (MAIN_EXIT + 12) + '" y="' + dimY + '" class="as-note">• ' +
          esc(a.label + ' → ' + b.label + '   ' + (w.lengthMm || 0) + ' mm   AWG' + HSchema.wireAwg(state, w)) + '</text>';
        dimY += 13;
      });
      dimY += 6;
    }

    /* --- Ekran uyarısı --- */
    if (state.wires.some((w) => w.shielded)) {
      dimY += 14;
      out += '<path d="M ' + (MAIN_EXIT - 10) + ' ' + (dimY - 9) + ' L ' + (MAIN_EXIT + 1) + ' ' + (dimY + 3) +
        ' L ' + (MAIN_EXIT - 21) + ' ' + (dimY + 3) + ' Z" class="as-warn" />';
      out += '<text x="' + (MAIN_EXIT - 10) + '" y="' + (dimY + 1) + '" text-anchor="middle" class="as-warn-text">!</text>';
      out += '<text x="' + (MAIN_EXIT + 12) + '" y="' + (dimY + 2) + '" class="as-note">' +
        'Ekranlı kablolarda ekran, belirtilen topraklama noktasına / backshell EMI bandına sonlandırılacaktır.</text>';
      dimY += 18;
    }

    const vbH = dimY + 44;
    out = '<text x="' + (VB_W / 2) + '" y="34" text-anchor="middle" class="as-title">HARNESS MONTAJ ÇİZİMİ / HARNESS ASSEMBLY DRAWING</text>' + out;

    return {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + VB_W + ' ' + vbH +
        '" class="as-svg" preserveAspectRatio="xMidYMid meet">' + out + '</svg>',
      labels, warnings
    };
  }

  /* ---------------- Kaplama kılavuzu ---------------- */

  function buildCoveringGuide() {
    const rows = [
      ['none', 'TEK KABLO / KORUMASIZ'],
      ['heatshrink', 'ISIYLA DARALAN MAKARON'],
      ['convoluted', 'KONVOLÜT BORU'],
      ['braid', 'ÖRGÜ KILIF (BRAIDING)'],
      ['emi-braid', 'EMI EKRAN ÖRGÜSÜ'],
      ['spiral', 'SPİRAL SARIM'],
      ['tape', 'KABLO BANDI']
    ];
    const W = 520, rowH = 34, top = 40;
    let s = '<text x="' + (W / 2) + '" y="24" text-anchor="middle" class="as-guide-title">KABLO KAPLAMA KILAVUZU</text>';
    rows.forEach((row, i) => {
      const y = top + i * rowH;
      s += drawCover(row[0], 34, 210, y);
      s += '<circle cx="30" cy="' + y + '" r="5" class="as-guide-dot" />';
      s += '<circle cx="214" cy="' + y + '" r="5" class="as-guide-dot" />';
      s += '<text x="238" y="' + (y + 4) + '" class="as-guide-text">' + esc(row[1]) + '</text>';
    });
    const H = top + rows.length * rowH + 10;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H +
      '" class="as-svg" preserveAspectRatio="xMidYMid meet">' +
      '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" class="as-guide-frame" />' + s + '</svg>';
  }

  const CSS = [
    '.as-svg { width: 100%; height: 100%; display: block; }',
    '.as-title { font-size: 17px; font-weight: 700; fill: #14202c; text-decoration: underline; }',
    '.as-body { fill: #ffffff; stroke: #14202c; stroke-width: 1.3; }',
    '.as-body-line { stroke: #14202c; stroke-width: 2; fill: none; }',
    '.as-body-open { fill: none; stroke: #14202c; stroke-width: 1.6; }',
    '.as-hole { fill: #ffffff; stroke: #14202c; stroke-width: 1; }',
    '.as-detail { stroke: #14202c; stroke-width: 0.6; fill: none; }',
    '.as-strand { stroke: #14202c; stroke-width: 1; }',
    '.as-boot { fill: #dfe6ec; stroke: #14202c; stroke-width: 1.2; }',
    '.as-emi-band { fill: #9aa8b5; stroke: #14202c; stroke-width: 0.8; }',
    '.as-emi-line { stroke: #4a5b6b; stroke-width: 0.8; stroke-dasharray: 4 2; }',
    '.as-node-dot { fill: #14202c; stroke: none; }',
    '.as-shield-tie { fill: #ffffff; stroke: #14202c; stroke-width: 1.3; }',
    '.as-wire { stroke: #14202c; stroke-width: 1.5; fill: none; }',
    '.as-wire-hidden { stroke: #14202c; stroke-width: 1.1; fill: none; }',
    '.as-cover-fill { fill: #ffffff; stroke: none; }',
    '.as-cover-line { stroke: #14202c; stroke-width: 1.1; }',
    '.as-cover-frame { fill: none; stroke: #14202c; stroke-width: 1.1; }',
    '.as-cover-rib { stroke: #4a5b6b; stroke-width: 0.8; }',
    '.as-cover-braid { stroke: #4a5b6b; stroke-width: 0.7; fill: none; }',
    '.as-breakout { fill: #14202c; stroke: none; }',
    '.as-conn-ref { font-size: 15px; font-weight: 700; fill: #14202c; }',
    '.as-label-box { fill: #ffffff; stroke: #14202c; stroke-width: 1; }',
    '.as-label-text { font-size: 11px; fill: #14202c; }',
    '.as-leader { stroke: #b93a3a; stroke-width: 1; fill: none; }',
    '.as-balloon { fill: #ffffff; stroke: #b93a3a; stroke-width: 1.4; }',
    '.as-balloon-text { font-size: 13px; font-weight: 700; fill: #b93a3a; }',
    '.as-dim { stroke: #14202c; stroke-width: 0.9; }',
    '.as-dim-arrow { fill: #14202c; }',
    '.as-ext { stroke: #8a97a3; stroke-width: 0.7; stroke-dasharray: 3 2; }',
    '.as-dim-bg { fill: #ffffff; }',
    '.as-dim-text { font-size: 12px; fill: #14202c; font-weight: 600; }',
    '.as-acc-note { font-size: 10px; fill: #1e7a3a; }',
    '.as-note { font-size: 10.5px; fill: #46566a; }',
    '.as-warn { fill: #ffffff; stroke: #14202c; stroke-width: 1.2; }',
    '.as-warn-text { font-size: 9px; fill: #14202c; font-weight: 700; }',
    '.as-empty { font-size: 13px; fill: #8a97a3; }',
    '.as-guide-frame { fill: none; stroke: #14202c; stroke-width: 1.2; }',
    '.as-guide-title { font-size: 15px; font-weight: 700; fill: #14202c; text-decoration: underline; }',
    '.as-guide-text { font-size: 12.5px; fill: #14202c; letter-spacing: 0.3px; }',
    '.as-guide-dot { fill: #ffffff; stroke: #b93a3a; stroke-width: 1.2; }'
  ].join('\n');

  window.HAssembly = { build, buildCoveringGuide, CSS, COVERS, drawCover };
})();

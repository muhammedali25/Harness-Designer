/* Harness Designer - Harness Montaj (Assembly) Teknik Cizimi
 *
 * Blok semadaki baglantilardan, standart harness imalat cizimini uretir:
 * ana demet + dallar, konektor sembolleri, buson/backshell, kaplama desenleri,
 * olcu (dimension) cizgileri, balon numaralari ve etiket listesi.
 */
(function () {
  const VB_W = 1080;
  const TRUNK_Y = 250;
  const MAIN_EXIT = 150;          // ana konektorun kablo cikis noktasi
  const TRUNK_END = 830;
  const BRANCH_RUN = 175;         // dalin yatay uzanimi
  const LANE_1 = 125;             // ilk dal seridi mesafesi
  const LANE_STEP = 100;

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------------- Kaplama desenleri ---------------- */

  /* Duz tek kablo */
  function coverSingle(x1, x2, y) {
    return `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" class="as-wire" />`;
  }

  /* Isiyla daralan makaron: cift cizgi + uc konileri */
  function coverHeatShrink(x1, x2, y) {
    const h = 5;
    let s = `<path d="M ${x1} ${y} L ${x1 + 6} ${y - h} L ${x2 - 6} ${y - h} L ${x2} ${y}
                      L ${x2 - 6} ${y + h} L ${x1 + 6} ${y + h} Z" class="as-cover-fill" />`;
    s += `<line x1="${x1 + 6}" y1="${y - h}" x2="${x2 - 6}" y2="${y - h}" class="as-cover-line" />`;
    s += `<line x1="${x1 + 6}" y1="${y + h}" x2="${x2 - 6}" y2="${y + h}" class="as-cover-line" />`;
    s += `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" class="as-wire-hidden" />`;
    return s;
  }

  /* Konvolut boru: dikey kaburgalar */
  function coverConvoluted(x1, x2, y) {
    const h = 7;
    let s = `<rect x="${x1}" y="${y - h}" width="${x2 - x1}" height="${h * 2}" class="as-cover-fill" />`;
    for (let x = x1 + 3; x < x2 - 1; x += 5) {
      s += `<line x1="${x}" y1="${y - h}" x2="${x}" y2="${y + h}" class="as-cover-rib" />`;
    }
    s += `<line x1="${x1}" y1="${y - h}" x2="${x2}" y2="${y - h}" class="as-cover-line" />`;
    s += `<line x1="${x1}" y1="${y + h}" x2="${x2}" y2="${y + h}" class="as-cover-line" />`;
    return s;
  }

  /* Orgu kilif: capraz tarama */
  function coverBraiding(x1, x2, y) {
    const h = 7.5, step = 9;
    let s = `<rect x="${x1}" y="${y - h}" width="${x2 - x1}" height="${h * 2}" class="as-cover-fill" />`;
    for (let x = x1; x < x2; x += step) {
      const xe = Math.min(x + step, x2);
      s += `<line x1="${x}" y1="${y - h}" x2="${xe}" y2="${y + h}" class="as-cover-braid" />`;
      s += `<line x1="${x}" y1="${y + h}" x2="${xe}" y2="${y - h}" class="as-cover-braid" />`;
    }
    s += `<line x1="${x1}" y1="${y - h}" x2="${x2}" y2="${y - h}" class="as-cover-line" />`;
    s += `<line x1="${x1}" y1="${y + h}" x2="${x2}" y2="${y + h}" class="as-cover-line" />`;
    return s;
  }

  /* Spiral sarim */
  function coverSpiral(x1, x2, y) {
    const h = 7;
    let s = `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" class="as-wire" />`;
    for (let x = x1; x < x2 - 4; x += 8) {
      s += `<path d="M ${x} ${y + h} Q ${x + 4} ${y - h - 3} ${x + 8} ${y + h}" class="as-cover-braid" />`;
    }
    return s;
  }

  /* Kablo bandi */
  function coverTape(x1, x2, y) {
    const h = 6.5;
    let s = `<rect x="${x1}" y="${y - h}" width="${x2 - x1}" height="${h * 2}" class="as-cover-fill" />`;
    for (let x = x1; x < x2; x += 11) {
      s += `<line x1="${x}" y1="${y + h}" x2="${Math.min(x + 7, x2)}" y2="${y - h}" class="as-cover-rib" />`;
    }
    s += `<rect x="${x1}" y="${y - h}" width="${x2 - x1}" height="${h * 2}" class="as-cover-frame" />`;
    return s;
  }

  const COVERS = {
    'Yok': coverSingle,
    'Orgu Kilif (Braided Sleeving)': coverBraiding,
    'Isiyla Daralan Makaron (Heat Shrink Tube)': coverHeatShrink,
    'Spiral Sarim (Spiral Wrap)': coverSpiral,
    'Konvolut Boru (Convoluted Tubing)': coverConvoluted,
    'Kablo Bandi (Harness Tape)': coverTape
  };

  function drawCover(type, x1, x2, y) {
    const fn = COVERS[type] || coverSingle;
    return fn(x1, x2, y);
  }

  /* ---------------- Olcu (dimension) cizgisi ---------------- */
  function arrowHead(x, y, dir) {
    const d = dir > 0 ? 1 : -1;
    return `<path d="M ${x} ${y} L ${x - d * 7} ${y - 2.6} L ${x - d * 7} ${y + 2.6} Z" class="as-dim-arrow" />`;
  }

  function dimLine(x1, x2, y, text, fromY1, fromY2) {
    let s = '';
    if (fromY1 != null) s += `<line x1="${x1}" y1="${fromY1}" x2="${x1}" y2="${y + 7}" class="as-ext" />`;
    if (fromY2 != null) s += `<line x1="${x2}" y1="${fromY2}" x2="${x2}" y2="${y + 7}" class="as-ext" />`;
    s += `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" class="as-dim" />`;
    s += arrowHead(x1, y, -1) + arrowHead(x2, y, 1);
    const mid = (x1 + x2) / 2;
    const w = String(text).length * 6.8 + 10;
    s += `<rect x="${mid - w / 2}" y="${y - 12}" width="${w}" height="14" class="as-dim-bg" />`;
    s += `<text x="${mid}" y="${y - 1.5}" text-anchor="middle" class="as-dim-text">${esc(text)}</text>`;
    return s;
  }

  /* ---------------- Balon ---------------- */
  function balloon(x, y, n, leaderTo) {
    let s = '';
    if (leaderTo) s += `<line x1="${x}" y1="${y}" x2="${leaderTo.x}" y2="${leaderTo.y}" class="as-leader" />`;
    s += `<circle cx="${x}" cy="${y}" r="14" class="as-balloon" />`;
    s += `<text x="${x}" y="${y + 5}" text-anchor="middle" class="as-balloon-text">${n}</text>`;
    return s;
  }

  /* ---------------- Etiket kutusu ---------------- */
  function labelBox(x, y, text) {
    const lines = String(text).split('\n');
    const w = Math.max.apply(null, lines.map((l) => l.length)) * 6.3 + 14;
    const h = lines.length * 14 + 8;
    let s = `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" class="as-label-box" />`;
    lines.forEach((l, i) => {
      s += `<text x="${x}" y="${y - h / 2 + 15 + i * 14}" text-anchor="middle" class="as-label-text">${esc(l)}</text>`;
    });
    return { svg: s, w, h };
  }

  /* ---------------- Veri hazirlama ---------------- */
  function pickMain(state) {
    const counts = {};
    state.wires.forEach((w) => {
      [w.endA, w.endB].forEach((e) => {
        if (e && e.kind === 'connector') counts[e.refId] = (counts[e.refId] || 0) + 1;
      });
    });
    let bestId = null, best = -1;
    Object.keys(counts).forEach((id) => { if (counts[id] > best) { best = counts[id]; bestId = id; } });
    return bestId ? HState.findConnector(state, bestId) : (state.connectors[0] || null);
  }

  function endInfo(state, end) {
    if (end.kind === 'connector') {
      const c = HState.findConnector(state, end.refId);
      if (!c) return null;
      return {
        kind: 'connector', obj: c, refDes: c.refDes,
        symbol: c.symbol || 'circular-plug',
        boot: c.bootType || 'Yok',
        bootMm: c.breakoutMm || 0,
        desc: c.name || c.partNumber || c.refDes
      };
    }
    const le = HState.findLooseEnd(state, end.refId);
    if (!le) return null;
    return {
      kind: 'looseEnd', obj: le, refDes: le.refDes,
      symbol: HConnDB.symbolForTermination(le.terminationType),
      boot: 'Yok', bootMm: 0,
      desc: le.signal || le.terminationType
    };
  }

  /* Ana konektore bagli kablolari hedefe gore grupla */
  function buildGroups(state, main) {
    const groups = [];
    const byKey = {};
    state.wires.forEach((w) => {
      const aMain = w.endA.kind === 'connector' && w.endA.refId === main.id;
      const bMain = w.endB.kind === 'connector' && w.endB.refId === main.id;
      if (!aMain && !bMain) return;
      const other = aMain ? w.endB : w.endA;
      const key = other.kind + ':' + other.refId;
      if (!byKey[key]) {
        const info = endInfo(state, other);
        if (!info) return;
        byKey[key] = { key, info, wires: [], lengthMm: 0, sleeve: 'Yok' };
        groups.push(byKey[key]);
      }
      byKey[key].wires.push(w);
      byKey[key].lengthMm = Math.max(byKey[key].lengthMm, Number(w.lengthMm) || 0);
      if (w.sleeveType && w.sleeveType !== 'Yok') byKey[key].sleeve = w.sleeveType;
    });
    return groups;
  }

  /* Demetin genel kaplamasi: en cok kullanilan kilif tipi */
  function trunkCover(state) {
    const counts = {};
    state.wires.forEach((w) => {
      const t = w.sleeveType || 'Yok';
      if (t !== 'Yok') counts[t] = (counts[t] || 0) + 1;
    });
    let best = 'Orgu Kilif (Braided Sleeving)', n = 0;
    Object.keys(counts).forEach((t) => { if (counts[t] > n) { n = counts[t]; best = t; } });
    return best;
  }

  /* ---------------- Ana cizim ---------------- */
  function build(state) {
    const main = pickMain(state);
    if (!main || !state.wires.length) {
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 200" class="as-svg">
          <text x="450" y="100" text-anchor="middle" class="as-empty">Baglanti tanimlanmadi - once Diyagram sayfasinda konektor ve kablo ekleyin.</text></svg>`,
        labels: []
      };
    }

    const groups = buildGroups(state, main);
    if (!groups.length) {
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 200" class="as-svg">
          <text x="450" y="100" text-anchor="middle" class="as-empty">Ana konektorden cikan kablo yok.</text></svg>`,
        labels: []
      };
    }

    /* Uzunluga gore sirala: en uzun dal demeti duz devam eder */
    groups.sort((a, b) => a.lengthMm - b.lengthMm);
    const straight = groups[groups.length - 1];
    const branches = groups.slice(0, groups.length - 1);

    let out = '';
    const labels = [];
    let balloonNo = 1;

    /* --- Ana konektor --- */
    const mainSym = HConnDB.renderConnector(main.symbol || 'circular-plug', MAIN_EXIT, TRUNK_Y, 1, false);
    out += mainSym.svg;
    const mainFaceX = MAIN_EXIT - mainSym.len;

    /* Ana konektorun busonu */
    const mainBoot = HConnDB.renderBoot(main.bootType || 'Yok', MAIN_EXIT, TRUNK_Y, 1, false);
    out += mainBoot.svg;
    const trunkStart = MAIN_EXIT + mainBoot.len;

    /* Ana konektor etiketi + balon */
    const mainLabelNo = balloonNo++;
    labels.push({ no: mainLabelNo, text: `${main.refDes} - ${main.name || main.partNumber || 'Ana Konektor'} (${main.pins.length} pin)` });
    const mainLbl = labelBox(MAIN_EXIT + 92, TRUNK_Y - 66, `${main.refDes} To ${main.name || main.refDes}`);
    out += mainLbl.svg;
    out += `<line x1="${MAIN_EXIT + 92}" y1="${TRUNK_Y - 66 + mainLbl.h / 2}" x2="${trunkStart + 26}" y2="${TRUNK_Y - 12}" class="as-leader" />`;
    out += balloon(MAIN_EXIT + 92, TRUNK_Y - 66 - mainLbl.h / 2 - 20, mainLabelNo,
      { x: MAIN_EXIT + 92, y: TRUNK_Y - 66 - mainLbl.h / 2 });

    /* --- Dal cikis noktalari --- */
    const usable = (TRUNK_END - trunkStart) * 0.62;
    branches.forEach((g, i) => {
      g.breakoutX = trunkStart + 70 + (branches.length === 1 ? usable * 0.45 : (i * usable) / (branches.length - 1 || 1));
    });

    /* --- Ana demet (kaplamali) --- */
    const cover = trunkCover(state);
    out += drawCover(cover, trunkStart, TRUNK_END, TRUNK_Y);

    /* Kaplama etiketi + balon */
    const coverNo = balloonNo++;
    labels.push({ no: coverNo, text: `Ana Demet Kaplamasi - ${cover} (${state.wires.length} damar)` });
    const coverLblX = trunkStart + (TRUNK_END - trunkStart) * 0.62;
    const coverLbl = labelBox(coverLblX, TRUNK_Y + 62, `Ana Demet\n${state.wires.length} damar`);
    out += coverLbl.svg;
    out += `<line x1="${coverLblX}" y1="${TRUNK_Y + 62 - coverLbl.h / 2}" x2="${coverLblX}" y2="${TRUNK_Y + 10}" class="as-leader" />`;
    out += balloon(coverLblX, TRUNK_Y + 62 + coverLbl.h / 2 + 20, coverNo,
      { x: coverLblX, y: TRUNK_Y + 62 + coverLbl.h / 2 });

    /* --- Dallar --- */
    let upLane = 0, downLane = 0;
    const dims = [];   // olcu cizgileri icin

    branches.forEach((g, i) => {
      const up = i % 2 === 0;
      const lane = up ? upLane++ : downLane++;
      const endY = TRUNK_Y + (up ? -1 : 1) * (LANE_1 + lane * LANE_STEP);
      const endX = g.breakoutX + BRANCH_RUN;

      /* dal kablosu (egri) */
      const bootDef = HConnDB.renderBoot(g.info.boot, endX, endY, 1, true);
      const wireEndX = endX - bootDef.len;
      out += `<path d="M ${g.breakoutX} ${TRUNK_Y} C ${g.breakoutX + 55} ${TRUNK_Y},
        ${wireEndX - 95} ${endY}, ${wireEndX} ${endY}" class="as-wire" />`;

      /* dal ucu kilifi (varsa) - son 55px */
      if (g.sleeve && g.sleeve !== 'Yok') {
        out += drawCover(g.sleeve, wireEndX - 58, wireEndX, endY);
      }

      /* cikis noktasi isareti */
      out += `<circle cx="${g.breakoutX}" cy="${TRUNK_Y}" r="3.4" class="as-breakout" />`;

      /* buson + konektor */
      out += bootDef.svg;
      const sym = HConnDB.renderConnector(g.info.symbol, endX, endY, 1, true);
      out += sym.svg;
      const faceX = endX + sym.len;

      /* konektor adi */
      out += `<text x="${faceX + 10}" y="${endY + 4}" class="as-conn-ref">${esc(g.info.refDes)}</text>`;

      /* etiket kutusu + balon */
      const no = balloonNo++;
      labels.push({ no, text: `${g.info.refDes} To ${g.info.desc}` });
      const lblX = (g.breakoutX + wireEndX) / 2 + 10;
      const lblY = endY + (up ? 40 : -40);
      const lbl = labelBox(lblX, lblY, `${g.info.refDes} To\n${g.info.desc}`);
      out += lbl.svg;
      out += balloon(lblX, lblY + (up ? -1 : 1) * (lbl.h / 2 + 20), no,
        { x: lblX, y: lblY + (up ? -1 : 1) * (lbl.h / 2) });

      /* buson olcusu */
      if (g.info.bootMm) {
        out += dimLine(wireEndX, endX, endY + (up ? -26 : 26), `${g.info.bootMm}mm`, endY, endY);
      }

      dims.push({ x: faceX, len: g.lengthMm, y: endY, refDes: g.info.refDes });
    });

    /* --- Duz devam eden demet --- */
    const sBoot = HConnDB.renderBoot(straight.info.boot, TRUNK_END, TRUNK_Y, 1, true);
    out += sBoot.svg;
    const sSym = HConnDB.renderConnector(straight.info.symbol, TRUNK_END, TRUNK_Y, 1, true);
    out += sSym.svg;
    const sFaceX = TRUNK_END + sSym.len;
    out += `<text x="${sFaceX + 10}" y="${TRUNK_Y + 4}" class="as-conn-ref">${esc(straight.info.refDes)}</text>`;

    const sNo = balloonNo++;
    labels.push({ no: sNo, text: `${straight.info.refDes} To ${straight.info.desc}` });
    const sLbl = labelBox(TRUNK_END - 105, TRUNK_Y - 62, `${straight.info.refDes} To\n${straight.info.desc}`);
    out += sLbl.svg;
    out += `<line x1="${TRUNK_END - 105}" y1="${TRUNK_Y - 62 + sLbl.h / 2}" x2="${TRUNK_END - 40}" y2="${TRUNK_Y - 10}" class="as-leader" />`;
    out += balloon(TRUNK_END - 105, TRUNK_Y - 62 - sLbl.h / 2 - 20, sNo,
      { x: TRUNK_END - 105, y: TRUNK_Y - 62 - sLbl.h / 2 });

    if (straight.info.bootMm) {
      out += dimLine(TRUNK_END - sBoot.len, TRUNK_END, TRUNK_Y - 26, `${straight.info.bootMm}mm`, TRUNK_Y, TRUNK_Y);
    }
    dims.push({ x: sFaceX, len: straight.lengthMm, y: TRUNK_Y, refDes: straight.info.refDes });

    /* --- Ana konektor buson olcusu --- */
    if (main.breakoutMm) {
      out += dimLine(MAIN_EXIT, trunkStart, TRUNK_Y + 34, `${main.breakoutMm}mm`, TRUNK_Y, TRUNK_Y);
    }

    /* --- Toplam uzunluk olculeri (altta yigilmis) --- */
    let maxY = TRUNK_Y;
    branches.forEach((g, i) => {
      const up = i % 2 === 0;
      if (!up) maxY = Math.max(maxY, TRUNK_Y + LANE_1 + Math.floor(i / 2) * LANE_STEP);
    });
    let dimY = maxY + 150;
    dims.sort((a, b) => a.len - b.len);
    dims.forEach((d) => {
      out += dimLine(mainFaceX, d.x, dimY, `${d.len}mm`, null, d.y);
      dimY += 34;
    });

    const vbH = dimY + 50;

    /* --- Cerceve basligi --- */
    out = `<text x="${VB_W / 2}" y="34" text-anchor="middle" class="as-title">HARNESS MONTAJ CIZIMI / HARNESS ASSEMBLY DRAWING</text>` + out;

    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB_W} ${vbH}" class="as-svg" preserveAspectRatio="xMidYMid meet">${out}</svg>`,
      labels
    };
  }

  /* ---------------- Kaplama kilavuzu (WIRE COVERING GUIDE) ---------------- */
  function buildCoveringGuide() {
    const rows = [
      ['Yok', 'TEK KABLO / KORUMASIZ'],
      ['Isiyla Daralan Makaron (Heat Shrink Tube)', 'ISIYLA DARALAN MAKARON'],
      ['Konvolut Boru (Convoluted Tubing)', 'KONVOLUT BORU'],
      ['Orgu Kilif (Braided Sleeving)', 'ORGU KILIF (BRAIDING)'],
      ['Spiral Sarim (Spiral Wrap)', 'SPIRAL SARIM'],
      ['Kablo Bandi (Harness Tape)', 'KABLO BANDI']
    ];
    const W = 520, rowH = 34, top = 40;
    let s = `<text x="${W / 2}" y="24" text-anchor="middle" class="as-guide-title">KABLO KAPLAMA KILAVUZU</text>`;
    rows.forEach((row, i) => {
      const y = top + i * rowH;
      s += drawCover(row[0], 34, 210, y);
      s += `<circle cx="30" cy="${y}" r="5" class="as-guide-dot" />`;
      s += `<circle cx="214" cy="${y}" r="5" class="as-guide-dot" />`;
      s += `<text x="238" y="${y + 4}" class="as-guide-text">${esc(row[1])}</text>`;
    });
    const H = top + rows.length * rowH + 10;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="as-svg" preserveAspectRatio="xMidYMid meet">
      <rect x="1" y="1" width="${W - 2}" height="${H - 2}" class="as-guide-frame" />${s}</svg>`;
  }

  const CSS = `
    .as-svg { width: 100%; height: 100%; display: block; }
    .as-title { font-size: 17px; font-weight: 700; fill: #14202c; text-decoration: underline; }
    .as-body { fill: #ffffff; stroke: #14202c; stroke-width: 1.3; }
    .as-body-line { stroke: #14202c; stroke-width: 2; }
    .as-hole { fill: #ffffff; stroke: #14202c; stroke-width: 1; }
    .as-detail { stroke: #14202c; stroke-width: 0.6; }
    .as-strand { stroke: #14202c; stroke-width: 1; }
    .as-boot { fill: #dfe6ec; stroke: #14202c; stroke-width: 1.2; }
    .as-wire { stroke: #14202c; stroke-width: 1.5; fill: none; }
    .as-wire-hidden { stroke: #14202c; stroke-width: 1.1; fill: none; }
    .as-cover-fill { fill: #ffffff; stroke: none; }
    .as-cover-line { stroke: #14202c; stroke-width: 1.1; }
    .as-cover-frame { fill: none; stroke: #14202c; stroke-width: 1.1; }
    .as-cover-rib { stroke: #4a5b6b; stroke-width: 0.8; }
    .as-cover-braid { stroke: #4a5b6b; stroke-width: 0.7; }
    .as-breakout { fill: #14202c; stroke: none; }
    .as-conn-ref { font-size: 15px; font-weight: 700; fill: #14202c; }
    .as-label-box { fill: #ffffff; stroke: #14202c; stroke-width: 1; }
    .as-label-text { font-size: 11px; fill: #14202c; }
    .as-leader { stroke: #b93a3a; stroke-width: 1; fill: none; }
    .as-balloon { fill: #ffffff; stroke: #b93a3a; stroke-width: 1.4; }
    .as-balloon-text { font-size: 13px; font-weight: 700; fill: #b93a3a; }
    .as-dim { stroke: #14202c; stroke-width: 0.9; }
    .as-dim-arrow { fill: #14202c; }
    .as-ext { stroke: #8a97a3; stroke-width: 0.7; stroke-dasharray: 3 2; }
    .as-dim-bg { fill: #ffffff; }
    .as-dim-text { font-size: 12px; fill: #14202c; font-weight: 600; }
    .as-empty { font-size: 13px; fill: #8a97a3; }
    .as-guide-frame { fill: none; stroke: #14202c; stroke-width: 1.2; }
    .as-guide-title { font-size: 15px; font-weight: 700; fill: #14202c; text-decoration: underline; }
    .as-guide-text { font-size: 12.5px; fill: #14202c; letter-spacing: 0.3px; }
    .as-guide-dot { fill: #ffffff; stroke: #b93a3a; stroke-width: 1.2; }
  `;

  window.HAssembly = { build, buildCoveringGuide, CSS, COVERS };
})();

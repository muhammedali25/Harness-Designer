/* Harness Designer - Harness Montaj (Assembly) Teknik Çizimi
 *
 * Çizim, projedeki BAĞLANTI GRAFİĞİNDEN üretilir; yıldız topolojisi varsaymaz.
 *
 *   1) Aynı iki varlık arasındaki kablolar tek bir demet parçasına (edge) toplanır.
 *   2) En çok bağlantısı olan konektör kök seçilir, grafik üzerinde genişlik
 *      öncelikli arama ile kapsayan ağaç kurulur.
 *   3) Ana yol (en ağır dal zinciri) yatay olarak düz çizilir; ondan ayrılan
 *      dallar, çakışmayan şeritlere sırayla yukarı ve aşağı yerleştirilir.
 *   4) Ağaca girmeyen kenarlar (çevrim) ve kopuk parçalar sessizce atılmaz:
 *      kopuk parçalar ayrı bir demet olarak alt kısımda çizilir, çevrimler
 *      uyarı olarak raporlanır.
 *
 * Böylece ikinci ve daha derin seviyedeki bağlantılar (dallanma noktasından
 * diyoda, diyottan konektöre, ek noktasından topraklamaya …) çizimde görünür.
 */
(function () {
  /* Tuval genisligi icerige gore hesaplanir (bkz. build) */
  const ROOT_X = 150;         // kök konektörün kablo çıkış noktası
  const LANE = 104;           // dal şeridi yüksekliği
  const MIN_SEG = 132;        // en kısa çizilen demet parçası
  const MAX_SEG = 290;        // en uzun çizilen demet parçası
  const TARGET_RUN = 700;     // kökten en uzak uca hedef genişlik
  const TREE_GAP = 150;       // kopuk demetler arası dikey boşluk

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
    return coverBraiding(x1, x2, y) +
      '<line x1="' + x1 + '" y1="' + (y - 10) + '" x2="' + x2 + '" y2="' + (y - 10) + '" class="as-emi-line" />';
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
    'none': coverSingle, 'braid': coverBraiding, 'heatshrink': coverHeatShrink,
    'spiral': coverSpiral, 'convoluted': coverConvoluted, 'tape': coverTape,
    'emi-braid': coverEmiBraid
  };

  function drawCover(type, x1, x2, y) {
    if (x2 - x1 < 4) return '';
    return (COVERS[type] || coverSingle)(x1, x2, y);
  }

  /* ---------------- Ölçü çizgisi / balon / etiket ---------------- */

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
    s += '<circle cx="' + x + '" cy="' + y + '" r="13" class="as-balloon" />';
    s += '<text x="' + x + '" y="' + (y + 4.6) + '" text-anchor="middle" class="as-balloon-text">' + n + '</text>';
    return s;
  }

  function labelBox(x, y, text) {
    const lines = String(text).split('\n');
    const w = Math.max.apply(null, lines.map((l) => l.length)) * 6.1 + 14;
    const h = lines.length * 13 + 8;
    let s = '<rect x="' + (x - w / 2) + '" y="' + (y - h / 2) + '" width="' + w + '" height="' + h + '" class="as-label-box" />';
    lines.forEach((l, i) => {
      s += '<text x="' + x + '" y="' + (y - h / 2 + 14 + i * 13) + '" text-anchor="middle" class="as-label-text">' + esc(l) + '</text>';
    });
    return { svg: s, w, h };
  }

  /* ================= Bağlantı grafiği ================= */

  const keyOf = (end) => end.kind + ':' + end.refId;

  function entityOf(state, key) {
    const i = key.indexOf(':');
    return HSchema.findEntity(state, key.slice(0, i), key.slice(i + 1));
  }
  const kindOf = (key) => key.slice(0, key.indexOf(':'));

  /* Aynı iki varlık arasındaki tüm kablolar tek bir demet parçasında toplanır. */
  function buildGraph(state) {
    const adj = {};        // key -> [edgeId]
    const edges = {};      // edgeId -> { a, b, wires, lengthMm, sleeve }
    const nodes = {};      // key -> true

    state.wires.forEach((w) => {
      if (!w.endA || !w.endB) return;
      const ka = keyOf(w.endA), kb = keyOf(w.endB);
      if (ka === kb) return;                       // aynı varlık içinde köprü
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

  /* Kök: en çok demet parçasına sahip konektör; konektör yoksa en çok bağlantılı varlık. */
  function pickRoot(state, g, candidates) {
    let best = null, bestScore = -1;
    candidates.forEach((k) => {
      const deg = (g.adj[k] || []).length;
      const isConn = kindOf(k) === 'connector';
      const score = deg + (isConn ? 100 : 0);
      if (score > bestScore) { bestScore = score; best = k; }
    });
    return best;
  }

  /* Kapsayan ağaç (BFS). Ağaca girmeyen kenarlar çevrim olarak raporlanır. */
  function buildTree(g, rootKey, visited) {
    const children = {}; const parentEdge = {}; const order = [];
    const extra = [];
    const queue = [rootKey];
    visited[rootKey] = true;
    children[rootKey] = [];

    while (queue.length) {
      const cur = queue.shift();
      order.push(cur);
      (g.adj[cur] || []).forEach((eid) => {
        const e = g.edges[eid];
        const other = e.a === cur ? e.b : e.a;
        if (visited[other]) {
          /* Ağaca dahil edilmemiş kenar: ya ebeveyne dönüş ya çevrim */
          if (parentEdge[cur] !== eid && extra.indexOf(eid) < 0 && parentEdge[other] !== eid) extra.push(eid);
          return;
        }
        visited[other] = true;
        children[other] = [];
        parentEdge[other] = eid;
        children[cur].push({ key: other, edge: e });
        queue.push(other);
      });
    }
    return { rootKey, children, parentEdge, order, extra };
  }

  /* Alt ağaçtaki yaprak sayısı — dal şeridi yüksekliğini belirler. */
  function leafCount(tree, key, memo) {
    memo = memo || {};
    if (memo[key] != null) return memo[key];
    const kids = tree.children[key] || [];
    const v = kids.length ? kids.reduce((a, c) => a + leafCount(tree, c.key, memo), 0) : 1;
    memo[key] = v;
    return v;
  }

  /* ================= Yerleşim ================= */

  /* Ana yol düz; dallar çakışmayan şeritlere yukarı/aşağı dağıtılır. */
  function layoutTree(tree, baseY) {
    const memo = {};
    /* Çocukları ağırlığa göre sırala: en ağır dal ana yolu sürdürür. */
    Object.keys(tree.children).forEach((k) => {
      tree.children[k].sort((c1, c2) => leafCount(tree, c2.key, memo) - leafCount(tree, c1.key, memo));
    });

    const y = {};
    let up = 0, down = 0, flip = true;

    /* Bir alt ağacı, kendi bandı içinde düzenli olarak yerleştirir. */
    function tidy(key, cursor) {
      const kids = tree.children[key] || [];
      if (!kids.length) { y[key] = cursor.v; cursor.v += LANE; return y[key]; }
      const ys = kids.map((c) => tidy(c.key, cursor));
      y[key] = (ys[0] + ys[ys.length - 1]) / 2;
      return y[key];
    }

    /* Ana yol: köke en ağır çocuk zinciri */
    const mainPath = [];
    let cur = tree.rootKey;
    while (cur) {
      mainPath.push(cur);
      y[cur] = baseY;
      const kids = tree.children[cur] || [];
      cur = kids.length ? kids[0].key : null;
    }

    /* Ana yoldaki her düğümün diğer çocukları birer dal */
    mainPath.forEach((m) => {
      (tree.children[m] || []).slice(1).forEach((branch) => {
        const h = leafCount(tree, branch.key, memo) * LANE;
        const cursor = { v: 0 };
        tidy(branch.key, cursor);
        const span = Math.max(cursor.v - LANE, 0);
        let target;
        if (flip) { up += h; target = baseY - up + (h - span) / 2; }
        else { down += h; target = baseY + down - h + (h - span) / 2; }
        flip = !flip;
        /* Bandı hedef konuma taşı */
        const delta = target - y[branch.key];
        const stack = [branch.key];
        while (stack.length) {
          const k = stack.pop();
          y[k] += delta;
          (tree.children[k] || []).forEach((c) => stack.push(c.key));
        }
      });
    });

    return { y, mainPath, up, down };
  }

  /* Yatay konumlar: parça uzunlukları ölçekli ama sınırlı. */
  function layoutX(tree, rootX) {
    /* Kökten en uzak uca kadar toplam uzunluk */
    let maxCum = 0;
    const cum = {};
    cum[tree.rootKey] = 0;
    tree.order.forEach((k) => {
      (tree.children[k] || []).forEach((c) => {
        cum[c.key] = (cum[k] || 0) + (c.edge.lengthMm || 0);
        maxCum = Math.max(maxCum, cum[c.key]);
      });
    });
    const scale = maxCum > 0 ? TARGET_RUN / maxCum : 1;

    const x = {}; const segLen = {};
    x[tree.rootKey] = rootX;
    tree.order.forEach((k) => {
      (tree.children[k] || []).forEach((c) => {
        const drawn = Math.max(MIN_SEG, Math.min(MAX_SEG, (c.edge.lengthMm || 0) * scale || MIN_SEG));
        segLen[c.key] = drawn;
        x[c.key] = x[k] + drawn;
      });
    });
    return { x, segLen, cum };
  }

  /* ================= Varlık çizimi ================= */

  /* role: 'root' | 'leaf' | 'inline' */
  function drawEntity(state, key, x, y, role) {
    const kind = kindOf(key);
    const e = entityOf(state, key);
    if (!e) return { svg: '', entryX: x, exitX: x, faceX: x, desc: '?', refDes: '?' };

    if (kind === 'connector') {
      const sym = e.symbol || 'circular-plug';
      const bootT = e.accessories.boot.type;
      const bsT = e.accessories.backshell.type;
      const desc = e.name || e.partNumber || e.refDes;

      if (role === 'root') {
        const body = HSymbols.renderConnector(sym, x, y, 1, false);
        const back = HSymbols.renderBackshell(bsT, x, y, 1, false);
        const boot = HSymbols.renderBoot(bootT, x + back.len, y, 1, false);
        return {
          svg: body.svg + back.svg + boot.svg,
          entryX: x - body.len, exitX: x + back.len + boot.len, faceX: x - body.len,
          desc, refDes: e.refDes, accLen: back.len + boot.len
        };
      }
      /* leaf / inline: kablo soldan gelir, gövde sağa uzanır */
      const boot = HSymbols.renderBoot(bootT, x, y, 1, true);
      const back = HSymbols.renderBackshell(bsT, x - boot.len, y, 1, true);
      const bodyX = x;
      const body = HSymbols.renderConnector(sym, bodyX, y, 1, true);
      return {
        svg: boot.svg + back.svg + body.svg,
        entryX: x - boot.len - back.len, exitX: x + body.len, faceX: x + body.len,
        desc, refDes: e.refDes, accLen: boot.len + back.len
      };
    }

    if (kind === 'terminal') {
      const symId = HSymbols.symbolForTerminal(e.type);
      const body = HSymbols.renderConnector(symId, x, y, 1, true);
      return {
        svg: body.svg, entryX: x, exitX: x + body.len, faceX: x + body.len,
        desc: e.signal || HSchema.labelOf(HSchema.TERMINAL_TYPES, e.type), refDes: e.refDes
      };
    }

    if (kind === 'node') {
      const m = HSymbols.renderNode(e.type, x, y, 1);
      const half = m.w / 2;
      return {
        svg: m.svg, entryX: x - half, exitX: x + half, faceX: x + half,
        desc: HSchema.labelOf(HSchema.NODE_TYPES, e.type), refDes: e.refDes
      };
    }

    if (kind === 'component') {
      const m = HSymbols.renderComponent(e.type, x, y, 1);
      const half = m.w / 2;
      return {
        svg: m.svg, entryX: x - half, exitX: x + half, faceX: x + half,
        desc: (e.value || '') + ' ' + HSchema.labelOf(HSchema.COMPONENT_TYPES, e.type),
        refDes: e.refDes
      };
    }

    return { svg: '', entryX: x, exitX: x, faceX: x, desc: '?', refDes: '?' };
  }

  /* ================= Bir demet ağacının çizimi ================= */

  function drawTree(state, g, tree, baseY, ctx) {
    const lay = layoutTree(tree, baseY);
    const xs = layoutX(tree, ROOT_X);
    let out = '';

    /* Varlık geometrileri */
    const geom = {};
    tree.order.forEach((k) => {
      const isRoot = k === tree.rootKey;
      const isLeaf = !(tree.children[k] || []).length;
      const role = isRoot ? 'root' : (isLeaf ? 'leaf' : 'inline');
      geom[k] = drawEntity(state, k, xs.x[k], lay.y[k], role);
    });

    /* --- Demet parçaları --- */
    tree.order.forEach((k) => {
      const kids = tree.children[k] || [];
      kids.forEach((c) => {
        const p = geom[k], q = geom[c.key];
        const py = lay.y[k], qy = lay.y[c.key];
        const x1 = p.exitX, x2 = q.entryX;
        const multi = c.edge.wires.length > 1 || c.edge.sleeve !== 'none';

        if (Math.abs(py - qy) < 0.5) {
          out += multi ? drawCover(c.edge.sleeve, x1, x2, py) : coverSingle(x1, x2, py);
        } else {
          /* Dal: S eğrisi, son düz kısımda kaplama deseni */
          const flat = Math.min(56, Math.max(0, (x2 - x1) * 0.3));
          const cx = x2 - flat;
          const dx = Math.max(30, (cx - x1) * 0.5);
          out += '<path d="M ' + x1 + ' ' + py + ' C ' + (x1 + dx) + ' ' + py + ', ' +
            (cx - dx) + ' ' + qy + ', ' + cx + ' ' + qy + '" class="as-wire" />';
          if (flat > 4) {
            out += multi ? drawCover(c.edge.sleeve, cx, x2, qy) : coverSingle(cx, x2, qy);
          }
          out += '<circle cx="' + x1 + '" cy="' + py + '" r="3.4" class="as-breakout" />';
        }

        /* Parça bilgisi: uzunluk + damar sayısı */
        const midX = (x1 + x2) / 2;
        const info = (c.edge.lengthMm || 0) + ' mm · ' + c.edge.wires.length + ' damar';
        const tw = info.length * 5.4 + 8;
        const ty = Math.abs(py - qy) < 0.5 ? py - 13 : qy - 13;
        out += '<rect x="' + (midX - tw / 2) + '" y="' + (ty - 9) + '" width="' + tw + '" height="12" class="as-dim-bg" />';
        out += '<text x="' + midX + '" y="' + ty + '" text-anchor="middle" class="as-seg-text">' + esc(info) + '</text>';
      });
    });

    /* --- Varlıklar, etiketler, balonlar --- */
    const leaves = [];
    tree.order.forEach((k) => {
      const gm = geom[k];
      out += gm.svg;
      const isRoot = k === tree.rootKey;
      const isLeaf = !(tree.children[k] || []).length;
      const yy = lay.y[k];

      const no = ctx.balloonNo++;
      ctx.labels.push({
        no,
        text: gm.refDes + ' — ' + gm.desc +
          (kindOf(k) === 'connector' ? '  (' + HSchema.signalPins(entityOf(state, k)).length + ' pin)' : '')
      });

      if (isRoot) {
        const lbl = labelBox(xs.x[k] + 92, yy - 62, gm.refDes + '\n' + gm.desc);
        out += lbl.svg;
        out += '<line x1="' + (xs.x[k] + 92) + '" y1="' + (yy - 62 + lbl.h / 2) + '" x2="' + (gm.exitX + 14) + '" y2="' + (yy - 11) + '" class="as-leader" />';
        out += balloon(xs.x[k] + 92, yy - 62 - lbl.h / 2 - 18, no, { x: xs.x[k] + 92, y: yy - 62 - lbl.h / 2 });
      } else if (isLeaf) {
        out += '<text x="' + (gm.faceX + 10) + '" y="' + (yy + 4) + '" class="as-conn-ref">' + esc(gm.refDes) + '</text>';
        out += '<text x="' + (gm.faceX + 10) + '" y="' + (yy + 16) + '" class="as-note">' + esc(gm.desc) + '</text>';
        out += balloon(gm.faceX + 22, yy - 24, no, { x: gm.faceX + 14, y: yy - 8 });
        leaves.push({ key: k, faceX: gm.faceX, y: yy, refDes: gm.refDes, cum: xs.cum[k] || 0 });
      } else {
        /* Hat üstü varlık: dallanma noktası, splice, diyot … */
        out += '<text x="' + xs.x[k] + '" y="' + (yy - 20) + '" text-anchor="middle" class="as-conn-ref-sm">' + esc(gm.refDes) + '</text>';
        out += balloon(xs.x[k], yy + 34, no, { x: xs.x[k], y: yy + 14 });
      }
    });

    /* --- Ağaç dışı kalan hatlar (çevrim) ---
     * Demet topolojisi her zaman ağaç değildir; ortak bir noktada birleşen
     * dallar çevrim oluşturur. Bu hatlar atlanmaz: içerik altında ayrı
     * şeritlere dik açılı olarak çizilir. */
    let routeY = baseY + lay.down + LANE * 0.55 + 30;
    tree.extra.forEach((eid) => {
      const e = g.edges[eid];
      const ax = xs.x[e.a], ay = lay.y[e.a];
      const bx = xs.x[e.b], by = lay.y[e.b];
      const sgn = bx >= ax ? 1 : -1;
      const r = 9;

      out += '<path d="M ' + ax + ' ' + ay +
        ' L ' + ax + ' ' + (routeY - r) +
        ' Q ' + ax + ' ' + routeY + ' ' + (ax + sgn * r) + ' ' + routeY +
        ' L ' + (bx - sgn * r) + ' ' + routeY +
        ' Q ' + bx + ' ' + routeY + ' ' + bx + ' ' + (routeY - r) +
        ' L ' + bx + ' ' + by + '" class="as-wire" />';
      out += '<circle cx="' + ax + '" cy="' + ay + '" r="3.4" class="as-breakout" />';
      out += '<circle cx="' + bx + '" cy="' + by + '" r="3.4" class="as-breakout" />';

      const midX = (ax + bx) / 2;
      const info = (e.lengthMm || 0) + ' mm · ' + e.wires.length + ' damar';
      const tw = info.length * 5.4 + 8;
      out += '<rect x="' + (midX - tw / 2) + '" y="' + (routeY - 9) + '" width="' + tw + '" height="12" class="as-dim-bg" />';
      out += '<text x="' + midX + '" y="' + routeY + '" text-anchor="middle" class="as-seg-text">' + esc(info) + '</text>';

      routeY += 34;
    });

    /* --- Kökten uçlara toplam uzunluk ölçüleri --- */
    const rootFace = geom[tree.rootKey].faceX;
    let dimY = routeY + 26;
    leaves.sort((a, b) => a.cum - b.cum);
    leaves.forEach((lf) => {
      out += dimLine(rootFace, lf.faceX, dimY, lf.cum + ' mm', null, lf.y);
      dimY += 32;
    });

    /* En sağdaki içerik: uç yüzü + referans/açıklama metni için pay */
    let maxX = 0;
    tree.order.forEach((k) => {
      const isLeaf = !(tree.children[k] || []).length;
      const gm = geom[k];
      const textPad = isLeaf ? Math.max(110, (gm.desc || '').length * 5.4 + 40) : 30;
      maxX = Math.max(maxX, gm.faceX + textPad);
    });

    return { svg: out, top: baseY - lay.up - LANE * 0.6, bottom: dimY, maxX, leaves };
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
    let cursorY = 260;
    let minTop = Infinity, maxBottom = -Infinity, maxRight = 0;
    let treeIndex = 0;

    /* Bağlı bileşenler: her biri ayrı bir demet olarak çizilir. */
    let remaining = g.nodes.slice();
    while (remaining.some((k) => !visited[k])) {
      const pool = remaining.filter((k) => !visited[k]);
      const rootKey = pickRoot(state, g, pool);
      const tree = buildTree(g, rootKey, visited);

      if (treeIndex > 0) {
        out += '<text x="' + (ROOT_X - 20) + '" y="' + (cursorY - 70) + '" class="as-section">' +
          'AYRI DEMET ' + (treeIndex + 1) + '</text>';
        warnings.push('Proje birbirine bağlı olmayan ' + (treeIndex + 1) +
          ' ayrı demet içeriyor; her biri çizimde ayrı olarak gösterilmiştir.');
      }

      const res = drawTree(state, g, tree, cursorY, ctx);
      out += res.svg;
      minTop = Math.min(minTop, res.top);
      maxBottom = Math.max(maxBottom, res.bottom);
      maxRight = Math.max(maxRight, res.maxX || 0);
      cursorY = res.bottom + TREE_GAP;
      treeIndex++;

      /* Çevrim oluşturan hatlar çizilir; yalnızca bilgi amaçlı listelenir. */
      if (tree.extra.length) {
        const names = tree.extra.map((eid) => {
          const e = g.edges[eid];
          const ea = entityOf(state, e.a), eb = entityOf(state, e.b);
          return (ea ? ea.refDes : '?') + '↔' + (eb ? eb.refDes : '?');
        });
        warnings.push('Demet, ana dal yapısının dışında ' + tree.extra.length +
          ' bağlantı içeriyor (' + names.join(', ') + '). Bunlar çizimin altında ayrı ' +
          'şeritlere dik açılı hatlar olarak gösterilmiştir.');
      }
    }

    /* --- Ekran uyarısı --- */
    let noteY = maxBottom + 26;
    if (state.wires.some((w) => w.shielded)) {
      out += '<path d="M ' + (ROOT_X - 10) + ' ' + (noteY - 9) + ' L ' + (ROOT_X + 1) + ' ' + (noteY + 3) +
        ' L ' + (ROOT_X - 21) + ' ' + (noteY + 3) + ' Z" class="as-warn" />';
      out += '<text x="' + (ROOT_X - 10) + '" y="' + (noteY + 1) + '" text-anchor="middle" class="as-warn-text">!</text>';
      out += '<text x="' + (ROOT_X + 12) + '" y="' + (noteY + 2) + '" class="as-note">' +
        'Ekranlı kablolarda ekran, belirtilen topraklama noktasına / backshell EMI bandına sonlandırılacaktır.</text>';
      noteY += 20;
    }

    const top = Math.min(minTop, 60) - 46;
    const height = (noteY + 24) - top;
    /* Tuval genisligi icerige gore daraltilir; cizim panelde ve PDF'te buyur. */
    const vbW = Math.max(760, Math.min(1700, maxRight + 40));
    out = '<text x="' + (vbW / 2) + '" y="' + (top + 28) + '" text-anchor="middle" class="as-title">' +
      'HARNESS MONTAJ ÇİZİMİ / HARNESS ASSEMBLY DRAWING</text>' + out;

    return {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ' + top + ' ' + vbW + ' ' + height +
        '" class="as-svg" preserveAspectRatio="xMidYMid meet">' + out + '</svg>',
      labels: ctx.labels,
      warnings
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
    '.as-section { font-size: 11px; font-weight: 700; fill: #14202c; letter-spacing: 0.6px; }',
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
    '.as-conn-ref { font-size: 14px; font-weight: 700; fill: #14202c; }',
    '.as-conn-ref-sm { font-size: 11.5px; font-weight: 700; fill: #14202c; }',
    '.as-label-box { fill: #ffffff; stroke: #14202c; stroke-width: 1; }',
    '.as-label-text { font-size: 10.5px; fill: #14202c; }',
    '.as-leader { stroke: #b93a3a; stroke-width: 1; fill: none; }',
    '.as-balloon { fill: #ffffff; stroke: #b93a3a; stroke-width: 1.4; }',
    '.as-balloon-text { font-size: 12px; font-weight: 700; fill: #b93a3a; }',
    '.as-dim { stroke: #14202c; stroke-width: 0.9; }',
    '.as-dim-arrow { fill: #14202c; }',
    '.as-ext { stroke: #8a97a3; stroke-width: 0.7; stroke-dasharray: 3 2; }',
    '.as-dim-bg { fill: #ffffff; }',
    '.as-dim-text { font-size: 12px; fill: #14202c; font-weight: 600; }',
    '.as-seg-text { font-size: 9px; fill: #46566a; }',
    '.as-acc-note { font-size: 10px; fill: #1e7a3a; }',
    '.as-note { font-size: 10px; fill: #46566a; }',
    '.as-warn { fill: #ffffff; stroke: #14202c; stroke-width: 1.2; }',
    '.as-warn-text { font-size: 9px; fill: #14202c; font-weight: 700; }',
    '.as-empty { font-size: 13px; fill: #8a97a3; }',
    '.as-guide-frame { fill: none; stroke: #14202c; stroke-width: 1.2; }',
    '.as-guide-title { font-size: 15px; font-weight: 700; fill: #14202c; text-decoration: underline; }',
    '.as-guide-text { font-size: 12.5px; fill: #14202c; letter-spacing: 0.3px; }',
    '.as-guide-dot { fill: #ffffff; stroke: #b93a3a; stroke-width: 1.2; }'
  ].join('\n');

  window.HAssembly = {
    build, buildCoveringGuide, CSS, COVERS, drawCover,
    buildGraph, buildTree, layoutTree, layoutX, pickRoot
  };
})();

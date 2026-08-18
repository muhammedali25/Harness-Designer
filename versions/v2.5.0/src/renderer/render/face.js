/* Harness Designer - Konektör Yüz (Face) Diyagramı
 *
 * Konektörün kavite yerleşimini gerçek insert geometrisiyle çizer.
 *
 * ÇİZİM İLKESİ (MIL-STD-1560 insert düzeni sayfalarındaki gösterim)
 *   - Kavite = numarası İÇİNE yazılan daire. Numaranın üstünü kapatan hiçbir
 *     işaret konmaz; cinsiyet, kavite çemberinin biçimiyle belirtilir:
 *       pim (erkek)  : tek, kalın çemberli kavite
 *       soket (dişi) : içte ince ikinci çember (yuva ağzı)
 *   - Dielektrik (insert) yüzeyi kavite desenini sarar; kabuk cidarı ve
 *     kavrama tırtılı ayrı çizilir. Böylece gövde ile insert ayırt edilir.
 *   - Anahtarlama, kabuğa açılmış kama yuvası (keyway) çentiği olarak çizilir.
 *
 * GÖRÜNÜŞ YÖNÜ
 *   mating (kontakt tarafı) : eşleşme yüzünden bakış
 *   rear   (lehim tarafı)   : kablo tarafından bakış — yatay AYNA
 *   Pin numaraları değişmez; hangi taraftan bakıldığı çizime yazılır.
 */
(function () {
  const CR = 13;          // kavite yarıçapı
  const PITCH = 32;       // kavite adımı (altıgen kafes)
  const INSERT_PAD = 10;  // dielektrik kenarı ile kavite arası
  const WALL = 9;         // kabuk cidar kalınlığı
  const KNURL = 7;        // kavrama tırtılı bandı

  const LAYOUTS = [
    { id: 'circular', tr: 'Dairesel (MIL / Circular)' },
    { id: 'dsub', tr: 'D-Sub — 2 Sıra' },
    { id: 'dsub3', tr: 'D-Sub HD — 3 Sıra' },
    { id: 'microd', tr: 'Micro-D — 2 Sıra' },
    { id: 'grid', tr: 'Dikdörtgen Izgara' },
    { id: 'coax', tr: 'Koaksiyel (Tek Kontak)' }
  ];

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  const n1 = (v) => Number(v).toFixed(1);

  /* ================= Kavite konumları ================= */

  /* Altıgen kafes: merkeze en yakın n nokta.
   * Gerçek dairesel insert düzenlerinin yapısı budur (1, 7, 19, 37 …). */
  function hexPositions(n) {
    if (n <= 0) return [];
    if (n === 1) return [{ x: 0, y: 0 }];
    const pts = [];
    const R = Math.ceil(Math.sqrt(n)) + 2;
    for (let q = -R; q <= R; q++) {
      for (let r = -R; r <= R; r++) {
        const x = PITCH * (q + r / 2);
        const y = PITCH * r * (Math.sqrt(3) / 2);
        pts.push({ x, y, d: Math.hypot(x, y) });
      }
    }
    pts.sort((a, b) => (a.d - b.d) || (angleOf(a) - angleOf(b)));
    return pts.slice(0, n).map((p) => ({ x: p.x, y: p.y }));
  }

  /* 12 yönünden başlayarak saat yönünde açı (0 … 2π) */
  function angleOf(p) {
    let a = Math.atan2(p.x, -p.y);
    if (a < 0) a += Math.PI * 2;
    return a;
  }

  /* Halka (merkezden uzaklık) ve açıya göre numaralandırma sırası. */
  function ringOrder(points, dir) {
    const idx = points.map((p, i) => ({ i, d: Math.hypot(p.x, p.y), a: angleOf(p) }));
    idx.forEach((o) => { o.ring = Math.round(o.d / (PITCH * 0.87)); });
    idx.sort((a, b) => {
      if (a.ring !== b.ring) return a.ring - b.ring;
      const aa = dir < 0 ? (Math.PI * 2 - a.a) : a.a;
      const bb = dir < 0 ? (Math.PI * 2 - b.a) : b.a;
      return aa - bb;
    });
    return idx.map((o) => o.i);
  }

  /* Kaydırmalı sıralar (D-Sub ailesi) */
  function rowPositions(n, rows, pitch, rowGap) {
    const counts = [];
    let left = n;
    for (let r = 0; r < rows; r++) {
      const c = Math.ceil(left / (rows - r));
      counts.push(c);
      left -= c;
    }
    const pts = [];
    let maxW = 0;
    counts.forEach((c, r) => {
      const w = (c - 1) * pitch;
      maxW = Math.max(maxW, w);
      const x0 = -w / 2;
      const y = (r - (rows - 1) / 2) * rowGap;
      for (let i = 0; i < c; i++) pts.push({ x: x0 + i * pitch, y });
    });
    return { pts, counts, maxW };
  }

  function gridPositions(n, cols, pitch) {
    const c = Math.max(1, cols || Math.ceil(n / 2));
    const rows = Math.ceil(n / c);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / c);
      const col = i % c;
      pts.push({ x: (col - (c - 1) / 2) * pitch, y: (r - (rows - 1) / 2) * pitch });
    }
    return { pts, rows, cols: c };
  }

  /* ================= Kabuk geometrileri ================= */

  /* Dairesel MIL kabuğu: kavrama tırtılı + cidar + dielektrik yüzey + kama yuvaları */
  function circularShell(insertR, keying, mount) {
    const wallR = insertR + WALL;
    const outerR = wallR + KNURL;
    let s = '';

    /* Kavrama somunu / kabuk dış çemberi */
    s += '<circle cx="0" cy="0" r="' + n1(outerR) + '" class="fc-shell-outer" />';
    /* Tırtıl çentikleri */
    const teeth = Math.max(28, Math.round(outerR / 4));
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const c = Math.cos(a), sn = Math.sin(a);
      s += '<line x1="' + n1(c * wallR) + '" y1="' + n1(sn * wallR) +
        '" x2="' + n1(c * outerR) + '" y2="' + n1(sn * outerR) + '" class="fc-knurl" />';
    }
    /* Cidar iç çemberi */
    s += '<circle cx="0" cy="0" r="' + n1(wallR) + '" class="fc-shell-wall" />';
    /* Dielektrik (insert) yüzeyi */
    s += '<circle cx="0" cy="0" r="' + n1(insertR) + '" class="fc-insert" />';

    /* Kama yuvaları: ana kama üstte, yardımcı kamalar anahtarlama harfine göre.
     * Yuvalar cidara açılmış çentiklerdir; kabuk dışına taşmaz. */
    const KEY_SETS = {
      N: [0, 100, 145, 215, 260],
      A: [0, 95, 150, 210, 265],
      B: [0, 90, 155, 205, 270],
      C: [0, 105, 140, 220, 255],
      D: [0, 110, 135, 225, 250],
      E: [0, 85, 160, 200, 275]
    };
    const angles = KEY_SETS[String(keying || 'N').toUpperCase()] || KEY_SETS.N;
    angles.forEach((deg, i) => {
      const master = i === 0;
      const half = (master ? 7 : 5) * Math.PI / 180;
      const a = (deg - 90) * Math.PI / 180;
      const rOut = wallR + 1;
      const rIn = insertR + 1.5;
      const p = (ang, r) => n1(Math.cos(ang) * r) + ' ' + n1(Math.sin(ang) * r);
      s += '<path d="M ' + p(a - half, rIn) + ' L ' + p(a - half, rOut) +
        ' L ' + p(a + half, rOut) + ' L ' + p(a + half, rIn) + ' Z" class="fc-keyway' +
        (master ? ' master' : '') + '" />';
    });

    /* Panel montajı ise flanş delikleri */
    if (mount === 'receptacle') {
      [45, 135, 225, 315].forEach((deg) => {
        const a = deg * Math.PI / 180;
        const r = outerR + 11;
        s += '<circle cx="' + n1(Math.cos(a) * r) + '" cy="' + n1(Math.sin(a) * r) + '" r="4.6" class="fc-flange-hole" />';
      });
      s += '<rect x="' + n1(-outerR - 17) + '" y="' + n1(-outerR - 17) + '" width="' + n1((outerR + 17) * 2) +
        '" height="' + n1((outerR + 17) * 2) + '" rx="7" class="fc-flange" />';
    }
    return { svg: s, outerR: mount === 'receptacle' ? outerR + 17 : outerR, wallR, insertR };
  }

  /* D biçimli kabuk (D-Sub / Micro-D): kilit vidası kulakları ile */
  function dShell(w, h, screws) {
    const hw = w / 2, hh = h / 2;
    const c = Math.min(11, hh * 0.55);
    let s = '';
    /* Dış kabuk */
    s += '<path d="M ' + n1(-hw + c) + ' ' + n1(-hh) + ' L ' + n1(hw - c) + ' ' + n1(-hh) +
      ' L ' + n1(hw) + ' ' + n1(hh) + ' L ' + n1(-hw) + ' ' + n1(hh) + ' Z" class="fc-shell-outer" />';
    /* İç dielektrik, kabuktan içeri girintili */
    const iw = hw - 7, ih = hh - 6, ic = c * 0.7;
    s += '<path d="M ' + n1(-iw + ic) + ' ' + n1(-ih) + ' L ' + n1(iw - ic) + ' ' + n1(-ih) +
      ' L ' + n1(iw) + ' ' + n1(ih) + ' L ' + n1(-iw) + ' ' + n1(ih) + ' Z" class="fc-insert" />';
    /* Kilit vidası kulakları */
    if (screws !== false) {
      const sx = hw + 16;
      [-sx, sx].forEach((x) => {
        s += '<circle cx="' + n1(x) + '" cy="0" r="8.5" class="fc-shell-outer" />';
        s += '<circle cx="' + n1(x) + '" cy="0" r="4" class="fc-flange-hole" />';
      });
    }
    return { svg: s, outerR: hw + (screws !== false ? 26 : 8), w, h };
  }

  /* Dikdörtgen gövde (Molex / Deutsch / header): kilit dili ile */
  function rectShell(w, h) {
    const hw = w / 2, hh = h / 2;
    let s = '<rect x="' + n1(-hw) + '" y="' + n1(-hh) + '" width="' + n1(w) + '" height="' + n1(h) +
      '" rx="6" class="fc-shell-outer" />';
    s += '<rect x="' + n1(-hw + 6) + '" y="' + n1(-hh + 6) + '" width="' + n1(w - 12) + '" height="' + n1(h - 12) +
      '" rx="3" class="fc-insert" />';
    /* Üstte kilit dili */
    s += '<path d="M ' + n1(-w * 0.16) + ' ' + n1(-hh) + ' L ' + n1(-w * 0.16) + ' ' + n1(-hh - 9) +
      ' L ' + n1(w * 0.16) + ' ' + n1(-hh - 9) + ' L ' + n1(w * 0.16) + ' ' + n1(-hh) + '" class="fc-latch" />';
    return { svg: s, outerR: hw + 6, w, h: h + 9 };
  }

  /* Koaksiyel: dış iletken + dielektrik + merkez kontak */
  function coaxShell(insertR) {
    const wallR = insertR + WALL;
    const outerR = wallR + KNURL;
    let s = '<circle cx="0" cy="0" r="' + n1(outerR) + '" class="fc-shell-outer" />';
    const teeth = 26;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      s += '<line x1="' + n1(Math.cos(a) * wallR) + '" y1="' + n1(Math.sin(a) * wallR) +
        '" x2="' + n1(Math.cos(a) * outerR) + '" y2="' + n1(Math.sin(a) * outerR) + '" class="fc-knurl" />';
    }
    s += '<circle cx="0" cy="0" r="' + n1(wallR) + '" class="fc-shell-wall" />';
    s += '<circle cx="0" cy="0" r="' + n1(insertR) + '" class="fc-insert" />';
    return { svg: s, outerR, wallR, insertR };
  }

  /* ================= Yerleşim hesabı ================= */

  function computeLayout(conn) {
    const pins = HSchema.signalPins(conn);
    const n = pins.length;
    const layout = conn.faceLayout || 'circular';
    const order = (conn.numbering && conn.numbering.order) || 'row';
    const mount = conn.mountType;

    if (layout === 'coax' || n === 1) {
      const cr = CR * 1.15;
      const insertR = cr + INSERT_PAD + 4;
      const shell = coaxShell(insertR);
      return {
        items: [{ pin: pins[0], x: 0, y: 0 }], cr,
        shellSvg: shell.svg, outerR: shell.outerR,
        w: shell.outerR * 2 + 24, h: shell.outerR * 2 + 24, kind: 'circular'
      };
    }

    if (layout === 'dsub' || layout === 'dsub3' || layout === 'microd') {
      const rows = layout === 'dsub3' ? 3 : 2;
      const pitch = layout === 'microd' ? 25 : 32;
      const rowGap = layout === 'microd' ? 24 : 30;
      const cr = layout === 'microd' ? 9.5 : CR;
      const res = rowPositions(n, rows, pitch, rowGap);
      const w = res.maxW + cr * 2 + 26;
      const h = (rows - 1) * rowGap + cr * 2 + 22;
      const shell = dShell(w, h, layout !== 'microd');
      return {
        items: res.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y })), cr,
        shellSvg: shell.svg, outerR: shell.outerR,
        w: shell.outerR * 2 + 24, h: h + 34, kind: 'dsub'
      };
    }

    if (layout === 'grid') {
      const cols = Math.ceil(n / (n > 6 ? 2 : 1));
      const res = gridPositions(n, cols, PITCH);
      const w = (res.cols - 1) * PITCH + CR * 2 + 24;
      const h = (res.rows - 1) * PITCH + CR * 2 + 24;
      const shell = rectShell(w, h);
      let items = res.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y }));
      if (order === 'zigzag') items = applyZigzagGrid(items, res.cols);
      return {
        items, cr: CR, shellSvg: shell.svg, outerR: shell.outerR,
        w: w + 24, h: shell.h + 26, kind: 'grid'
      };
    }

    /* circular */
    const pts = hexPositions(n);
    const dir = order === 'ring-ccw' ? -1 : 1;
    const seq = ringOrder(pts, dir);
    const items = seq.map((ptIdx, i) => ({ pin: pins[i], x: pts[ptIdx].x, y: pts[ptIdx].y }));
    /* Dielektrik yüzeyi kavite desenini sarar — büyük boş halka bırakmaz. */
    const maxDist = Math.max.apply(null, pts.map((p) => Math.hypot(p.x, p.y)));
    const insertR = maxDist + CR + INSERT_PAD;
    const shell = circularShell(insertR, conn.shell.keying, mount);
    return {
      items, cr: CR, shellSvg: shell.svg, outerR: shell.outerR, insertR,
      w: shell.outerR * 2 + 24, h: shell.outerR * 2 + 24, kind: 'circular'
    };
  }

  function applyZigzagGrid(items, cols) {
    const rows = Math.ceil(items.length / cols);
    if (rows !== 2) return items.slice();
    const positions = items.map((it) => ({ x: it.x, y: it.y }));
    const pins = items.map((it) => it.pin);
    const res = [];
    for (let i = 0; i < pins.length; i++) {
      const col = Math.floor(i / 2);
      const row = i % 2;
      const pi = row * cols + col;
      res.push({ pin: pins[i], x: positions[pi] ? positions[pi].x : 0, y: positions[pi] ? positions[pi].y : 0 });
    }
    return res;
  }

  /* ================= Kavite çizimi ================= */

  function contactState(state, conn, pin) {
    if (!state) return 'unknown';
    return HSchema.wiresAtPin(state, 'connector', conn.id, pin.id).length ? 'used' : 'free';
  }

  /* Kavite: numarası içine yazılan daire.
   * Numaranın üstünü kapatacak hiçbir işaret çizilmez. */
  function drawCavity(x, y, cr, label, state, isSocket) {
    let s = '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(cr) +
      '" class="fc-contact fc-' + state + (isSocket ? ' fc-socket' : ' fc-pin') + '" />';
    /* Soket: yuva ağzını gösteren ince iç çember (numaranın dışında kalır) */
    if (isSocket) {
      s += '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(cr - 3.2) + '" class="fc-bore" />';
    }
    const len = String(label).length;
    const fs = len <= 1 ? cr * 0.98 : (len === 2 ? cr * 0.78 : cr * 0.6);
    s += '<text x="' + n1(x) + '" y="' + n1(y + fs * 0.35) + '" text-anchor="middle" class="fc-label" ' +
      'style="font-size:' + fs.toFixed(1) + 'px">' + esc(label) + '</text>';
    return s;
  }

  /* ================= SVG üretimi ================= */

  function buildSvg(conn, opts) {
    opts = opts || {};
    const view = opts.view || conn.faceView || 'mating';
    const L = computeLayout(conn);
    const cr = L.cr || CR;
    const mirror = view === 'rear' ? -1 : 1;

    const titleH = opts.title === false ? 8 : 32;
    const noteH = 40;
    const halfH = L.h / 2;

    let s = '';

    if (opts.title !== false) {
      s += '<text x="0" y="' + n1(-halfH - 11) + '" text-anchor="middle" class="fc-title">' +
        esc(conn.refDes + (conn.name ? ' — ' + conn.name : '')) + '</text>';
    }

    /* Kabuk — aynalamadan etkilenir (kama yuvası konumu yön bilgisidir) */
    s += '<g transform="scale(' + mirror + ',1)">' + L.shellSvg + '</g>';

    /* Kaviteler */
    L.items.forEach((it) => {
      if (!it.pin) return;
      const x = it.x * mirror;
      const st = contactState(opts.state, conn, it.pin);
      const isSocket = it.pin.contactType === 'socket' || conn.gender === 'socket';
      s += '<g class="fc-cav" data-pin="' + esc(it.pin.id) + '">';
      s += drawCavity(x, it.y, cr, it.pin.num, st, isSocket);
      s += '<title>' + esc('Kavite ' + it.pin.num + (it.pin.signal ? ' — ' + it.pin.signal : '') +
        (it.pin.contactSize ? '  ·  kontak ' + it.pin.contactSize : '') +
        (st === 'used' ? '  ·  bağlı' : '  ·  boş')) + '</title>';
      s += '</g>';
    });

    /* Gövde (shell) etiketi — kabuk cidarına oturur, havada durmaz */
    if (conn.shell.present) {
      const shellPin = HSchema.shellPin(conn);
      const used = shellPin && opts.state
        ? HSchema.wiresAtPin(opts.state, 'connector', conn.id, shellPin.id).length > 0 : false;
      const a = 45 * Math.PI / 180;
      const rr = (L.kind === 'circular' ? (L.outerR - KNURL / 2 - 1) : L.outerR - 4);
      const bx = mirror * Math.cos(a) * rr;
      const by = Math.sin(a) * rr;
      s += '<g class="fc-cav" data-pin="' + (shellPin ? esc(shellPin.id) : '') + '">';
      s += '<line x1="' + n1(bx) + '" y1="' + n1(by) + '" x2="' + n1(bx + mirror * 22) + '" y2="' + n1(by + 20) + '" class="fc-shell-leader" />';
      s += '<circle cx="' + n1(bx + mirror * 22) + '" cy="' + n1(by + 20) + '" r="10" class="fc-shell-tag' + (used ? ' used' : '') + '" />';
      s += '<text x="' + n1(bx + mirror * 22) + '" y="' + n1(by + 23.4) + '" text-anchor="middle" class="fc-shell-tag-text">SH</text>';
      s += '<title>' + esc('Gövde / ekran bağlantısı' + (used ? ' (bağlı)' : ' (boş)')) + '</title>';
      s += '</g>';
    }

    /* Görünüş yönü — çizimin anlamı buna bağlı */
    const noteText = view === 'rear'
      ? 'LEHİM TARAFINDAN GÖRÜNÜŞ (REAR) — AYNA'
      : 'KONTAKT TARAFINDAN GÖRÜNÜŞ (MATING)';
    s += '<text x="0" y="' + n1(halfH + 18) + '" text-anchor="middle" class="fc-view-note">' + noteText + '</text>';

    const sub = [];
    sub.push(HSchema.signalPins(conn).length + ' kavite');
    if (conn.shell.size) sub.push('gövde ' + conn.shell.size);
    if (conn.shell.present && conn.shell.keying) sub.push('kama ' + conn.shell.keying);
    sub.push(HSchema.labelOf(HSchema.GENDERS, conn.gender));
    s += '<text x="0" y="' + n1(halfH + 32) + '" text-anchor="middle" class="fc-sub-note">' + esc(sub.join('  ·  ')) + '</text>';

    /* Görünüş notu uzun; tuval genişliği metni kırpmayacak kadar geniş tutulur. */
    const textW = Math.max(noteText.length * 6.6, sub.join('  ·  ').length * 5.4) + 24;
    const w = Math.max(L.w, textW);
    const h = L.h + titleH + noteH;
    const vbX = -w / 2, vbY = -halfH - titleH;

    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + n1(vbX) + ' ' + n1(vbY) + ' ' + n1(w) + ' ' + n1(h) +
      '" class="fc-svg" preserveAspectRatio="xMidYMid meet">' + s + '</svg>';
  }

  function buildAll(state, view) {
    return state.connectors.map((c) => ({
      conn: c,
      svg: buildSvg(c, { state, view: view || c.faceView })
    }));
  }

  const CSS = [
    '.fc-svg { width: 100%; height: 100%; display: block; }',
    '.fc-title { font-size: 15px; font-weight: 700; fill: #14202c; }',
    /* Kabuk */
    '.fc-shell-outer { fill: #dfe5ea; stroke: #14202c; stroke-width: 2; }',
    '.fc-shell-wall { fill: #f2f5f7; stroke: #14202c; stroke-width: 1.4; }',
    '.fc-knurl { stroke: #8b97a3; stroke-width: 1; }',
    '.fc-insert { fill: #fbf7ee; stroke: #14202c; stroke-width: 1.4; }',
    '.fc-keyway { fill: #ffffff; stroke: #14202c; stroke-width: 1.2; }',
    '.fc-keyway.master { fill: #d8dee4; }',
    '.fc-flange { fill: none; stroke: #14202c; stroke-width: 1.6; }',
    '.fc-flange-hole { fill: #ffffff; stroke: #14202c; stroke-width: 1.2; }',
    '.fc-latch { fill: #dfe5ea; stroke: #14202c; stroke-width: 1.4; }',
    /* Kaviteler */
    '.fc-contact { fill: #ffffff; stroke: #14202c; stroke-width: 1.7; }',
    '.fc-contact.fc-used { fill: #d5ead9; stroke: #1e7a3a; stroke-width: 2; }',
    '.fc-bore { fill: none; stroke: #6c7a88; stroke-width: 0.9; }',
    '.fc-used + .fc-bore, .fc-contact.fc-used ~ .fc-bore { stroke: #1e7a3a; }',
    '.fc-label { fill: #14202c; font-weight: 700; letter-spacing: -0.2px; }',
    /* Gövde etiketi */
    '.fc-shell-tag { fill: #ffffff; stroke: #1e7a3a; stroke-width: 1.7; }',
    '.fc-shell-tag.used { fill: #d5ead9; }',
    '.fc-shell-tag-text { font-size: 9px; font-weight: 700; fill: #1e7a3a; }',
    '.fc-shell-leader { stroke: #1e7a3a; stroke-width: 1.1; }',
    /* Notlar */
    '.fc-view-note { font-size: 10.5px; font-weight: 700; fill: #b93a3a; letter-spacing: 0.3px; }',
    '.fc-sub-note { font-size: 9.5px; fill: #5a6b7a; }',
    '.fc-cav { cursor: pointer; }',
    '.fc-cav:hover .fc-contact { stroke: #2f7fd8; stroke-width: 2.6; }',
    '.fc-cav.selected .fc-contact { stroke: #2f7fd8; stroke-width: 2.8; fill: #dbeafe; }'
  ].join('\n');

  window.HFace = {
    LAYOUTS, CR, PITCH, computeLayout, buildSvg, buildAll, CSS,
    hexPositions, ringOrder, rowPositions, gridPositions
  };
})();

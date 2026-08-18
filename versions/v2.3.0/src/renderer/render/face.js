/* Harness Designer - Konektör Yüz (Face) Diyagramı
 *
 * Konektörün kavite yerleşimini gerçek geometrisiyle çizer ve pin numaralarını
 * üzerine yazar.
 *
 * GÖRÜNÜŞ YÖNÜ — bu diyagramın en kritik noktası:
 *   mating (kontakt tarafı) : Konektöre karşıdan, eşleşme yüzeyinden bakış.
 *   rear   (lehim tarafı)   : Kablo/lehim tarafından bakış — yatay AYNA görüntüsü.
 *   Pin numaraları değişmez, yalnızca konumlar aynalanır. Çizimin üzerine
 *   hangi taraftan bakıldığı her zaman yazılır.
 *
 * YERLEŞİMLER
 *   circular  Altıgen kafes üzerinde, merkeze en yakın N kavite (MIL dairesel
 *             insert düzenlerinin yapısı: 1, 7, 19, 37 … merkezli altıgen sayılar).
 *   dsub      İki sıra, kaydırmalı, D biçimli kabuk.
 *   dsub3     Üç sıra yüksek yoğunluk (HD-15 gibi).
 *   microd    İki sıra, dar adım, D biçimli kabuk.
 *   grid      Dikdörtgen ızgara (Molex / Deutsch / header).
 *   coax      Tek merkez kontak + dış iletken halkası.
 */
(function () {
  const CR = 11;          // kontak yarıçapı
  const PITCH = 30;       // kavite adımı
  const PAD = 26;         // kabuk ile kontak arası boşluk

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

  /* ================= Kavite konumları ================= */

  /* Altıgen kafes: merkeze en yakın n nokta.
   * Gerçek dairesel insert düzenlerinin yapısı budur (merkez + halkalar). */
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
    /* Merkezden uzaklığa, eşitlikte açıya göre sırala */
    pts.sort((a, b) => (a.d - b.d) || (angleOf(a) - angleOf(b)));
    return pts.slice(0, n).map((p) => ({ x: p.x, y: p.y }));
  }

  /* 12 yönünden başlayarak saat yönünde açı (0 … 2π) */
  function angleOf(p) {
    let a = Math.atan2(p.x, -p.y);
    if (a < 0) a += Math.PI * 2;
    return a;
  }

  /* Halka (merkezden uzaklık) ve açıya göre numaralandırma sırası.
   * dir = +1 saat yönü, -1 saat yönünün tersi. */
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

  /* Kaydırmalı iki/üç sıra (D-Sub ailesi) */
  function rowPositions(n, rows, pitch, rowGap) {
    const counts = [];
    let left = n;
    for (let r = 0; r < rows; r++) {
      const c = Math.ceil(left / (rows - r));
      counts.push(c);
      left -= c;
    }
    const pts = [];
    const maxW = Math.max.apply(null, counts.map((c, r) => (c - 1) * pitch));
    counts.forEach((c, r) => {
      const w = (c - 1) * pitch;
      const x0 = -w / 2;
      const y = (r - (rows - 1) / 2) * rowGap;
      for (let i = 0; i < c; i++) pts.push({ x: x0 + i * pitch, y });
    });
    return { pts, counts, maxW };
  }

  /* Dikdörtgen ızgara */
  function gridPositions(n, cols, pitch) {
    const c = Math.max(1, cols || Math.ceil(n / 2));
    const rows = Math.ceil(n / c);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / c);
      const col = i % c;
      pts.push({
        x: (col - (c - 1) / 2) * pitch,
        y: (r - (rows - 1) / 2) * pitch
      });
    }
    return { pts, rows, cols: c };
  }

  /* ================= Yerleşim hesabı ================= */

  /* Konektör için kavite konumlarını ve kabuk çerçevesini üretir.
   * Dönüş: { items:[{pin,x,y}], shell:'<svg…>', w, h, keyAngle } */
  function computeLayout(conn) {
    const pins = HSchema.signalPins(conn);
    const n = pins.length;
    const layout = conn.faceLayout || 'circular';
    const order = (conn.numbering && conn.numbering.order) || 'row';

    if (layout === 'coax' || n === 1) {
      return {
        items: [{ pin: pins[0], x: 0, y: 0 }],
        shellPath: circleShell(CR + PAD),
        outerR: CR + PAD,
        w: (CR + PAD) * 2 + 20, h: (CR + PAD) * 2 + 20,
        kind: 'circular'
      };
    }

    if (layout === 'dsub' || layout === 'dsub3' || layout === 'microd') {
      const rows = layout === 'dsub3' ? 3 : 2;
      const pitch = layout === 'microd' ? 24 : 30;
      const rowGap = layout === 'microd' ? 22 : 28;
      const cr = layout === 'microd' ? 8.5 : CR;
      const res = rowPositions(n, rows, pitch, rowGap);
      const w = res.maxW + cr * 2 + PAD * 2;
      const h = (rows - 1) * rowGap + cr * 2 + PAD * 1.5;
      return {
        items: res.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y })),
        shellPath: dShell(w, h),
        cr, w: w + 20, h: h + 20, kind: 'dsub'
      };
    }

    if (layout === 'grid') {
      const cols = Math.ceil(n / (n > 6 ? 2 : 1));
      const res = gridPositions(n, cols, PITCH);
      const w = (res.cols - 1) * PITCH + CR * 2 + PAD;
      const h = (res.rows - 1) * PITCH + CR * 2 + PAD;
      let items = res.pts.map((p, i) => ({ pin: pins[i], x: p.x, y: p.y }));
      if (order === 'zigzag') items = applyZigzagGrid(items, res.cols);
      return { items, shellPath: rectShell(w, h), cr: CR, w: w + 20, h: h + 20, kind: 'grid' };
    }

    /* circular */
    const pts = hexPositions(n);
    const dir = order === 'ring-ccw' ? -1 : 1;
    const seq = ringOrder(pts, dir);
    const items = seq.map((ptIdx, i) => ({ pin: pins[i], x: pts[ptIdx].x, y: pts[ptIdx].y }));
    const outerR = Math.max.apply(null, pts.map((p) => Math.hypot(p.x, p.y))) + CR + PAD * 0.7;
    return {
      items, shellPath: circleShell(outerR), outerR,
      cr: CR, w: outerR * 2 + 20, h: outerR * 2 + 20, kind: 'circular'
    };
  }

  /* Zikzak / IDC: 1-2 karşılıklı, 3-4 karşılıklı … */
  function applyZigzagGrid(items, cols) {
    const out = items.slice();
    const rows = Math.ceil(items.length / cols);
    if (rows !== 2) return out;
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

  /* ================= Kabuk çizimleri ================= */

  function circleShell(r) {
    return '<circle cx="0" cy="0" r="' + r.toFixed(1) + '" class="fc-shell" />' +
      '<circle cx="0" cy="0" r="' + (r - 6).toFixed(1) + '" class="fc-shell-inner" />';
  }

  function dShell(w, h) {
    const hw = w / 2, hh = h / 2, c = Math.min(10, hh * 0.5);
    return '<path d="M ' + (-hw + c) + ' ' + (-hh) +
      ' L ' + (hw - c) + ' ' + (-hh) +
      ' L ' + hw + ' ' + hh +
      ' L ' + (-hw) + ' ' + hh + ' Z" class="fc-shell" />';
  }

  function rectShell(w, h) {
    const hw = w / 2, hh = h / 2;
    return '<rect x="' + (-hw) + '" y="' + (-hh) + '" width="' + w + '" height="' + h + '" rx="6" class="fc-shell" />' +
      '<path d="M ' + (-hw + 8) + ' ' + (-hh) + ' L ' + (-hw + 8) + ' ' + (-hh - 7) +
      ' L ' + (hw - 8) + ' ' + (-hh - 7) + ' L ' + (hw - 8) + ' ' + (-hh) + '" class="fc-shell" />';
  }

  /* Anahtarlama (keyway) işareti — dairesel kabuklarda kutup göstergesi */
  function keyMarker(outerR, keying) {
    /* Keying harfi kavite konumunu belirler; N standart konum sayılır. */
    const map = { N: 0, A: 40, B: 80, C: 140, D: 220, E: 300 };
    const deg = map[String(keying || 'N').toUpperCase()] != null ? map[String(keying || 'N').toUpperCase()] : 0;
    const rad = (deg - 90) * Math.PI / 180;
    const x = Math.cos(rad) * (outerR - 3);
    const y = Math.sin(rad) * (outerR - 3);
    const nx = Math.cos(rad) * (outerR - 13);
    const ny = Math.sin(rad) * (outerR - 13);
    return '<path d="M ' + nx.toFixed(1) + ' ' + ny.toFixed(1) + ' L ' + x.toFixed(1) + ' ' + y.toFixed(1) +
      '" class="fc-key" />' +
      '<circle cx="' + nx.toFixed(1) + '" cy="' + ny.toFixed(1) + '" r="3.6" class="fc-key-dot" />';
  }

  /* ================= Kontak durumu ================= */

  function contactState(state, conn, pin) {
    if (!state) return 'unknown';
    return HSchema.wiresAtPin(state, 'connector', conn.id, pin.id).length ? 'used' : 'free';
  }

  /* ================= SVG üretimi ================= */

  /* opts: { state, view, interactive, title, scale } */
  function buildSvg(conn, opts) {
    opts = opts || {};
    const view = opts.view || conn.faceView || 'mating';
    const L = computeLayout(conn);
    const cr = L.cr || CR;
    const mirror = view === 'rear' ? -1 : 1;

    const titleH = 30;
    const noteH = 34;
    const w = Math.max(L.w, 200);
    const h = L.h + titleH + noteH;

    let s = '';

    /* Başlık */
    const title = opts.title !== false
      ? (conn.refDes + (conn.name ? ' — ' + conn.name : ''))
      : null;
    if (title) {
      s += '<text x="0" y="' + (-L.h / 2 - 10) + '" text-anchor="middle" class="fc-title">' + esc(title) + '</text>';
    }

    /* Kabuk (aynalamadan etkilenir) */
    s += '<g transform="scale(' + mirror + ',1)">' + L.shellPath;
    if (L.kind === 'circular' && conn.shell.present && L.outerR) {
      s += keyMarker(L.outerR, conn.shell.keying);
    }
    s += '</g>';

    /* Kontaklar */
    L.items.forEach((it) => {
      if (!it.pin) return;
      const x = it.x * mirror;
      const st = contactState(opts.state, conn, it.pin);
      const isSocket = it.pin.contactType === 'socket' || conn.gender === 'socket';
      const cls = 'fc-contact fc-' + st + (isSocket ? ' fc-socket' : ' fc-pin');

      s += '<g class="fc-cav" data-pin="' + esc(it.pin.id) + '">';
      s += '<circle cx="' + x.toFixed(1) + '" cy="' + it.y.toFixed(1) + '" r="' + cr + '" class="' + cls + '" />';
      /* Pim: içi dolu küçük daire · Soket: içi boş halka */
      if (isSocket) {
        s += '<circle cx="' + x.toFixed(1) + '" cy="' + it.y.toFixed(1) + '" r="' + (cr * 0.45).toFixed(1) + '" class="fc-socket-hole" />';
      } else {
        s += '<circle cx="' + x.toFixed(1) + '" cy="' + it.y.toFixed(1) + '" r="' + (cr * 0.26).toFixed(1) + '" class="fc-pin-dot" />';
      }
      /* Etiket */
      const fs = String(it.pin.num).length > 2 ? cr * 0.66 : cr * 0.86;
      s += '<text x="' + x.toFixed(1) + '" y="' + (it.y + fs * 0.36).toFixed(1) +
        '" text-anchor="middle" class="fc-label" style="font-size:' + fs.toFixed(1) + 'px">' +
        esc(it.pin.num) + '</text>';
      s += '<title>' + esc('Kavite ' + it.pin.num + (it.pin.signal ? ' — ' + it.pin.signal : '') +
        (it.pin.contactSize ? '  ·  kontak ' + it.pin.contactSize : '') +
        (st === 'used' ? '  ·  bağlı' : '  ·  boş')) + '</title>';
      s += '</g>';
    });

    /* Gövde (shell) göstergesi */
    if (conn.shell.present && L.kind === 'circular' && L.outerR) {
      const shellPin = HSchema.shellPin(conn);
      const used = shellPin && opts.state
        ? HSchema.wiresAtPin(opts.state, 'connector', conn.id, shellPin.id).length > 0 : false;
      s += '<g class="fc-cav" data-pin="' + (shellPin ? esc(shellPin.id) : '') + '">';
      s += '<circle cx="' + (mirror * (L.outerR - 9)).toFixed(1) + '" cy="' + (L.outerR - 9).toFixed(1) +
        '" r="9" class="fc-shell-tag' + (used ? ' used' : '') + '" />';
      s += '<text x="' + (mirror * (L.outerR - 9)).toFixed(1) + '" y="' + (L.outerR - 9 + 3.4).toFixed(1) +
        '" text-anchor="middle" class="fc-shell-tag-text">SH</text>';
      s += '<title>Gövde / ekran bağlantısı' + (used ? ' (bağlı)' : ' (boş)') + '</title>';
      s += '</g>';
    }

    /* Görünüş yönü notu — çizimin anlamı buna bağlı, her zaman yazılır */
    const noteText = view === 'rear'
      ? 'LEHİM TARAFINDAN GÖRÜNÜŞ (REAR / WIRE SIDE) — AYNA'
      : 'KONTAKT TARAFINDAN GÖRÜNÜŞ (MATING / FRONT SIDE)';
    s += '<text x="0" y="' + (L.h / 2 + 16) + '" text-anchor="middle" class="fc-view-note">' + noteText + '</text>';

    const sub = [];
    sub.push(HSchema.signalPins(conn).length + ' kavite');
    if (conn.shell.size) sub.push('gövde ' + conn.shell.size);
    if (conn.shell.keying) sub.push('keying ' + conn.shell.keying);
    sub.push(HSchema.labelOf(HSchema.GENDERS, conn.gender));
    s += '<text x="0" y="' + (L.h / 2 + 29) + '" text-anchor="middle" class="fc-sub-note">' + esc(sub.join('  ·  ')) + '</text>';

    const vbX = -w / 2, vbY = -L.h / 2 - titleH;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vbX + ' ' + vbY + ' ' + w + ' ' + h +
      '" class="fc-svg" preserveAspectRatio="xMidYMid meet">' + s + '</svg>';
  }

  /* Tüm konektörlerin yüz diyagramlarını yan yana üretir. */
  function buildAll(state, view) {
    return state.connectors.map((c) => ({
      conn: c,
      svg: buildSvg(c, { state, view: view || c.faceView })
    }));
  }

  const CSS = [
    '.fc-svg { width: 100%; height: 100%; display: block; }',
    '.fc-title { font-size: 15px; font-weight: 700; fill: #14202c; }',
    '.fc-shell { fill: #ffffff; stroke: #14202c; stroke-width: 2; }',
    '.fc-shell-inner { fill: none; stroke: #8a97a3; stroke-width: 1; }',
    '.fc-key { stroke: #b93a3a; stroke-width: 3.4; stroke-linecap: round; }',
    '.fc-key-dot { fill: #b93a3a; }',
    '.fc-contact { fill: #ffffff; stroke: #14202c; stroke-width: 1.4; }',
    '.fc-contact.fc-used { fill: #d8ecdd; stroke: #1e7a3a; }',
    '.fc-contact.fc-free { fill: #ffffff; }',
    '.fc-pin-dot { fill: #14202c; }',
    '.fc-used .fc-pin-dot { fill: #1e7a3a; }',
    '.fc-socket-hole { fill: #eef1f4; stroke: #14202c; stroke-width: 0.9; }',
    '.fc-label { fill: #14202c; font-weight: 700; }',
    '.fc-shell-tag { fill: #ffffff; stroke: #1e7a3a; stroke-width: 1.6; }',
    '.fc-shell-tag.used { fill: #d8ecdd; }',
    '.fc-shell-tag-text { font-size: 8.5px; font-weight: 700; fill: #1e7a3a; }',
    '.fc-view-note { font-size: 10px; font-weight: 700; fill: #b93a3a; letter-spacing: 0.4px; }',
    '.fc-sub-note { font-size: 9px; fill: #5a6b7a; }',
    '.fc-cav { cursor: pointer; }',
    '.fc-cav:hover .fc-contact { stroke: #2f7fd8; stroke-width: 2.2; }',
    '.fc-cav.selected .fc-contact { stroke: #2f7fd8; stroke-width: 2.6; fill: #dbeafe; }'
  ].join('\n');

  window.HFace = {
    LAYOUTS, CR, PITCH, computeLayout, buildSvg, buildAll, CSS,
    hexPositions, ringOrder, rowPositions, gridPositions
  };
})();

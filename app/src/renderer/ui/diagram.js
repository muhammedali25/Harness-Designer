/* Harness Designer - Blok şema editörü (SVG kanvas)
 *
 * Katman düzeni:
 *   defs      -> renk desenleri (şeritli kablolar)
 *   grid      -> kılavuz ızgara
 *   wires     -> kablolar
 *   entities  -> konektör / terminal / nokta / eleman
 *   overlay   -> çizim halindeki kablo, seçim çerçevesi (render'da silinmez)
 *
 * Görünüm dönüşümü tek bir <g id="viewport"> üzerinde tutulur; yakınlaştırma ve
 * kaydırma yalnızca bu transform'u değiştirir, yeniden çizim gerektirmez.
 */
(function () {
  const SVGNS = 'http://www.w3.org/2000/svg';

  const CONN_W = 230;
  const TITLE_H = 30;
  const PAD_TOP = 12;
  const PAD_BOTTOM = 22;
  const ROW_H = 19;
  const TERM_W = 44;
  const TERM_H = 34;
  const NODE_R = 13;
  const COMP_W = 76;
  const COMP_H = 46;

  /* Demet noktasında kablo çekme halkasının iç/dış yarıçapı. Halkanın içi
   * boştur; oradaki tıklama gövdeye (sürükleme) ulaşır. */
  const NODE_PORT_RI = NODE_R - 2;
  const NODE_PORT_RO = NODE_R + 7;

  /* Sürükleme bu eşiği (ekran pikseli) aşmadan başlamaz; böylece küçük el
   * titremeleri tıklamayı sürüklemeye çevirmez. */
  const DRAG_THRESHOLD = 5;
  /* Kement seçimi bu eşiği aşınca başlar. */
  const MARQUEE_THRESHOLD = 4;

  const MIN_ZOOM = 0.15;
  const MAX_ZOOM = 4;

  let svg, viewport, defsEl, gridEl, wiresEl, entsEl, overlayEl;
  let getState, onChange, onEdit, onSelectionChange;

  let selections = [];           // [{ type, id }, …] — çoklu seçim
  let pendingFrom = null;        // { kind, refId, pinId }
  let drag = null;               // { kind, id, dx, dy, movers, moved, active }
  let marquee = null;            // { x0, y0, x1, y1, base, rect, active }
  let panning = null;            // { sx, sy, px, py }
  let layoutCache = new Map();

  const view = { zoom: 1, panX: 0, panY: 0, grid: true, snap: true, gridSize: 10 };

  /* ================= Yardımcılar ================= */

  function el(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
    if (parent) parent.appendChild(e);
    return e;
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* Ekran koordinatı -> dünya koordinatı */
  function toWorld(evt) {
    const rect = svg.getBoundingClientRect();
    return {
      x: (evt.clientX - rect.left - view.panX) / view.zoom,
      y: (evt.clientY - rect.top - view.panY) / view.zoom
    };
  }

  function snapVal(v) {
    if (!view.snap) return Math.round(v);
    const g = view.gridSize || 10;
    return Math.round(v / g) * g;
  }

  /* ================= Yerleşim (layout) ================= */

  /* Kaba kutu: kenar atamasından bağımsız, yön tahmini için kullanılır. */
  function baseBox(conn) {
    const rows = Math.max(conn.pins.length, 1);
    return { width: CONN_W, height: TITLE_H + PAD_TOP + rows * ROW_H + PAD_BOTTOM };
  }

  function provisionalCenter(state, kind, obj) {
    if (kind === 'connector') {
      const b = baseBox(obj);
      return { x: obj.x + b.width / 2, y: obj.y + b.height / 2 };
    }
    if (kind === 'terminal') return { x: obj.x + TERM_W / 2, y: obj.y + TERM_H / 2 };
    if (kind === 'component') return { x: obj.x + COMP_W / 2, y: obj.y + COMP_H / 2 };
    return { x: obj.x, y: obj.y };
  }

  function endpointProvisional(state, end) {
    if (!end) return null;
    const e = HSchema.findEntity(state, end.kind, end.refId);
    return e ? provisionalCenter(state, end.kind, e) : null;
  }

  /* Konektörün pinlerini, bağlı oldukları hedefin yönüne göre kenarlara dağıtır. */
  function computeLayout(state, conn) {
    if (layoutCache.has(conn.id)) return layoutCache.get(conn.id);

    const self = provisionalCenter(state, 'connector', conn);
    const sides = { left: [], right: [], top: [], bottom: [] };

    conn.pins.forEach((p) => {
      const wires = HSchema.wiresAtPin(state, 'connector', conn.id, p.id);
      let target = null;
      if (wires.length) {
        const w = wires[0];
        const isA = w.endA.kind === 'connector' && w.endA.refId === conn.id && w.endA.pinId === p.id;
        target = endpointProvisional(state, isA ? w.endB : w.endA);
      }
      if (!target) { sides.right.push(p); return; }
      const dx = target.x - self.x;
      const dy = target.y - self.y;
      if (Math.abs(dx) >= Math.abs(dy)) sides[dx >= 0 ? 'right' : 'left'].push(p);
      else sides[dy >= 0 ? 'bottom' : 'top'].push(p);
    });

    const vRows = Math.max(sides.left.length, sides.right.length, 1);
    const height = TITLE_H + PAD_TOP + vRows * ROW_H + PAD_BOTTOM;
    const hSlots = Math.max(sides.top.length, sides.bottom.length);
    const width = Math.max(CONN_W, hSlots * 74);

    const layout = { width, height, rows: vRows, sides };
    layoutCache.set(conn.id, layout);
    return layout;
  }

  function pinPos(state, conn, pinId) {
    const L = computeLayout(state, conn);
    const s = L.sides;

    const li = s.left.findIndex((p) => p.id === pinId);
    if (li >= 0) return { x: conn.x, y: conn.y + TITLE_H + PAD_TOP + li * ROW_H + ROW_H / 2, side: 'left' };

    const ri = s.right.findIndex((p) => p.id === pinId);
    if (ri >= 0) return { x: conn.x + L.width, y: conn.y + TITLE_H + PAD_TOP + ri * ROW_H + ROW_H / 2, side: 'right' };

    const ti = s.top.findIndex((p) => p.id === pinId);
    if (ti >= 0) return { x: conn.x + (ti + 0.5) * (L.width / s.top.length), y: conn.y, side: 'top' };

    const bi = s.bottom.findIndex((p) => p.id === pinId);
    if (bi >= 0) return { x: conn.x + (bi + 0.5) * (L.width / s.bottom.length), y: conn.y + L.height, side: 'bottom' };

    return { x: conn.x, y: conn.y, side: 'left' };
  }

  function componentPinPos(comp, pinId) {
    const idx = comp.pins.findIndex((p) => p.id === pinId);
    const n = comp.pins.length;
    if (n <= 2) {
      return idx === 0
        ? { x: comp.x, y: comp.y + COMP_H / 2, side: 'left' }
        : { x: comp.x + COMP_W, y: comp.y + COMP_H / 2, side: 'right' };
    }
    /* Çok uçlu (röle vb.): sol ve sağ kolonlara böl */
    const half = Math.ceil(n / 2);
    if (idx < half) return { x: comp.x, y: comp.y + 12 + idx * 14, side: 'left' };
    return { x: comp.x + COMP_W, y: comp.y + 12 + (idx - half) * 14, side: 'right' };
  }

  function endpointPos(state, end) {
    if (!end) return { x: 0, y: 0, side: 'right' };
    const e = HSchema.findEntity(state, end.kind, end.refId);
    if (!e) return { x: 0, y: 0, side: 'right' };
    if (end.kind === 'connector') return pinPos(state, e, end.pinId);
    if (end.kind === 'component') return componentPinPos(e, end.pinId);
    if (end.kind === 'terminal') return { x: e.x, y: e.y + TERM_H / 2, side: 'left' };
    if (end.kind === 'node') return { x: e.x, y: e.y, side: 'left' };
    return { x: 0, y: 0, side: 'right' };
  }

  function normalOf(side) {
    if (side === 'left') return { nx: -1, ny: 0 };
    if (side === 'right') return { nx: 1, ny: 0 };
    if (side === 'top') return { nx: 0, ny: -1 };
    return { nx: 0, ny: 1 };
  }

  /* ================= Geometri yardımcıları ================= */

  /* Bir varlığın dünya koordinatındaki sınır kutusu. */
  function entityBox(state, kind, obj) {
    if (kind === 'connector') {
      const L = computeLayout(state, obj);
      return { x: obj.x, y: obj.y, w: L.width, h: L.height };
    }
    if (kind === 'terminal') return { x: obj.x, y: obj.y, w: TERM_W, h: TERM_H };
    if (kind === 'component') return { x: obj.x, y: obj.y, w: COMP_W, h: COMP_H };
    if (kind === 'node') return { x: obj.x - NODE_R, y: obj.y - NODE_R, w: NODE_R * 2, h: NODE_R * 2 };
    return { x: obj.x, y: obj.y, w: TERM_W, h: TERM_H };
  }

  /* Normalleştirilmiş (x,y,w,h) dikdörtgen */
  function normRect(x0, y0, x1, y1) {
    return {
      x: Math.min(x0, x1), y: Math.min(y0, y1),
      w: Math.abs(x1 - x0), h: Math.abs(y1 - y0)
    };
  }

  function rectsOverlap(a, b) {
    return a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;
  }

  function pointInRect(p, r) {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  /* İki doğru parçası kesişiyor mu? */
  function segsCross(p1, p2, p3, p4) {
    const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
    if (Math.abs(d) < 1e-9) return false;
    const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d;
    const u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }

  function segHitsRect(p1, p2, r) {
    if (pointInRect(p1, r) || pointInRect(p2, r)) return true;
    const c = [
      { x: r.x, y: r.y }, { x: r.x + r.w, y: r.y },
      { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }
    ];
    for (let i = 0; i < 4; i++) {
      if (segsCross(p1, p2, c[i], c[(i + 1) % 4])) return true;
    }
    return false;
  }

  /* Kablonun eğrisi ile drawWire aynı formülü kullanır; kement testi eğriyi
   * örnekleyip parça parça dikdörtgenle kesiştirir. */
  function wireCurve(state, w) {
    const a = endpointPos(state, w.endA);
    const b = endpointPos(state, w.endB);
    const na = normalOf(a.side);
    const nb = normalOf(b.side);
    const dist = Math.max(46, Math.hypot(b.x - a.x, b.y - a.y) * 0.38);
    return {
      a: a, b: b,
      c1: { x: a.x + na.nx * dist, y: a.y + na.ny * dist },
      c2: { x: b.x + nb.nx * dist, y: b.y + nb.ny * dist }
    };
  }

  function wireHitsRect(state, w, r) {
    const cv = wireCurve(state, w);
    let prev = null;
    for (let i = 0; i <= 24; i++) {
      const p = bezierAt(cv.a, cv.c1, cv.c2, cv.b, i / 24);
      if (pointInRect(p, r)) return true;
      if (prev && segHitsRect(prev, p, r)) return true;
      prev = p;
    }
    return false;
  }

  /* ================= Seçim / etkileşim ================= */

  /* Seçim her zaman bir dizidir. Tek öğe API'si (setSelection/getSelection)
   * bu dizinin üzerine ince bir sarmalayıcıdır ve geriye dönük çalışır. */

  function sameSel(a, b) {
    return !!a && !!b && a.type === b.type && a.id === b.id;
  }

  /* Dizi girdilerini temizler: geçersizleri atar, yinelenenleri teker. */
  function normalizeSelections(list) {
    const out = [];
    (Array.isArray(list) ? list : (list ? [list] : [])).forEach((s) => {
      if (!s || !s.type || !s.id) return;
      if (out.some((o) => sameSel(o, s))) return;
      out.push({ type: s.type, id: s.id });
    });
    return out;
  }

  /* Seçim listesini olduğu gibi kurar; değişiklik varsa geri çağrıyı tetikler. */
  function setSelections(list) {
    const next = normalizeSelections(list);
    const changed = next.length !== selections.length || next.some((s, i) => !sameSel(s, selections[i]));
    selections = next;
    if (changed && onSelectionChange) onSelectionChange(selections[0] || null);
    render();
    return selections.slice();
  }

  function getSelections() { return selections.slice(); }

  /* --- Geriye dönük tek öğe API'si --- */

  function setSelection(sel) { setSelections(sel ? [sel] : []); }

  function getSelection() { return selections[0] || null; }

  function isSelected(type, id) {
    return selections.some((s) => s.type === type && s.id === id);
  }

  /* Ctrl/Cmd ile seçime ekler ya da seçimden çıkarır. */
  function toggleSelection(type, id) {
    const found = selections.some((s) => s.type === type && s.id === id);
    if (found) setSelections(selections.filter((s) => !(s.type === type && s.id === id)));
    else setSelections(selections.concat([{ type: type, id: id }]));
  }

  /* Sürüklenmeyen öğelere (kablo, konektör gövdesi) tıklama davranışı:
   *   Ctrl/Cmd basılı -> seçime ekle/çıkar
   *   aksi halde      -> yalnızca bu öğeyi seç
   * Sürüklenebilir varlıklarda grup korunur; bkz. startDrag. */
  function selectFromEvent(evt, type, id) {
    if (evt && (evt.ctrlKey || evt.metaKey)) toggleSelection(type, id);
    else setSelections([{ type: type, id: id }]);
  }

  function selectAll() {
    const state = getState();
    const list = HSchema.placedEntities(state).map((it) => ({ type: it.kind, id: it.obj.id }));
    state.wires.forEach((w) => list.push({ type: 'wire', id: w.id }));
    return setSelections(list);
  }

  function cancelPending() {
    pendingFrom = null;
    clearOverlay();
    render();
  }

  function clearOverlay() {
    while (overlayEl && overlayEl.firstChild) overlayEl.removeChild(overlayEl.firstChild);
  }

  function isPending(kind, refId, pinId) {
    return pendingFrom && pendingFrom.kind === kind && pendingFrom.refId === refId && pendingFrom.pinId === pinId;
  }

  function onPortClick(evt, kind, refId, pinId) {
    evt.stopPropagation();
    evt.preventDefault();
    const state = getState();
    const thisEnd = { kind, refId, pinId: pinId || undefined };

    if (!pendingFrom) {
      pendingFrom = thisEnd;
      render();
      return;
    }
    const same = pendingFrom.kind === thisEnd.kind && pendingFrom.refId === thisEnd.refId && pendingFrom.pinId === thisEnd.pinId;
    if (same) { cancelPending(); return; }

    const wire = HSchema.addWire(state, { endA: pendingFrom, endB: thisEnd });
    inheritWireDefaults(state, wire);
    pendingFrom = null;
    clearOverlay();
    onChange('kablo-ekle');
    setSelection({ type: 'wire', id: wire.id });
  }

  /* Yeni kablonun ekran/büküm özelliklerini uçlardan türet. */
  function inheritWireDefaults(state, wire) {
    const a = HSchema.endpointInfo(state, wire.endA);
    const b = HSchema.endpointInfo(state, wire.endB);
    if (a.isShell || b.isShell) {
      wire.shielded = true;
      wire.cableType = 'shielded-single';
      wire.color = HColors.parse('SR');
      if (!wire.labelOverride) wire.label = '';
    }
    const nodeEnd = [wire.endA, wire.endB].find((e) => e && e.kind === 'node');
    if (nodeEnd) {
      const n = HSchema.findNode(state, nodeEnd.refId);
      if (n && n.type === 'ground') wire.color = HColors.parse('GNYE');
    }
  }

  function startDrag(evt, kind, id) {
    if (evt.button !== 0) return;
    evt.preventDefault();
    evt.stopPropagation();
    const state = getState();
    const obj = HSchema.findEntity(state, kind, id);
    if (!obj) return;

    /* Ctrl/Cmd'li tıklama seçimi değiştirir, sürükleme başlatmaz. */
    if (evt.ctrlKey || evt.metaKey) { toggleSelection(kind, id); return; }

    /* Öğe seçili değilse seçim ona indirgenir; seçiliyse çoklu seçim korunur
     * ve seçili tüm varlıklar birlikte taşınır. */
    if (!isSelected(kind, id)) setSelections([{ type: kind, id: id }]);

    const pt = toWorld(evt);
    const movers = [];
    selections.forEach((s) => {
      if (s.type === 'wire') return;
      const o = HSchema.findEntity(state, s.type, s.id);
      if (o) movers.push({ kind: s.type, id: s.id, ox: o.x, oy: o.y });
    });
    if (!movers.length) movers.push({ kind: kind, id: id, ox: obj.x, oy: obj.y });

    drag = {
      kind: kind, id: id,
      dx: pt.x - obj.x, dy: pt.y - obj.y,
      ox: obj.x, oy: obj.y,
      movers: movers,
      sx: evt.clientX, sy: evt.clientY,
      moved: false, active: false
    };
    document.addEventListener('mousemove', onDragMove);
    document.addEventListener('mouseup', onDragEnd);
  }

  function onDragMove(evt) {
    if (!drag) return;
    /* Eşik aşılmadan sürükleme başlamaz (tıklama ile ayırt etmek için). */
    if (!drag.active) {
      if (Math.hypot(evt.clientX - drag.sx, evt.clientY - drag.sy) < DRAG_THRESHOLD) return;
      drag.active = true;
    }
    const state = getState();
    const pt = toWorld(evt);
    const nx = snapVal(Math.max(0, pt.x - drag.dx));
    const ny = snapVal(Math.max(0, pt.y - drag.dy));

    /* Birincil öğenin ötelemesi tüm seçime aynen uygulanır; böylece gruptaki
     * göreli konumlar korunur. Kanvas dışına taşmayı grup olarak sınırla. */
    let ddx = nx - drag.ox;
    let ddy = ny - drag.oy;
    let minX = Infinity, minY = Infinity;
    drag.movers.forEach((m) => { minX = Math.min(minX, m.ox); minY = Math.min(minY, m.oy); });
    if (minX + ddx < 0) ddx = -minX;
    if (minY + ddy < 0) ddy = -minY;

    let changed = false;
    drag.movers.forEach((m) => {
      const o = HSchema.findEntity(state, m.kind, m.id);
      if (!o) return;
      const tx = m.ox + ddx;
      const ty = m.oy + ddy;
      if (o.x !== tx || o.y !== ty) changed = true;
      o.x = tx;
      o.y = ty;
    });
    if (changed) drag.moved = true;
    renderSvg();
  }

  function onDragEnd() {
    const d = drag;
    drag = null;
    document.removeEventListener('mousemove', onDragMove);
    document.removeEventListener('mouseup', onDragEnd);
    if (!d) return;
    if (d.moved) { onChange('tasi'); return; }
    /* Taşınmadan bırakıldıysa bu bir tıklamadır: çoklu seçim varken seçim
     * tıklanan öğeye indirgenir (sürükleme grubu bozulmasın diye bu iş
     * mousedown'da değil burada yapılır). */
    if (selections.length > 1) setSelections([{ type: d.kind, id: d.id }]);
  }

  /* ---- Kement (marquee) seçimi ---- */

  /* Boş alanda sol tuşla sürükleme kement seçimini başlatır. Sağ/orta tuş
   * kaydırma için ayrılmıştır ve buraya hiç gelmez. */
  function startMarquee(evt) {
    const pt = toWorld(evt);
    marquee = {
      x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y,
      base: (evt.ctrlKey || evt.metaKey) ? selections.slice() : [],
      rect: null, active: false
    };
    document.addEventListener('mousemove', onMarqueeMove);
    document.addEventListener('mouseup', onMarqueeEnd);
  }

  function marqueeRect() {
    return normRect(marquee.x0, marquee.y0, marquee.x1, marquee.y1);
  }

  function onMarqueeMove(evt) {
    if (!marquee) return;
    const pt = toWorld(evt);
    marquee.x1 = pt.x;
    marquee.y1 = pt.y;
    const r = marqueeRect();
    if (!marquee.active) {
      if (Math.max(r.w, r.h) * view.zoom < MARQUEE_THRESHOLD) return;
      marquee.active = true;
    }

    if (!marquee.rect) marquee.rect = el('rect', { class: 'marquee-rect' }, overlayEl);
    /* Çizgi kalınlığı dünya biriminde tutulur; yakınlaştırmaya bölünerek
     * ekranda her ölçekte aynı incelikte görünür. */
    marquee.rect.setAttribute('style',
      'fill: rgba(47,127,216,0.16); stroke: rgb(47,127,216); stroke-width: ' +
      (1.5 / view.zoom) + '; stroke-dasharray: ' + (5 / view.zoom) + ' ' + (3 / view.zoom) +
      '; pointer-events: none;');
    marquee.rect.setAttribute('x', r.x);
    marquee.rect.setAttribute('y', r.y);
    marquee.rect.setAttribute('width', r.w);
    marquee.rect.setAttribute('height', r.h);

    const next = marquee.base.concat(hitsInRect(r));
    const norm = normalizeSelections(next);
    const same = norm.length === selections.length && norm.every((s, i) => sameSel(s, selections[i]));
    if (!same) setSelections(norm);
  }

  /* Dikdörtgenle kesişen tüm varlık ve kablolar */
  function hitsInRect(r) {
    const state = getState();
    const out = [];
    HSchema.placedEntities(state).forEach((it) => {
      if (rectsOverlap(entityBox(state, it.kind, it.obj), r)) out.push({ type: it.kind, id: it.obj.id });
    });
    state.wires.forEach((w) => {
      if (wireHitsRect(state, w, r)) out.push({ type: 'wire', id: w.id });
    });
    return out;
  }

  function removeMarqueeRect() {
    if (marquee && marquee.rect && marquee.rect.parentNode) marquee.rect.parentNode.removeChild(marquee.rect);
  }

  function onMarqueeEnd() {
    const wasActive = marquee && marquee.active;
    removeMarqueeRect();
    const base = marquee ? marquee.base : [];
    marquee = null;
    document.removeEventListener('mousemove', onMarqueeMove);
    document.removeEventListener('mouseup', onMarqueeEnd);
    /* Sürüklenmeden bırakıldıysa bu bir "boşluğa tıklama"dır: seçimi temizle
     * (Ctrl basılıysa mevcut seçim korunur). */
    if (!wasActive) setSelections(base);
  }

  function cancelMarquee() {
    if (!marquee) return;
    removeMarqueeRect();
    const base = marquee.base;
    marquee = null;
    document.removeEventListener('mousemove', onMarqueeMove);
    document.removeEventListener('mouseup', onMarqueeEnd);
    setSelections(base);
  }

  /* ---- Kaydırma (pan) ve yakınlaştırma (zoom) ---- */

  function applyView() {
    viewport.setAttribute('transform', 'translate(' + view.panX + ',' + view.panY + ') scale(' + view.zoom + ')');
    drawGrid();
    const z = document.getElementById('zoomLabel');
    if (z) z.textContent = Math.round(view.zoom * 100) + '%';
  }

  function zoomAt(clientX, clientY, factor) {
    if (!canMeasure()) return;
    const rect = svg.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    const wx = (cx - view.panX) / view.zoom;
    const wy = (cy - view.panY) / view.zoom;
    const nz = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom * factor));
    view.panX = cx - wx * nz;
    view.panY = cy - wy * nz;
    view.zoom = nz;
    applyView();
  }

  function setZoom(z) {
    if (!canMeasure()) return;
    const rect = svg.getBoundingClientRect();
    zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, z / view.zoom);
  }

  /* Kanvas gizliyken (başka sekme etkinken) ölçüsü 0×0'dır; bu durumda
   * yapılan sığdırma hesabı yakınlaştırmayı alt sınıra çökertip çizimi
   * ekran dışına atar. Ölçü alınamıyorsa istek ertelenir ve sekme
   * görünür olduğunda uygulanır. */
  let pendingFit = false;

  function canMeasure() {
    const r = svg ? svg.getBoundingClientRect() : null;
    return !!(r && r.width > 20 && r.height > 20);
  }

  /* Sekme yeniden görünür olduğunda çağrılır. */
  function onShown() {
    if (pendingFit) { pendingFit = false; fitToView(); }
    else applyView();
  }

  /* Tüm içeriği görünüme sığdırır. */
  function fitToView() {
    if (!canMeasure()) { pendingFit = true; return; }
    const state = getState();
    const items = HSchema.placedEntities(state);
    if (!items.length) { view.zoom = 1; view.panX = 40; view.panY = 40; applyView(); return; }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    items.forEach(({ kind, obj }) => {
      const b = entityBox(state, kind, obj);
      /* Konektörün altındaki aksesuar satırı kutunun dışında kalır */
      const h = b.h + (kind === 'connector' ? 26 : 0);
      minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w); maxY = Math.max(maxY, b.y + h);
    });
    const rect = svg.getBoundingClientRect();
    const pad = 60;
    const zx = (rect.width - pad * 2) / Math.max(1, maxX - minX);
    const zy = (rect.height - pad * 2) / Math.max(1, maxY - minY);
    view.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(zx, zy, 1.6)));
    view.panX = pad - minX * view.zoom + (rect.width - pad * 2 - (maxX - minX) * view.zoom) / 2;
    view.panY = pad - minY * view.zoom + (rect.height - pad * 2 - (maxY - minY) * view.zoom) / 2;
    applyView();
  }

  function drawGrid() {
    while (gridEl.firstChild) gridEl.removeChild(gridEl.firstChild);
    if (!view.grid) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const g = (view.gridSize || 10) * view.zoom;
    const step = g < 8 ? g * 5 : g;
    if (step < 6) return;
    const majorEvery = 5;
    const x0 = view.panX % (step * majorEvery);
    const y0 = view.panY % (step * majorEvery);
    let d = '', dm = '';
    for (let i = -majorEvery; x0 + i * step < rect.width; i++) {
      const x = x0 + i * step;
      if (i % majorEvery === 0) dm += 'M ' + x + ' 0 V ' + rect.height + ' ';
      else d += 'M ' + x + ' 0 V ' + rect.height + ' ';
    }
    for (let i = -majorEvery; y0 + i * step < rect.height; i++) {
      const y = y0 + i * step;
      if (i % majorEvery === 0) dm += 'M 0 ' + y + ' H ' + rect.width + ' ';
      else d += 'M 0 ' + y + ' H ' + rect.width + ' ';
    }
    el('path', { d: d, class: 'grid-minor' }, gridEl);
    el('path', { d: dm, class: 'grid-major' }, gridEl);
  }

  /* ================= Çizim ================= */

  function drawConnector(state, conn) {
    const L = computeLayout(state, conn);
    const g = el('g', { class: 'conn-group', 'data-id': conn.id }, entsEl);

    const sel = isSelected('connector', conn.id);
    const box = el('rect', {
      x: conn.x, y: conn.y, width: L.width, height: L.height, rx: 6,
      class: 'conn-box' + (sel ? ' selected' : '')
    }, g);
    box.addEventListener('mousedown', (e) => selectFromEvent(e, 'connector', conn.id));
    el('title', {}, box).textContent = conn.refDes
      + ' — seçmek için tıklayın, taşımak için başlık çubuğundan sürükleyin (Ctrl ile çoklu seçim)';

    const title = el('rect', { x: conn.x, y: conn.y, width: L.width, height: TITLE_H, rx: 6, class: 'conn-title-bar' }, g);
    title.addEventListener('mousedown', (e) => startDrag(e, 'connector', conn.id));
    el('title', {}, title).textContent = conn.refDes + ' — taşımak için sürükleyin';
    el('rect', { x: conn.x, y: conn.y + TITLE_H - 6, width: L.width, height: 6, class: 'conn-title-bar' }, g)
      .addEventListener('mousedown', (e) => startDrag(e, 'connector', conn.id));

    const t = el('text', { x: conn.x + 11, y: conn.y + TITLE_H / 2 + 4.5, class: 'conn-title-text' }, g);
    t.textContent = conn.refDes + (conn.name ? '  ·  ' + conn.name : '');
    t.style.pointerEvents = 'none';

    /* Sağ üstte pin sayısı rozeti */
    const cnt = HSchema.signalPins(conn).length;
    const badge = el('text', { x: conn.x + L.width - 10, y: conn.y + TITLE_H / 2 + 4.5, class: 'conn-title-badge', 'text-anchor': 'end' }, g);
    badge.textContent = cnt + ' pin' + (conn.shell.present ? ' + SH' : '');
    badge.style.pointerEvents = 'none';

    /* Alt bilgi satırı */
    const sub = el('text', { x: conn.x + 9, y: conn.y + L.height - 8, class: 'conn-sub-text' }, g);
    const bits = [HSchema.labelOf(HSchema.GENDERS, conn.gender)];
    if (conn.partNumber) bits.push(conn.partNumber);
    sub.textContent = bits.join('  |  ');
    sub.style.pointerEvents = 'none';

    /* Aksesuar rozetleri */
    const chips = [];
    if (conn.accessories.boot.type !== 'none') chips.push(shortLabel(HSchema.BOOT_TYPES, conn.accessories.boot.type));
    if (conn.accessories.backshell.type !== 'none') chips.push(shortLabel(HSchema.BACKSHELL_TYPES, conn.accessories.backshell.type));
    if (conn.accessories.dustCover.present) chips.push('Toz Kapağı');
    if (conn.accessories.lockRing.present) chips.push('Kilit');
    if (chips.length) {
      const c = el('text', { x: conn.x + 9, y: conn.y + L.height + 13, class: 'conn-acc-text' }, g);
      c.textContent = chips.join(' · ');
      c.style.pointerEvents = 'none';
    }

    conn.pins.forEach((p) => {
      const pos = pinPos(state, conn, p.id);
      const connected = HSchema.wiresAtPin(state, 'connector', conn.id, p.id).length > 0;
      const cls = 'pin-dot'
        + (isPending('connector', conn.id, p.id) ? ' pending' : '')
        + (p.isShell ? ' shell' : '')
        + (connected ? ' connected' : '');
      const dot = el('circle', { cx: pos.x, cy: pos.y, r: p.isShell ? 5.4 : 4.8, class: cls }, g);
      dot.addEventListener('mousedown', (e) => onPortClick(e, 'connector', conn.id, p.id));
      el('title', {}, dot).textContent = p.isShell
        ? 'Gövde / Ekran bağlantısı (shell)'
        : ('Pin ' + p.num + (p.signal ? ' — ' + p.signal : ''));

      let tx, ty1, ty2, anchor;
      if (pos.side === 'left') { tx = conn.x + 9; ty1 = pos.y - 2; ty2 = pos.y + 8; anchor = 'start'; }
      else if (pos.side === 'right') { tx = conn.x + L.width - 9; ty1 = pos.y - 2; ty2 = pos.y + 8; anchor = 'end'; }
      else if (pos.side === 'top') { tx = pos.x; ty1 = pos.y - 15; ty2 = pos.y - 6; anchor = 'middle'; }
      else { tx = pos.x; ty1 = pos.y + 14; ty2 = pos.y + 23; anchor = 'middle'; }

      const lab = el('text', { x: tx, y: ty1, class: 'pin-label' + (p.isShell ? ' shell' : ''), 'text-anchor': anchor }, g);
      lab.textContent = p.num;
      lab.style.pointerEvents = 'none';
      const sg = el('text', { x: tx, y: ty2, class: 'pin-signal', 'text-anchor': anchor }, g);
      sg.textContent = p.signal || '—';
      sg.style.pointerEvents = 'none';
    });
  }

  function shortLabel(list, id) {
    const full = HSchema.labelOf(list, id);
    return full.split(' (')[0];
  }

  function drawTerminal(state, t) {
    const g = el('g', { class: 'term-group', 'data-id': t.id }, entsEl);
    const sel = isSelected('terminal', t.id);

    const box = el('rect', {
      x: t.x, y: t.y, width: TERM_W, height: TERM_H, rx: 5,
      class: 'term-box' + (sel ? ' selected' : '')
    }, g);
    box.addEventListener('mousedown', (e) => startDrag(e, 'terminal', t.id));
    el('title', {}, box).textContent = t.refDes
      + ' — taşımak için sürükleyin, kablo için sol kenardaki noktaya tıklayın';

    /* Terminal sembolü kutunun içinde ölçeklenir */
    const symId = HSymbols.symbolForTerminal(t.type);
    const m = HSymbols.symbolMeta(symId);
    const sc = Math.min((TERM_W - 8) / Math.max(m.len, 1), (TERM_H - 10) / Math.max(m.h, 1), 0.82);
    const inner = el('g', {
      transform: 'translate(' + (t.x + TERM_W - 5) + ',' + (t.y + TERM_H / 2) + ') scale(' + sc + ')',
      class: 'term-symbol'
    }, g);
    inner.innerHTML = m.svg;
    inner.style.pointerEvents = 'none';

    const lab = el('text', { x: t.x + TERM_W / 2, y: t.y - 6, class: 'term-ref', 'text-anchor': 'middle' }, g);
    lab.textContent = t.refDes;
    lab.style.pointerEvents = 'none';

    const sub = el('text', { x: t.x + TERM_W / 2, y: t.y + TERM_H + 12, class: 'term-sub', 'text-anchor': 'middle' }, g);
    sub.textContent = t.signal || shortLabel(HSchema.TERMINAL_TYPES, t.type);
    sub.style.pointerEvents = 'none';

    const connected = HSchema.wiresAtEntity(state, 'terminal', t.id).length > 0;
    const dot = el('circle', {
      cx: t.x, cy: t.y + TERM_H / 2, r: 5,
      class: 'pin-dot' + (isPending('terminal', t.id, undefined) ? ' pending' : '') + (connected ? ' connected' : '')
    }, g);
    dot.addEventListener('mousedown', (e) => onPortClick(e, 'terminal', t.id, undefined));
    el('title', {}, dot).textContent = HSchema.labelOf(HSchema.TERMINAL_TYPES, t.type);
  }

  /* İçi boş halka (annulus) yolu: even-odd dolgu ile yalnızca iki yarıçap
   * arasındaki şerit tıklanabilir olur, halkanın içi altındaki öğeye geçer. */
  function ringPath(cx, cy, ri, ro) {
    const arc = (r) => 'M ' + (cx - r) + ' ' + cy +
      ' a ' + r + ' ' + r + ' 0 1 0 ' + (r * 2) + ' 0' +
      ' a ' + r + ' ' + r + ' 0 1 0 ' + (-r * 2) + ' 0 Z ';
    return arc(ro) + arc(ri);
  }

  function drawNode(state, n) {
    const g = el('g', { class: 'node-group', 'data-id': n.id }, entsEl);
    const sel = isSelected('node', n.id);

    /* Gövde: taşımak için burayı tut */
    const box = el('circle', {
      cx: n.x, cy: n.y, r: NODE_R,
      class: 'node-box node-' + n.type + (sel ? ' selected' : '')
    }, g);
    box.addEventListener('mousedown', (e) => startDrag(e, 'node', n.id));
    el('title', {}, box).textContent = HSchema.labelOf(HSchema.NODE_TYPES, n.type)
      + ' — taşımak için ortasından sürükleyin';

    const m = HSymbols.renderNode(n.type, n.x, n.y, 0.85);
    const inner = el('g', { class: 'node-symbol' }, g);
    inner.innerHTML = m.svg;
    inner.style.pointerEvents = 'none';

    const lab = el('text', { x: n.x, y: n.y - NODE_R - 6, class: 'node-ref', 'text-anchor': 'middle' }, g);
    lab.textContent = n.refDes;
    lab.style.pointerEvents = 'none';

    /* Görsel halka (bekleyen kablo göstergesi) — tıklamayı yakalamaz */
    const ring = el('circle', {
      cx: n.x, cy: n.y, r: NODE_R + 3,
      class: 'node-port' + (isPending('node', n.id, undefined) ? ' pending' : '')
    }, g);
    ring.style.pointerEvents = 'none';

    /* Kablo çekme alanı: yalnızca gövdenin dış kenarındaki halka. İçi boş
     * olduğu için gövdedeki sürükleme artık engellenmiyor. */
    const port = el('path', {
      d: ringPath(n.x, n.y, NODE_PORT_RI, NODE_PORT_RO),
      'fill-rule': 'evenodd',
      class: 'node-port-hit'
    }, g);
    port.setAttribute('style', 'fill: transparent; stroke: none; pointer-events: all; cursor: crosshair;');
    port.addEventListener('mousedown', (e) => onPortClick(e, 'node', n.id, undefined));
    el('title', {}, port).textContent = HSchema.labelOf(HSchema.NODE_TYPES, n.type)
      + ' — kablo çekmek için dış halkaya tıklayın';
  }

  function drawComponent(state, c) {
    const g = el('g', { class: 'comp-group', 'data-id': c.id }, entsEl);
    const sel = isSelected('component', c.id);

    const box = el('rect', {
      x: c.x, y: c.y, width: COMP_W, height: COMP_H, rx: 5,
      class: 'comp-box' + (sel ? ' selected' : '')
    }, g);
    box.addEventListener('mousedown', (e) => startDrag(e, 'component', c.id));
    el('title', {}, box).textContent = c.refDes
      + ' — taşımak için sürükleyin, kablo için kenardaki uç noktalarına tıklayın';

    const m = HSymbols.renderComponent(c.type, c.x + COMP_W / 2, c.y + COMP_H / 2, 1);
    const inner = el('g', { class: 'comp-symbol' }, g);
    inner.innerHTML = m.svg;
    inner.style.pointerEvents = 'none';

    const lab = el('text', { x: c.x + COMP_W / 2, y: c.y - 6, class: 'comp-ref', 'text-anchor': 'middle' }, g);
    lab.textContent = c.refDes + (c.value ? ' · ' + c.value : '');
    lab.style.pointerEvents = 'none';

    c.pins.forEach((p) => {
      const pos = componentPinPos(c, p.id);
      const connected = HSchema.wiresAtPin(state, 'component', c.id, p.id).length > 0;
      const dot = el('circle', {
        cx: pos.x, cy: pos.y, r: 4.6,
        class: 'pin-dot' + (isPending('component', c.id, p.id) ? ' pending' : '') + (connected ? ' connected' : '')
      }, g);
      dot.addEventListener('mousedown', (e) => onPortClick(e, 'component', c.id, p.id));
      el('title', {}, dot).textContent = c.refDes + '-' + p.num;

      const t = el('text', {
        x: pos.side === 'left' ? pos.x + 7 : pos.x - 7, y: pos.y - 5,
        class: 'comp-pin-label', 'text-anchor': pos.side === 'left' ? 'start' : 'end'
      }, g);
      t.textContent = p.num;
      t.style.pointerEvents = 'none';
    });
  }

  /* ---- Kablolar ---- */

  function wireStyle(state, w, idx) {
    const color = HSchema.wireColor(state, w);
    const hex = color.base ? HColors.hexOf(color.base) : null;
    const stripe = HColors.stripeHexOf(color);
    return { hex, stripe, color };
  }

  function drawWire(state, w, index) {
    const cv = wireCurve(state, w);
    const a = cv.a, b = cv.b, c1 = cv.c1, c2 = cv.c2;
    const d = 'M ' + a.x + ' ' + a.y + ' C ' + c1.x + ' ' + c1.y + ', ' + c2.x + ' ' + c2.y + ', ' + b.x + ' ' + b.y;

    const g = el('g', { class: 'wire-group', 'data-id': w.id }, wiresEl);
    const st = wireStyle(state, w, index);
    const sel = isSelected('wire', w.id);

    /* Tıklama alanı (görünmez kalın hat) */
    const hit = el('path', { d: d, class: 'wire-hit' }, g);
    hit.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      selectFromEvent(e, 'wire', w.id);
    });
    el('title', {}, hit).textContent = HSchema.computeWireLabel(state, w)
      + ' — Ctrl ile tıklayarak seçime ekleyin';

    /* Gövde */
    const body = el('path', { d: d, class: 'wire-line' + (sel ? ' selected' : '') + (w.shielded ? ' shielded' : '') }, g);
    if (st.hex) body.setAttribute('stroke', st.hex);
    body.style.pointerEvents = 'none';

    /* Şerit (tracer) */
    if (st.stripe) {
      const sp = el('path', { d: d, class: 'wire-stripe' }, g);
      sp.setAttribute('stroke', st.stripe);
      sp.style.pointerEvents = 'none';
    }

    /* Bükümlü çift göstergesi */
    if (w.twisted) {
      const tw = el('path', { d: d, class: 'wire-twist' }, g);
      tw.style.pointerEvents = 'none';
    }

    /* Ekran göstergesi: kesikli dış hat */
    if (w.shielded) {
      const sh = el('path', { d: d, class: 'wire-shield-outline' }, g);
      sh.style.pointerEvents = 'none';
    }

    /* Etiket — eğri üzerinde sıraya göre kaydırılır, böylece yan yana giden
       kabloların etiketleri üst üste binmez. */
    const label = HSchema.computeWireLabel(state, w);
    const tOff = 0.5 + ((index % 3) - 1) * 0.13;
    const mid = bezierAt(a, c1, c2, b, tOff);
    const boxW = Math.max(34, label.length * 6.1 + 10);
    el('rect', { x: mid.x - boxW / 2, y: mid.y - 17, width: boxW, height: 14, rx: 3, class: 'wire-label-bg' }, g)
      .style.pointerEvents = 'none';
    const lt = el('text', { x: mid.x, y: mid.y - 6.5, class: 'wire-label', 'text-anchor': 'middle' }, g);
    lt.textContent = label;
    lt.style.pointerEvents = 'none';

    /* Ölçü satırı: uzunluk | AWG | renk */
    const awg = HSchema.wireAwg(state, w);
    const parts = [];
    if (w.lengthMm) parts.push(w.lengthMm + ' mm');
    if (awg) parts.push('AWG' + awg);
    const cc = HColors.codeLabel(st.color);
    if (cc) parts.push(cc);
    const dim = el('text', { x: mid.x, y: mid.y + 13, class: 'wire-dim-text', 'text-anchor': 'middle' }, g);
    dim.textContent = parts.join('  ·  ');
    dim.style.pointerEvents = 'none';

    /* Balon numarası */
    const bx = mid.x + boxW / 2 + 13;
    const by = mid.y - 10;
    el('circle', { cx: bx, cy: by, r: 8.5, class: 'balloon-circle' }, g).style.pointerEvents = 'none';
    const bt = el('text', { x: bx, y: by + 3.4, class: 'balloon-text', 'text-anchor': 'middle' }, g);
    bt.textContent = index + 1;
    bt.style.pointerEvents = 'none';
  }

  function bezierAt(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    return {
      x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
      y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y
    };
  }

  /* ================= Render ================= */

  function renderSvg() {
    if (!svg) return;
    const state = getState();
    layoutCache = new Map();

    [wiresEl, entsEl].forEach((layer) => {
      while (layer.firstChild) layer.removeChild(layer.firstChild);
    });

    state.wires.forEach((w, i) => drawWire(state, w, i));
    state.nodes.forEach((n) => drawNode(state, n));
    state.terminals.forEach((t) => drawTerminal(state, t));
    state.components.forEach((c) => drawComponent(state, c));
    state.connectors.forEach((c) => drawConnector(state, c));

    const cancelBtn = document.getElementById('btnCancelWire');
    if (cancelBtn) cancelBtn.style.display = pendingFrom ? 'inline-flex' : 'none';
  }

  function render() {
    renderSvg();
    if (window.HInspector) HInspector.render();
  }

  /* Çizim halindeki kablo overlay katmanında tutulur; renderSvg onu silmez. */
  function onCanvasMouseMove(evt) {
    if (!pendingFrom) return;
    const state = getState();
    const from = endpointPos(state, pendingFrom);
    const pt = toWorld(evt);
    let tmp = overlayEl.querySelector('#pendingWireLine');
    if (!tmp) tmp = el('path', { id: 'pendingWireLine', class: 'pending-wire-line' }, overlayEl);
    const n = normalOf(from.side);
    const dist = Math.max(40, Math.hypot(pt.x - from.x, pt.y - from.y) * 0.4);
    tmp.setAttribute('d', 'M ' + from.x + ' ' + from.y +
      ' C ' + (from.x + n.nx * dist) + ' ' + (from.y + n.ny * dist) + ', ' +
      pt.x + ' ' + pt.y + ', ' + pt.x + ' ' + pt.y);
  }

  /* ================= Ekleme işlemleri ================= */

  function viewCenter() {
    const rect = svg.getBoundingClientRect();
    return {
      x: snapVal((rect.width / 2 - view.panX) / view.zoom),
      y: snapVal((rect.height / 2 - view.panY) / view.zoom)
    };
  }

  function scatter(i) {
    return { dx: (i % 4) * 30, dy: Math.floor(i / 4) * 30 };
  }

  function addConnector() {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.connectors.length);
    const conn = HSchema.addConnector(state, {
      x: c.x - 300 + s.dx, y: c.y - 120 + s.dy, pinCount: 4
    });
    onChange('konektor-ekle');
    setSelection({ type: 'connector', id: conn.id });
    return conn;
  }

  function addTerminal(type) {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.terminals.length);
    const t = HSchema.addTerminal(state, { type: type || 'ring', x: c.x + 180 + s.dx, y: c.y + s.dy });
    onChange('terminal-ekle');
    setSelection({ type: 'terminal', id: t.id });
    return t;
  }

  function addNode(type) {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.nodes.length);
    const n = HSchema.addNode(state, { type: type || 'breakout', x: c.x + s.dx, y: c.y + 140 + s.dy });
    onChange('nokta-ekle');
    setSelection({ type: 'node', id: n.id });
    return n;
  }

  function addComponent(type) {
    const state = getState();
    const c = viewCenter();
    const s = scatter(state.components.length);
    const comp = HSchema.addComponent(state, { type: type || 'diode', x: c.x - 40 + s.dx, y: c.y + 220 + s.dy });
    onChange('eleman-ekle');
    setSelection({ type: 'component', id: comp.id });
    return comp;
  }

  /* Seçili olan her şeyi siler ve silinen öğe sayısını döndürür. Önce
   * kablolar temizlenir; varlık silindiğinde ona bağlı kablolar zaten
   * HSchema.removeEntity tarafından kaldırılır. */
  function deleteSelection() {
    if (!selections.length) return 0;
    const state = getState();
    const list = selections.slice();
    let n = 0;

    list.forEach((s) => {
      if (s.type !== 'wire') return;
      if (!HSchema.findWire(state, s.id)) return;
      HSchema.removeWire(state, s.id);
      n++;
    });
    list.forEach((s) => {
      if (s.type === 'wire') return;
      if (!HSchema.findEntity(state, s.type, s.id)) return;
      HSchema.removeEntity(state, s.type, s.id);
      n++;
    });

    if (!n) return 0;
    selections = [];
    if (onSelectionChange) onSelectionChange(null);
    onChange('sil');
    return n;
  }

  /* ================= Başlatma ================= */

  function init(opts) {
    svg = opts.svg;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
    onSelectionChange = opts.onSelectionChange;

    while (svg.firstChild) svg.removeChild(svg.firstChild);
    defsEl = el('defs', { id: 'canvasDefs' }, svg);
    gridEl = el('g', { id: 'layerGrid', class: 'layer-grid' }, svg);
    viewport = el('g', { id: 'viewport' }, svg);
    wiresEl = el('g', { id: 'layerWires' }, viewport);
    entsEl = el('g', { id: 'layerEntities' }, viewport);
    overlayEl = el('g', { id: 'layerOverlay' }, viewport);

    svg.addEventListener('mousemove', onCanvasMouseMove);

    svg.addEventListener('mousedown', (e) => {
      /* Orta tuş veya sağ tuş: kaydırma */
      if (e.button === 1 || e.button === 2) {
        e.preventDefault();
        panning = { sx: e.clientX, sy: e.clientY, px: view.panX, py: view.panY };
        svg.classList.add('panning');
        document.addEventListener('mousemove', onPanMove);
        document.addEventListener('mouseup', onPanEnd);
        return;
      }
      /* Sol tuş + boş alan: kement seçimi (kablo çizimi sürüyorsa iptal) */
      if (e.button === 0 && isEmptyTarget(e.target)) {
        if (pendingFrom) { cancelPending(); return; }
        startMarquee(e);
      }
    });

    svg.addEventListener('contextmenu', (e) => e.preventDefault());

    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey || !e.shiftKey) {
        zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12);
      } else {
        view.panX -= e.deltaX;
        view.panY -= e.deltaY;
        applyView();
      }
    }, { passive: false });

    window.addEventListener('resize', drawGrid);
    document.addEventListener('keydown', onKeyDown);

    view.panX = 40;
    view.panY = 40;
    applyView();
    render();
  }

  /* Kanvasın boş zemini mi? (ızgara ve svg'nin kendisi boş sayılır) */
  function isEmptyTarget(t) {
    return t === svg || t === gridEl || (t && t.parentNode === gridEl);
  }

  function isTypingTarget(t) {
    if (!t) return false;
    const tag = (t.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
  }

  function modalOpen() {
    return Array.from(document.querySelectorAll('.modal-overlay'))
      .some((o) => o.style.display !== 'none');
  }

  /* Klavye: Ctrl/Cmd+A tümünü seçer, Esc seçimi temizler.
   * Delete tuşu uygulama kabuğu (app.js) tarafından deleteSelection'a
   * yönlendirilir; burada tekrar ele alınmaz. */
  function onKeyDown(e) {
    if (isTypingTarget(e.target)) return;
    if (!canMeasure()) return;          /* blok şema görünür değilse karışma */
    const ctrl = e.ctrlKey || e.metaKey;

    if (ctrl && (e.key === 'a' || e.key === 'A')) {
      e.preventDefault();
      selectAll();
      return;
    }
    if (e.key === 'Escape') {
      if (modalOpen()) return;          /* önce pencereyi app.js kapatır */
      if (marquee) { cancelMarquee(); return; }
      if (pendingFrom) return;          /* kablo çizimini app.js iptal eder */
      if (selections.length) setSelections([]);
    }
  }

  function onPanMove(e) {
    if (!panning) return;
    view.panX = panning.px + (e.clientX - panning.sx);
    view.panY = panning.py + (e.clientY - panning.sy);
    applyView();
  }

  function onPanEnd() {
    panning = null;
    svg.classList.remove('panning');
    document.removeEventListener('mousemove', onPanMove);
    document.removeEventListener('mouseup', onPanEnd);
  }

  function setGrid(on) { view.grid = !!on; applyView(); }
  function setSnap(on) { view.snap = !!on; }
  function getView() { return view; }

  window.HDiagram = {
    init, render, renderSvg,
    setSelection, getSelection,            /* tek öğe (geriye dönük) */
    setSelections, getSelections, selectAll, toggleSelection,
    deleteSelection,
    addConnector, addTerminal, addNode, addComponent,
    cancelPending, fitToView, onShown, setZoom, zoomAt, setGrid, setSnap, getView,
    computeLayout, endpointPos, entityBox
  };
})();

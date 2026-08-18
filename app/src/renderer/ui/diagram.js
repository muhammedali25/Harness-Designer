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

  const MIN_ZOOM = 0.15;
  const MAX_ZOOM = 4;

  let svg, viewport, defsEl, gridEl, wiresEl, entsEl, overlayEl;
  let getState, onChange, onEdit, onSelectionChange;

  let selection = null;          // { type, id }
  let pendingFrom = null;        // { kind, refId, pinId }
  let drag = null;               // { kind, id, dx, dy, moved }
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

  /* ================= Seçim / etkileşim ================= */

  function setSelection(sel) {
    selection = sel;
    if (onSelectionChange) onSelectionChange(sel);
    render();
  }

  function getSelection() { return selection; }

  function isSelected(type, id) {
    return selection && selection.type === type && selection.id === id;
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
    const pt = toWorld(evt);
    drag = { kind, id, dx: pt.x - obj.x, dy: pt.y - obj.y, moved: false };
    setSelection({ type: kind, id });
    document.addEventListener('mousemove', onDragMove);
    document.addEventListener('mouseup', onDragEnd);
  }

  function onDragMove(evt) {
    if (!drag) return;
    const state = getState();
    const obj = HSchema.findEntity(state, drag.kind, drag.id);
    if (!obj) return;
    const pt = toWorld(evt);
    const nx = snapVal(Math.max(0, pt.x - drag.dx));
    const ny = snapVal(Math.max(0, pt.y - drag.dy));
    if (nx !== obj.x || ny !== obj.y) drag.moved = true;
    obj.x = nx;
    obj.y = ny;
    renderSvg();
  }

  function onDragEnd() {
    const moved = drag && drag.moved;
    drag = null;
    document.removeEventListener('mousemove', onDragMove);
    document.removeEventListener('mouseup', onDragEnd);
    if (moved) onChange('tasi');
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
      let w = TERM_W, h = TERM_H;
      if (kind === 'connector') { const L = computeLayout(state, obj); w = L.width; h = L.height + 26; }
      else if (kind === 'component') { w = COMP_W; h = COMP_H; }
      else if (kind === 'node') { w = NODE_R * 2; h = NODE_R * 2; }
      const x = kind === 'node' ? obj.x - NODE_R : obj.x;
      const y = kind === 'node' ? obj.y - NODE_R : obj.y;
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + w); maxY = Math.max(maxY, y + h);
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
    el('rect', {
      x: conn.x, y: conn.y, width: L.width, height: L.height, rx: 6,
      class: 'conn-box' + (sel ? ' selected' : '')
    }, g).addEventListener('mousedown', () => setSelection({ type: 'connector', id: conn.id }));

    const title = el('rect', { x: conn.x, y: conn.y, width: L.width, height: TITLE_H, rx: 6, class: 'conn-title-bar' }, g);
    title.addEventListener('mousedown', (e) => startDrag(e, 'connector', conn.id));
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

    el('rect', {
      x: t.x, y: t.y, width: TERM_W, height: TERM_H, rx: 5,
      class: 'term-box' + (sel ? ' selected' : '')
    }, g).addEventListener('mousedown', (e) => startDrag(e, 'terminal', t.id));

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

  function drawNode(state, n) {
    const g = el('g', { class: 'node-group', 'data-id': n.id }, entsEl);
    const sel = isSelected('node', n.id);

    el('circle', {
      cx: n.x, cy: n.y, r: NODE_R,
      class: 'node-box node-' + n.type + (sel ? ' selected' : '')
    }, g).addEventListener('mousedown', (e) => startDrag(e, 'node', n.id));

    const m = HSymbols.renderNode(n.type, n.x, n.y, 0.85);
    const inner = el('g', { class: 'node-symbol' }, g);
    inner.innerHTML = m.svg;
    inner.style.pointerEvents = 'none';

    const lab = el('text', { x: n.x, y: n.y - NODE_R - 6, class: 'node-ref', 'text-anchor': 'middle' }, g);
    lab.textContent = n.refDes;
    lab.style.pointerEvents = 'none';

    const port = el('circle', {
      cx: n.x, cy: n.y, r: NODE_R + 3,
      class: 'node-port' + (isPending('node', n.id, undefined) ? ' pending' : '')
    }, g);
    port.addEventListener('mousedown', (e) => onPortClick(e, 'node', n.id, undefined));
    el('title', {}, port).textContent = HSchema.labelOf(HSchema.NODE_TYPES, n.type)
      + ' — bağlantı eklemek için tıklayın';
  }

  function drawComponent(state, c) {
    const g = el('g', { class: 'comp-group', 'data-id': c.id }, entsEl);
    const sel = isSelected('component', c.id);

    el('rect', {
      x: c.x, y: c.y, width: COMP_W, height: COMP_H, rx: 5,
      class: 'comp-box' + (sel ? ' selected' : '')
    }, g).addEventListener('mousedown', (e) => startDrag(e, 'component', c.id));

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
    const a = endpointPos(state, w.endA);
    const b = endpointPos(state, w.endB);
    const na = normalOf(a.side);
    const nb = normalOf(b.side);
    const dist = Math.max(46, Math.hypot(b.x - a.x, b.y - a.y) * 0.38);
    const c1 = { x: a.x + na.nx * dist, y: a.y + na.ny * dist };
    const c2 = { x: b.x + nb.nx * dist, y: b.y + nb.ny * dist };
    const d = 'M ' + a.x + ' ' + a.y + ' C ' + c1.x + ' ' + c1.y + ', ' + c2.x + ' ' + c2.y + ', ' + b.x + ' ' + b.y;

    const g = el('g', { class: 'wire-group', 'data-id': w.id }, wiresEl);
    const st = wireStyle(state, w, index);
    const sel = isSelected('wire', w.id);

    /* Tıklama alanı (görünmez kalın hat) */
    const hit = el('path', { d: d, class: 'wire-hit' }, g);
    hit.addEventListener('mousedown', (e) => { e.stopPropagation(); setSelection({ type: 'wire', id: w.id }); });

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

  function deleteSelection() {
    if (!selection) return false;
    const state = getState();
    if (selection.type === 'wire') HSchema.removeWire(state, selection.id);
    else HSchema.removeEntity(state, selection.type, selection.id);
    selection = null;
    if (onSelectionChange) onSelectionChange(null);
    onChange('sil');
    return true;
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
      if (e.target === svg || e.target === gridEl || e.target.parentNode === gridEl) {
        if (pendingFrom) cancelPending();
        else setSelection(null);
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

    view.panX = 40;
    view.panY = 40;
    applyView();
    render();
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
    init, render, renderSvg, setSelection, getSelection, deleteSelection,
    addConnector, addTerminal, addNode, addComponent,
    cancelPending, fitToView, onShown, setZoom, zoomAt, setGrid, setSnap, getView,
    computeLayout, endpointPos
  };
})();

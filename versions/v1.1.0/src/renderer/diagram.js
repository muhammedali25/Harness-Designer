/* Harness Designer - Page 1 diagram editor (SVG drag&drop) */
(function () {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const CONN_WIDTH = 220;
  const TITLE_H = 28;
  const PAD_TOP = 10;
  const PAD_BOTTOM = 10;
  const ROW_H = 18;
  const LOOSE_W = 150;
  const LOOSE_H = 44;

  let svg, getState, onChange, onEdit;
  let selection = null; // { type: 'connector'|'looseEnd'|'wire', id }
  let pendingFrom = null; // { kind, refId, pinId }
  let dragInfo = null; // { type, id, dx, dy }

  function el(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
    if (parent) parent.appendChild(e);
    return e;
  }

  /* Kutunun kaba olculeri - taraf atamasindan bagimsiz, boylece
     merkez hesabi kendini tekrar cagirmaz. */
  function baseBox(conn) {
    const rows = Math.max(conn.pins.length, 1);
    return { width: CONN_WIDTH, height: TITLE_H + PAD_TOP + rows * ROW_H + PAD_BOTTOM };
  }

  function connectorCenter(conn) {
    const b = baseBox(conn);
    return { x: conn.x + b.width / 2, y: conn.y + b.height / 2 };
  }

  function endpointCenter(state, end) {
    if (!end) return null;
    if (end.kind === 'connector') {
      const c = HState.findConnector(state, end.refId);
      return c ? connectorCenter(c) : null;
    }
    const le = HState.findLooseEnd(state, end.refId);
    return le ? { x: le.x + LOOSE_W / 2, y: le.y + LOOSE_H / 2 } : null;
  }

  /* Her pin, bagli oldugu hedefin bulundugu yone gore kutunun
     ilgili kenarina yerlesir (sag / sol / ust / alt). */
  function computeConnectorLayout(state, conn) {
    const base = baseBox(conn);
    const self = connectorCenter(conn);
    const sides = { left: [], right: [], top: [], bottom: [] };

    conn.pins.forEach((p) => {
      let target = null;
      if (state) {
        const wire = state.wires.find((w) =>
          (w.endA.kind === 'connector' && w.endA.refId === conn.id && w.endA.pinId === p.id) ||
          (w.endB.kind === 'connector' && w.endB.refId === conn.id && w.endB.pinId === p.id));
        if (wire) {
          const other = (wire.endA.kind === 'connector' && wire.endA.refId === conn.id && wire.endA.pinId === p.id)
            ? wire.endB : wire.endA;
          target = endpointCenter(state, other);
        }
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
    const width = Math.max(base.width, hSlots * 70);

    return { width, height, rows: vRows, sides, left: sides.left, right: sides.right };
  }

  function pinScreenPos(state, conn, pinId) {
    const layout = computeConnectorLayout(state, conn);
    const s = layout.sides;

    const li = s.left.findIndex((p) => p.id === pinId);
    if (li >= 0) return { x: conn.x, y: conn.y + TITLE_H + PAD_TOP + li * ROW_H + ROW_H / 2 };

    const ri = s.right.findIndex((p) => p.id === pinId);
    if (ri >= 0) return { x: conn.x + layout.width, y: conn.y + TITLE_H + PAD_TOP + ri * ROW_H + ROW_H / 2 };

    const ti = s.top.findIndex((p) => p.id === pinId);
    if (ti >= 0) return { x: conn.x + (ti + 0.5) * (layout.width / s.top.length), y: conn.y };

    const bi = s.bottom.findIndex((p) => p.id === pinId);
    if (bi >= 0) return { x: conn.x + (bi + 0.5) * (layout.width / s.bottom.length), y: conn.y + layout.height };

    return { x: conn.x, y: conn.y };
  }

  function endpointScreenPos(state, end) {
    if (end.kind === 'connector') {
      const c = HState.findConnector(state, end.refId);
      if (!c) return { x: 0, y: 0 };
      return pinScreenPos(state, c, end.pinId);
    }
    const le = HState.findLooseEnd(state, end.refId);
    if (!le) return { x: 0, y: 0 };
    return { x: le.x, y: le.y + LOOSE_H / 2 };
  }

  function clearWiresForRef(state, kind, id) {
    state.wires = state.wires.filter((w) => !(w.endA.kind === kind && w.endA.refId === id) && !(w.endB.kind === kind && w.endB.refId === id));
  }

  function setSelection(sel) {
    selection = sel;
    render();
  }

  function cancelPending() {
    pendingFrom = null;
    render();
  }

  function svgPoint(evt) {
    const rect = svg.getBoundingClientRect();
    return { x: evt.clientX - rect.left + svg.parentElement.scrollLeft, y: evt.clientY - rect.top + svg.parentElement.scrollTop };
  }

  function onPinClick(evt, kind, refId, pinId) {
    evt.stopPropagation();
    const state = getState();
    const thisEnd = { kind, refId, pinId: pinId || undefined };
    if (!pendingFrom) {
      pendingFrom = thisEnd;
      render();
      return;
    }
    const same = pendingFrom.kind === thisEnd.kind && pendingFrom.refId === thisEnd.refId && pendingFrom.pinId === thisEnd.pinId;
    if (same) {
      pendingFrom = null;
      render();
      return;
    }
    const wire = HState.addWire(state, { endA: pendingFrom, endB: thisEnd });
    pendingFrom = null;
    onChange();
    setSelection({ type: 'wire', id: wire.id });
  }

  function startDrag(evt, type, id) {
    evt.preventDefault();
    evt.stopPropagation();
    const state = getState();
    const obj = type === 'connector' ? HState.findConnector(state, id) : HState.findLooseEnd(state, id);
    if (!obj) return;
    const pt = svgPoint(evt);
    dragInfo = { type, id, dx: pt.x - obj.x, dy: pt.y - obj.y };
    setSelection({ type, id });
    document.addEventListener('mousemove', onDragMove);
    document.addEventListener('mouseup', onDragEnd);
  }

  function onDragMove(evt) {
    if (!dragInfo) return;
    const state = getState();
    const obj = dragInfo.type === 'connector' ? HState.findConnector(state, dragInfo.id) : HState.findLooseEnd(state, dragInfo.id);
    if (!obj) return;
    const pt = svgPoint(evt);
    obj.x = Math.max(0, Math.round(pt.x - dragInfo.dx));
    obj.y = Math.max(0, Math.round(pt.y - dragInfo.dy));
    render();
  }

  function onDragEnd() {
    dragInfo = null;
    document.removeEventListener('mousemove', onDragMove);
    document.removeEventListener('mouseup', onDragEnd);
    onChange(true);
  }

  function onCanvasMouseMove(evt) {
    if (!pendingFrom) return;
    const state = getState();
    const from = endpointScreenPos(state, pendingFrom);
    const pt = svgPoint(evt);
    let tmp = svg.querySelector('#pendingWireLine');
    if (!tmp) tmp = el('path', { id: 'pendingWireLine', class: 'pending-wire-line' }, svg);
    tmp.setAttribute('d', `M ${from.x} ${from.y} L ${pt.x} ${pt.y}`);
  }

  function drawConnector(state, conn) {
    const layout = computeConnectorLayout(state, conn);
    const g = el('g', { class: 'conn-group', 'data-id': conn.id }, svg);
    const box = el('rect', {
      x: conn.x, y: conn.y, width: layout.width, height: layout.height, rx: 4,
      class: 'conn-box' + (selection && selection.type === 'connector' && selection.id === conn.id ? ' selected' : '')
    }, g);
    box.addEventListener('mousedown', (e) => setSelection({ type: 'connector', id: conn.id }));

    const titleBar = el('rect', { x: conn.x, y: conn.y, width: layout.width, height: TITLE_H, rx: 4, class: 'conn-title-bar' }, g);
    titleBar.addEventListener('mousedown', (e) => startDrag(e, 'connector', conn.id));

    const titleText = el('text', { x: conn.x + 10, y: conn.y + TITLE_H / 2 + 4, class: 'conn-title-text' }, g);
    titleText.textContent = `${conn.refDes}${conn.name ? '  ' + conn.name : ''}`;
    titleText.style.pointerEvents = 'none';

    const subText = el('text', { x: conn.x + layout.width - 8, y: conn.y + layout.height - 4, class: 'conn-sub-text', 'text-anchor': 'end' }, g);
    subText.textContent = `${conn.gender}${conn.partNumber ? ' | ' + conn.partNumber : ''}`;

    const bootInfo = [];
    if (conn.bootType && conn.bootType !== 'Yok') bootInfo.push(conn.bootType.split(' (')[0]);
    if (conn.breakoutMm) bootInfo.push(`Dal: ${conn.breakoutMm}mm`);
    if (bootInfo.length) {
      const bootText = el('text', { x: conn.x + 8, y: conn.y + layout.height + 12, class: 'conn-boot-text' }, g);
      bootText.textContent = bootInfo.join(' | ');
    }

    conn.pins.forEach((p) => {
      const pos = pinScreenPos(state, conn, p.id);
      const dot = el('circle', { cx: pos.x, cy: pos.y, r: 4.5, class: 'pin-dot' + (isPending('connector', conn.id, p.id) ? ' pending' : '') }, g);
      dot.addEventListener('mousedown', (e) => onPinClick(e, 'connector', conn.id, p.id));

      const s = layout.sides;
      const isLeft = s.left.some((x) => x.id === p.id);
      const isRight = s.right.some((x) => x.id === p.id);
      const isTop = s.top.some((x) => x.id === p.id);

      let tx, ty1, ty2, anchor;
      if (isLeft) { tx = conn.x + 8; ty1 = pos.y - 2; ty2 = pos.y + 8; anchor = 'start'; }
      else if (isRight) { tx = conn.x + layout.width - 8; ty1 = pos.y - 2; ty2 = pos.y + 8; anchor = 'end'; }
      else if (isTop) { tx = pos.x; ty1 = pos.y - 14; ty2 = pos.y - 5; anchor = 'middle'; }
      else { tx = pos.x; ty1 = pos.y + 13; ty2 = pos.y + 22; anchor = 'middle'; }

      const label = el('text', { x: tx, y: ty1, class: 'pin-label', 'text-anchor': anchor }, g);
      label.textContent = `${p.num}`;
      const sig = el('text', { x: tx, y: ty2, class: 'pin-signal', 'text-anchor': anchor }, g);
      sig.textContent = p.signal || '(sinyal atanmadi)';
    });
  }

  function isPending(kind, refId, pinId) {
    return pendingFrom && pendingFrom.kind === kind && pendingFrom.refId === refId && pendingFrom.pinId === pinId;
  }

  function drawLooseEnd(state, le) {
    const g = el('g', { class: 'loose-group', 'data-id': le.id }, svg);
    const shape = el('rect', {
      x: le.x, y: le.y, width: LOOSE_W, height: LOOSE_H, rx: 6,
      class: 'loose-shape' + (selection && selection.type === 'looseEnd' && selection.id === le.id ? ' selected' : '')
    }, g);
    shape.addEventListener('mousedown', (e) => startDrag(e, 'looseEnd', le.id));

    const t1 = el('text', { x: le.x + 20, y: le.y + 18, class: 'loose-text' }, g);
    t1.textContent = le.refDes;
    t1.style.fontWeight = '700';
    const t2 = el('text', { x: le.x + 20, y: le.y + 32, class: 'loose-text' }, g);
    t2.textContent = le.terminationType;

    const dot = el('circle', { cx: le.x, cy: le.y + LOOSE_H / 2, r: 5, class: 'pin-dot' + (isPending('looseEnd', le.id, undefined) ? ' pending' : '') }, g);
    dot.addEventListener('mousedown', (e) => onPinClick(e, 'looseEnd', le.id, undefined));
  }

  /* Pinin cikis normali: hangi kenardaysa o yone dogru. */
  function endpointNormal(state, end, pos) {
    if (!end || end.kind !== 'connector') return { nx: -1, ny: 0 };
    const c = HState.findConnector(state, end.refId);
    if (!c) return { nx: 1, ny: 0 };
    const layout = computeConnectorLayout(state, c);
    const s = layout.sides;
    if (s.left.some((p) => p.id === end.pinId)) return { nx: -1, ny: 0 };
    if (s.right.some((p) => p.id === end.pinId)) return { nx: 1, ny: 0 };
    if (s.top.some((p) => p.id === end.pinId)) return { nx: 0, ny: -1 };
    return { nx: 0, ny: 1 };
  }

  function drawWire(state, wire, index) {
    const a = endpointScreenPos(state, wire.endA);
    const b = endpointScreenPos(state, wire.endB);
    const na = endpointNormal(state, wire.endA, a);
    const nb = endpointNormal(state, wire.endB, b);
    const dist = Math.max(50, Math.hypot(b.x - a.x, b.y - a.y) * 0.4);
    const c1 = { x: a.x + na.nx * dist, y: a.y + na.ny * dist };
    const c2 = { x: b.x + nb.nx * dist, y: b.y + nb.ny * dist };
    const midX = (a.x + b.x) / 2;
    const path = `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`;
    const g = el('g', { class: 'wire-group', 'data-id': wire.id }, svg);
    const line = el('path', { d: path, class: 'wire-line' + (selection && selection.type === 'wire' && selection.id === wire.id ? ' selected' : '') }, g);
    line.addEventListener('mousedown', (e) => { e.stopPropagation(); setSelection({ type: 'wire', id: wire.id }); });

    const label = HState.computeWireLabel(state, wire);
    const midY = (a.y + b.y) / 2;
    const textEl = el('text', { x: midX, y: midY - 4, class: 'wire-label', 'text-anchor': 'middle' }, g);
    textEl.textContent = label;
    const bbox = { w: Math.max(30, label.length * 5.6), h: 12 };
    const bg = el('rect', { x: midX - bbox.w / 2, y: midY - 4 - 10, width: bbox.w, height: bbox.h, class: 'wire-label-bg' }, g);
    g.insertBefore(bg, textEl);

    const balloonX = midX + bbox.w / 2 + 12;
    const balloonY = midY - 9;
    el('circle', { cx: balloonX, cy: balloonY, r: 8, class: 'balloon-circle' }, g);
    const bt = el('text', { x: balloonX, y: balloonY + 3.5, class: 'balloon-text', 'text-anchor': 'middle' }, g);
    bt.textContent = index + 1;

    const lenText = el('text', { x: midX, y: midY + 12, class: 'wire-dim-text', 'text-anchor': 'middle' }, g);
    lenText.textContent = `${wire.lengthMm} mm${wire.awg ? ' | AWG' + wire.awg : ''}`;
  }

  function renderSvg() {
    if (!svg) return;
    const state = getState();
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    state.wires.forEach((w, i) => drawWire(state, w, i));
    state.connectors.forEach((c) => drawConnector(state, c));
    state.looseEnds.forEach((l) => drawLooseEnd(state, l));
  }

  function render() {
    renderSvg();
    renderInspector();
  }

  // ---------------- Inspector ----------------
  function fld(labelText, inputEl) {
    const wrap = document.createElement('div');
    const lab = document.createElement('label');
    lab.textContent = labelText;
    wrap.appendChild(lab);
    wrap.appendChild(inputEl);
    return wrap;
  }

  function textInput(value, onInput) {
    const i = document.createElement('input');
    i.type = 'text';
    i.value = value || '';
    i.addEventListener('input', () => onInput(i.value));
    return i;
  }

  function numberInput(value, onInput) {
    const i = document.createElement('input');
    i.type = 'number';
    i.value = value != null ? value : '';
    i.addEventListener('input', () => onInput(i.value));
    return i;
  }

  function numberInputOnCommit(value, onCommit) {
    const i = document.createElement('input');
    i.type = 'number';
    i.value = value != null ? value : '';
    i.addEventListener('change', () => onCommit(i.value));
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); });
    return i;
  }

  function selectInput(options, value, onInput) {
    const s = document.createElement('select');
    options.forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o; opt.textContent = o;
      if (o === value) opt.selected = true;
      s.appendChild(opt);
    });
    s.addEventListener('change', () => onInput(s.value));
    return s;
  }

  function textArea(value, onInput) {
    const t = document.createElement('textarea');
    t.value = value || '';
    t.addEventListener('input', () => onInput(t.value));
    return t;
  }

  function renderInspector() {
    const box = document.getElementById('inspector');
    box.innerHTML = '';
    const state = getState();

    if (!selection) {
      const empty = document.createElement('div');
      empty.className = 'inspector-empty';
      empty.textContent = 'Duzenlemek icin bir konektor, acik uc veya kablo secin.';
      box.appendChild(empty);
      return;
    }

    if (selection.type === 'connector') {
      const conn = HState.findConnector(state, selection.id);
      if (!conn) { selection = null; return renderInspector(); }
      const h = document.createElement('h3'); h.textContent = 'Konektor: ' + conn.refDes;
      box.appendChild(h);
      /* Kutuphaneden secim: parca no, uretici, sembol ve buson otomatik dolar */
      const libSel = document.createElement('select');
      const none = document.createElement('option');
      none.value = ''; none.textContent = '- Kutuphaneden sec -';
      libSel.appendChild(none);
      HConnDB.all().forEach((e) => {
        const o = document.createElement('option');
        o.value = e.id; o.textContent = e.name + (e.manufacturer ? ' | ' + e.manufacturer : '');
        if (conn.libraryId === e.id) o.selected = true;
        libSel.appendChild(o);
      });
      libSel.addEventListener('change', () => {
        const e = HConnDB.findById(libSel.value);
        if (!e) { conn.libraryId = ''; onChange(); render(); return; }
        conn.libraryId = e.id;
        conn.symbol = e.symbol;
        if (e.manufacturer) conn.manufacturer = e.manufacturer;
        if (e.partPattern && !conn.partNumber) conn.partNumber = e.partPattern;
        if (e.gender && e.gender !== '-') conn.gender = e.gender;
        if (e.defaultBoot) conn.bootType = e.defaultBoot;
        onChange(); render();
      });
      box.appendChild(fld('Kutuphane Kaydi', libSel));

      const symSel2 = document.createElement('select');
      Object.keys(HConnDB.SYMBOLS).forEach((k) => {
        const o = document.createElement('option');
        o.value = k; o.textContent = HConnDB.SYMBOLS[k].label;
        if ((conn.symbol || 'circular-plug') === k) o.selected = true;
        symSel2.appendChild(o);
      });
      symSel2.addEventListener('change', () => { conn.symbol = symSel2.value; onChange(); render(); });
      box.appendChild(fld('Cizim Sembolu', symSel2));

      box.appendChild(fld('Referans (Ref Des)', textInput(conn.refDes, (v) => { conn.refDes = v; onEdit(); renderSvg(); })));
      box.appendChild(fld('Adi / Islevi', textInput(conn.name, (v) => { conn.name = v; onEdit(); renderSvg(); })));
      box.appendChild(fld('Parca Numarasi', textInput(conn.partNumber, (v) => { conn.partNumber = v; onEdit(); renderSvg(); })));
      box.appendChild(fld('Uretici', textInput(conn.manufacturer, (v) => { conn.manufacturer = v; onEdit(); })));
      box.appendChild(fld('Cinsiyet', selectInput(['Erkek (Pin)', 'Disi (Socket)'], conn.gender, (v) => { conn.gender = v; onChange(); render(); })));
      box.appendChild(fld('Pin Sayisi', numberInputOnCommit(conn.pinCount, (v) => { HState.resizeConnectorPins(conn, parseInt(v, 10) || 1); onChange(); render(); })));
      box.appendChild(fld('Gorunus Yonu', selectInput(HState.VIEW_DIRECTIONS, conn.viewDirection, (v) => { conn.viewDirection = v; onEdit(); renderSvg(); })));

      const sideHint = document.createElement('div');
      sideHint.style.cssText = 'font-size:10.5px;color:#5a6b7a;background:#eef4ff;border:1px dashed #a9c6ee;padding:5px 7px;border-radius:3px;margin-top:8px';
      sideHint.textContent = 'Pinler, bagli olduklari hedefin bulundugu kenara (sag/sol/ust/alt) otomatik yerlesir.';
      box.appendChild(sideHint);

      const mfgLabel = document.createElement('div'); mfgLabel.className = 'section-title'; mfgLabel.style.fontSize = '12px'; mfgLabel.style.margin = '10px 0 4px'; mfgLabel.textContent = 'Sonlandirma / Buson Bilgileri';
      box.appendChild(mfgLabel);
      box.appendChild(fld('Buson (Boot) Tipi', selectInput(HState.BOOT_TYPES, conn.bootType, (v) => { conn.bootType = v; onChange(); render(); })));
      box.appendChild(fld('Buson Parca No', textInput(conn.bootPartNumber, (v) => { conn.bootPartNumber = v; onEdit(); })));
      box.appendChild(fld('Backshell Parca No', textInput(conn.backshellPartNumber, (v) => { conn.backshellPartNumber = v; onEdit(); })));

      const row2c = document.createElement('div'); row2c.className = 'row2';
      const brk = document.createElement('div'); brk.appendChild(fld('Dal Mesafesi (mm)', numberInput(conn.breakoutMm, (v) => { conn.breakoutMm = v; onEdit(); })));
      const strp = document.createElement('div'); strp.appendChild(fld('Soyma Boyu (mm)', numberInput(conn.stripLengthMm, (v) => { conn.stripLengthMm = v; onEdit(); })));
      row2c.appendChild(brk); row2c.appendChild(strp);
      box.appendChild(row2c);

      const pinsLabel = document.createElement('div'); pinsLabel.className = 'section-title'; pinsLabel.style.fontSize = '12px'; pinsLabel.style.margin = '10px 0 4px'; pinsLabel.textContent = 'Pin Sinyal Isimleri';
      box.appendChild(pinsLabel);
      const table = document.createElement('table'); table.className = 'pin-table';
      const thead = document.createElement('tr');
      ['Pin', 'Sinyal Adi'].forEach((t) => { const th = document.createElement('th'); th.textContent = t; thead.appendChild(th); });
      table.appendChild(thead);
      conn.pins.forEach((p) => {
        const tr = document.createElement('tr');
        const tdNum = document.createElement('td'); tdNum.textContent = p.num;
        const tdSig = document.createElement('td');
        const inp = document.createElement('input'); inp.type = 'text'; inp.value = p.signal || '';
        inp.placeholder = 'orn. ADC1_GND';
        inp.addEventListener('input', () => { p.signal = inp.value; onEdit(); renderSvg(); });
        tdSig.appendChild(inp);
        tr.appendChild(tdNum); tr.appendChild(tdSig);
        table.appendChild(tr);
      });
      box.appendChild(table);

      const del = document.createElement('button'); del.className = 'danger-btn'; del.textContent = 'Konektoru Sil';
      del.addEventListener('click', () => {
        state.connectors = state.connectors.filter((c) => c.id !== conn.id);
        clearWiresForRef(state, 'connector', conn.id);
        selection = null;
        onChange();
        render();
      });
      box.appendChild(del);
      return;
    }

    if (selection.type === 'looseEnd') {
      const le = HState.findLooseEnd(state, selection.id);
      if (!le) { selection = null; return renderInspector(); }
      const h = document.createElement('h3'); h.textContent = 'Acik Uc: ' + le.refDes;
      box.appendChild(h);
      box.appendChild(fld('Referans (Ref Des)', textInput(le.refDes, (v) => { le.refDes = v; onEdit(); renderSvg(); })));
      box.appendChild(fld('Sonlandirma Tipi', selectInput(HState.TERMINATION_TYPES, le.terminationType, (v) => { le.terminationType = v; onChange(); render(); })));
      box.appendChild(fld('Sinyal Adi', textInput(le.signal, (v) => { le.signal = v; onEdit(); renderSvg(); })));

      const del = document.createElement('button'); del.className = 'danger-btn'; del.textContent = 'Acik Ucu Sil';
      del.addEventListener('click', () => {
        state.looseEnds = state.looseEnds.filter((l) => l.id !== le.id);
        clearWiresForRef(state, 'looseEnd', le.id);
        selection = null;
        onChange();
        render();
      });
      box.appendChild(del);
      return;
    }

    if (selection.type === 'wire') {
      const wire = state.wires.find((w) => w.id === selection.id);
      if (!wire) { selection = null; return renderInspector(); }
      const h = document.createElement('h3'); h.textContent = 'Kablo Baglantisi';
      box.appendChild(h);

      const a = HState.endpointInfo(state, wire.endA);
      const b = HState.endpointInfo(state, wire.endB);
      const info = document.createElement('div'); info.style.fontSize = '11.5px'; info.style.color = '#46566a';
      info.textContent = `${a.label}  ->  ${b.label}`;
      box.appendChild(info);

      const computed = document.createElement('div'); computed.className = 'computed-label';
      computed.textContent = 'Baglanti Adi: ' + HState.computeWireLabel(state, wire);
      box.appendChild(computed);

      const ovRow = document.createElement('div'); ovRow.className = 'checkbox-row';
      const ovChk = document.createElement('input'); ovChk.type = 'checkbox'; ovChk.checked = wire.labelOverride;
      ovChk.addEventListener('change', () => { wire.labelOverride = ovChk.checked; if (ovChk.checked && !wire.label) wire.label = HState.computeWireLabel(state, wire); onChange(); render(); });
      const ovLab = document.createElement('label'); ovLab.style.margin = '0'; ovLab.textContent = 'Baglanti adini elle belirle';
      ovRow.appendChild(ovChk); ovRow.appendChild(ovLab);
      box.appendChild(ovRow);
      if (wire.labelOverride) {
        box.appendChild(fld('Ozel Baglanti Adi', textInput(wire.label, (v) => { wire.label = v; onEdit(); renderSvg(); })));
      }

      box.appendChild(fld('Kablo Tipi', selectInput(HState.CABLE_TYPES, wire.cableType, (v) => { wire.cableType = v; onChange(); render(); })));

      const row2 = document.createElement('div'); row2.className = 'row2';
      const awgWrap = document.createElement('div'); awgWrap.appendChild(fld('AWG', selectInput(HState.AWG_OPTIONS, wire.awg, (v) => { wire.awg = v; onEdit(); })));
      const lenWrap = document.createElement('div'); lenWrap.appendChild(fld('Uzunluk (mm)', numberInput(wire.lengthMm, (v) => { wire.lengthMm = v; onEdit(); })));
      row2.appendChild(awgWrap); row2.appendChild(lenWrap);
      box.appendChild(row2);

      box.appendChild(fld('Renk', textInput(wire.color, (v) => { wire.color = v; onEdit(); })));
      box.appendChild(fld('Parca Numarasi (Kablo)', textInput(wire.partNumber, (v) => { wire.partNumber = v; onEdit(); })));
      box.appendChild(fld('Kilif / Koruma', selectInput(HState.SLEEVE_TYPES, wire.sleeveType, (v) => { wire.sleeveType = v; onEdit(); })));
      box.appendChild(fld('Kablo Etiketi (Marker)', textInput(wire.markerText, (v) => { wire.markerText = v; onEdit(); })));

      const shRow = document.createElement('div'); shRow.className = 'checkbox-row';
      const shChk = document.createElement('input'); shChk.type = 'checkbox'; shChk.checked = wire.shielded;
      shChk.addEventListener('change', () => { wire.shielded = shChk.checked; onChange(); });
      const shLab = document.createElement('label'); shLab.style.margin = '0'; shLab.textContent = 'Ekranli (Shielded)';
      shRow.appendChild(shChk); shRow.appendChild(shLab);
      box.appendChild(shRow);

      box.appendChild(fld('Montaj / Ozel Notu', textArea(wire.notes, (v) => { wire.notes = v; onEdit(); })));

      const del = document.createElement('button'); del.className = 'danger-btn'; del.textContent = 'Baglantiyi Sil';
      del.addEventListener('click', () => {
        state.wires = state.wires.filter((w) => w.id !== wire.id);
        selection = null;
        onChange();
        render();
      });
      box.appendChild(del);
      return;
    }
  }

  function addConnectorPrompt() {
    const state = getState();
    const conn = HState.addConnector(state, {
      refDes: `J${state.connectors.length + 1}`,
      x: 80 + (state.connectors.length % 5) * 40,
      y: 80 + Math.floor(state.connectors.length / 5) * 260,
      pinCount: 2
    });
    onChange();
    setSelection({ type: 'connector', id: conn.id });
  }

  function addLooseEndPrompt() {
    const state = getState();
    const le = HState.addLooseEnd(state, {
      refDes: `FE${state.looseEnds.length + 1}`,
      x: 400 + (state.looseEnds.length % 4) * 40,
      y: 500 + Math.floor(state.looseEnds.length / 4) * 80
    });
    onChange();
    setSelection({ type: 'looseEnd', id: le.id });
  }

  function init(opts) {
    svg = opts.svg;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
    svg.addEventListener('mousemove', onCanvasMouseMove);
    svg.addEventListener('mousedown', (e) => {
      if (e.target === svg) {
        if (pendingFrom) cancelPending();
        else setSelection(null);
      }
    });
    document.getElementById('btnAddConnector').addEventListener('click', addConnectorPrompt);
    document.getElementById('btnAddLooseEnd').addEventListener('click', addLooseEndPrompt);
    const cancelBtn = document.getElementById('btnCancelWire');
    svg.parentElement.addEventListener('mousemove', () => {
      cancelBtn.style.display = pendingFrom ? 'inline-block' : 'none';
    });
    cancelBtn.addEventListener('click', cancelPending);
    render();
  }

  window.HDiagram = { init, render, renderSvg, setSelection };
})();

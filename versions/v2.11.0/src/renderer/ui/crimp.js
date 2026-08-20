/* Harness Designer - Kıvırma (Crimp) Çizelgesi
 *
 * Üretim sahasının ihtiyacı olan sayfa: her kıvrılacak uç için kontak, alet,
 * pozisyoner, soyma boyu ve kabul kriteri tek tabloda. Ayrıca hangi aletlerin
 * hazırlanacağını gösteren alet listesi ve kontak sipariş özeti.
 *
 * Veri kaynakları: pin.contactSize / contactPN / crimpTool (elle girilebilir),
 * eksikse HContacts referans tablosundan tamamlanır; kabul kriterleri
 * HCrimpSpec'ten gelir.
 */
(function () {
  let container, getState, onChange, onEdit;

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* Bir pine bağlı ilk kablonun AWG ve parça numarası */
  function wireAt(state, conn, pin) {
    const ws = HSchema.wiresAtPin(state, 'connector', conn.id, pin.id);
    return ws.length ? ws[0] : null;
  }

  /* Kıvırma çizelgesi satırlarını üretir. */
  function buildRows(state) {
    const rows = [];

    state.connectors.forEach((c) => {
      const isSocket = c.gender === 'socket';
      HSchema.signalPins(c).forEach((p) => {
        const w = wireAt(state, c, p);
        if (!w) return;                                  // boş kavite kıvrılmaz
        const awg = HSchema.wireAwg(state, w);
        const size = p.contactSize || HContacts.suggestSize(awg) || '';
        const tool = p.crimpTool || (size ? HContacts.toolFor(size).tool : '');
        const positioner = size ? HContacts.toolFor(size).positioner : '';
        const pn = p.contactPN || (size ? HContacts.partNumberFor(size, isSocket ? 'socket' : 'pin') : '');
        const compat = size && awg ? HContacts.isCompatible(size, awg) : null;

        rows.push({
          kind: 'connector',
          entity: c, pin: p, wire: w,
          refDes: c.refDes,
          cavity: p.num,
          signal: p.signal || '',
          contactType: isSocket ? 'Soket' : 'Pim',
          size, pn, tool, positioner, awg,
          wirePN: w.partNumber || '',
          color: HColors.codeLabel(HSchema.wireColor(state, w)),
          strip: HCrimpSpec.stripLengthLabel(size),
          pull: HCrimpSpec.pullForceLabel(awg),
          mismatch: compat === false,
          fromPin: true
        });
      });
    });

    /* Terminaller de kıvrılır */
    state.terminals.forEach((t) => {
      const ws = HSchema.wiresAtEntity(state, 'terminal', t.id);
      if (!ws.length) return;
      const w = ws[0];
      const awg = HSchema.wireAwg(state, w);
      rows.push({
        kind: 'terminal',
        entity: t, pin: null, wire: w,
        refDes: t.refDes,
        cavity: '—',
        signal: t.signal || '',
        contactType: HSchema.labelOf(HSchema.TERMINAL_TYPES, t.type).split(' (')[0],
        size: t.awgRange || '',
        pn: t.partNumber || '',
        tool: t.crimpTool || '',
        positioner: '',
        awg,
        wirePN: w.partNumber || '',
        color: HColors.codeLabel(HSchema.wireColor(state, w)),
        strip: '—',
        pull: HCrimpSpec.pullForceLabel(awg),
        mismatch: false,
        fromPin: false
      });
    });

    /* Ek noktaları (splice) da kıvrılan bağlantılardır */
    state.nodes.filter((n) => n.type === 'splice').forEach((n) => {
      const ws = HSchema.wiresAtEntity(state, 'node', n.id);
      if (!ws.length) return;
      const awg = HSchema.wireAwg(state, ws[0]);
      rows.push({
        kind: 'splice',
        entity: n, pin: null, wire: ws[0],
        refDes: n.refDes,
        cavity: ws.length + ' damar',
        signal: '',
        contactType: HSchema.labelOf(HSchema.SPLICE_METHODS, n.method).split(' (')[0],
        size: '', pn: n.partNumber || '', tool: '', positioner: '',
        awg, wirePN: '', color: '',
        strip: '—',
        pull: HCrimpSpec.pullForceLabel(awg),
        mismatch: false,
        fromPin: false
      });
    });

    return rows;
  }

  /* Hazırlanacak alet listesi */
  function toolSummary(rows) {
    const map = {};
    rows.forEach((r) => {
      if (!r.tool) return;
      const key = r.tool + '|' + (r.positioner || '');
      if (!map[key]) map[key] = { tool: r.tool, positioner: r.positioner, count: 0, sizes: [] };
      map[key].count++;
      if (r.size && map[key].sizes.indexOf(r.size) < 0) map[key].sizes.push(r.size);
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }

  /* Kontak sipariş özeti */
  function contactSummary(rows) {
    const map = {};
    rows.filter((r) => r.fromPin).forEach((r) => {
      const key = (r.pn || 'PN-YOK') + '|' + r.size + '|' + r.contactType;
      if (!map[key]) map[key] = { pn: r.pn, size: r.size, type: r.contactType, count: 0, refs: [] };
      map[key].count++;
      if (map[key].refs.indexOf(r.refDes) < 0) map[key].refs.push(r.refDes);
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }

  function toCsv(state) {
    const rows = buildRows(state);
    const head = ['Ref Des', 'Kavite', 'Sinyal', 'Kontak Tipi', 'Boyut', 'Kontak P/N',
      'AWG', 'Kablo P/N', 'Renk', 'Soyma Boyu', 'Kıvırma Aleti', 'Pozisyoner', 'Asgari Çekme Kuvveti'];
    const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [head.map(esc).join(';')];
    rows.forEach((r) => {
      lines.push([r.refDes, r.cavity, r.signal, r.contactType, r.size, r.pn,
        r.awg, r.wirePN, r.color, r.strip, r.tool, r.positioner, r.pull].map(esc).join(';'));
    });
    return '﻿' + lines.join('\r\n');
  }

  /* ================= Çizim ================= */

  function render() {
    const state = getState();
    container.innerHTML = '';
    const rows = buildRows(state);

    const header = h('div', 'panel-header');
    const left = h('div');
    left.appendChild(h('h2', null, 'Kıvırma Çizelgesi'));
    left.appendChild(h('div', 'panel-sub',
      rows.length + ' kıvrılacak uç · ' + toolSummary(rows).length + ' farklı alet kurulumu'));
    header.appendChild(left);

    const actions = h('div', 'panel-actions');
    const fillBtn = h('button', 'tbtn', 'Eksik Kontak Bilgilerini Doldur');
    fillBtn.title = 'Kontak boyutu, parça numarası ve kıvırma aletini bağlı kablonun AWG değerinden tamamlar.';
    fillBtn.addEventListener('click', () => {
      let n = 0;
      state.connectors.forEach((c) => {
        const isSocket = c.gender === 'socket';
        HSchema.signalPins(c).forEach((p) => {
          const w = wireAt(state, c, p);
          if (!w) return;
          const awg = HSchema.wireAwg(state, w);
          const size = p.contactSize || HContacts.suggestSize(awg);
          if (!size) return;
          let touched = false;
          if (!p.contactSize) { p.contactSize = size; touched = true; }
          if (!p.contactPN) { p.contactPN = HContacts.partNumberFor(size, isSocket ? 'socket' : 'pin'); touched = true; }
          if (!p.crimpTool) { p.crimpTool = HContacts.toolFor(size).tool; touched = true; }
          if (touched) n++;
        });
      });
      onChange('crimp-doldur');
      if (window.HApp) HApp.toast(n ? n + ' ucun kontak bilgisi tamamlandı.' : 'Tamamlanacak eksik bilgi yok.', n ? null : 'warn');
    });
    const csvBtn = h('button', 'tbtn', 'CSV');
    csvBtn.addEventListener('click', () => {
      const blob = new Blob([toCsv(state)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (state.meta.drawingNumber || 'harness').replace(/[^a-z0-9\-_]+/gi, '_') + '_KivirmaCizelgesi.csv';
      a.click();
      if (window.HApp) HApp.toast('Kıvırma çizelgesi CSV olarak indirildi.');
    });
    actions.appendChild(fillBtn); actions.appendChild(csvBtn);
    header.appendChild(actions);
    container.appendChild(header);

    container.appendChild(h('div', 'panel-hint',
      'Kontak parça numarası, kıvırma aleti ve pozisyoner girilmemişse M39029 / M22520 referans tablosundan ' +
      'tamamlanır ve italik gösterilir. Nihai seçim ile kabul kriterleri konektör üreticisinin veri sayfasından ' +
      've projenin kalite şartnamesinden doğrulanmalıdır.'));

    if (!rows.length) {
      container.appendChild(h('div', 'empty-note',
        'Kıvrılacak uç yok. Blok Şema sayfasında konektör pinlerine kablo bağladığınızda bu çizelge otomatik dolar.'));
      return;
    }

    const mismatches = rows.filter((r) => r.mismatch);
    if (mismatches.length) {
      const w = h('div', 'warn-banner');
      w.appendChild(h('span', null, '⚠'));
      w.appendChild(h('span', null, mismatches.length + ' uçta kontak boyutu ile kablo kesiti uyumsuz: ' +
        mismatches.map((r) => r.refDes + '-' + r.cavity).join(', ') +
        '. Kontak boyutunu ya da kablo AWG değerini düzeltin.'));
      container.appendChild(w);
    }

    /* --- Ana çizelge --- */
    const table = document.createElement('table');
    table.className = 'data-table';
    const thead = document.createElement('tr');
    ['#', 'Ref Des', 'Kavite', 'Sinyal', 'Kontak', 'Boyut', 'Kontak P/N', 'AWG', 'Renk',
      'Soyma Boyu', 'Kıvırma Aleti', 'Pozisyoner', 'Asgari Çekme'].forEach((t) => {
        const th = document.createElement('th'); th.textContent = t; thead.appendChild(th);
      });
    table.appendChild(thead);

    rows.forEach((r, i) => {
      const tr = document.createElement('tr');
      if (r.mismatch) tr.className = 'crimp-mismatch';

      const td = (v, cls) => { const e = document.createElement('td'); e.textContent = v; if (cls) e.className = cls; tr.appendChild(e); return e; };
      td(i + 1);
      td(r.refDes, 'b');
      td(r.cavity);
      td(r.signal || '—');
      td(r.contactType);
      td(r.size || '—');

      /* Kontak P/N — elle girilebilir (pinden geliyorsa) */
      const tdPn = document.createElement('td');
      if (r.fromPin) {
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.value = r.pin.contactPN || '';
        inp.placeholder = r.pn || '';
        if (!r.pin.contactPN && r.pn) inp.classList.add('inherited');
        inp.addEventListener('input', () => { r.pin.contactPN = inp.value; onEdit('kontak-pn'); });
        tdPn.appendChild(inp);
      } else {
        tdPn.textContent = r.pn || '—';
      }
      tr.appendChild(tdPn);

      td(r.awg || '—');
      td(r.color || '—');
      td(r.strip);

      /* Kıvırma aleti — elle girilebilir */
      const tdTool = document.createElement('td');
      if (r.fromPin) {
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.value = r.pin.crimpTool || '';
        inp.placeholder = r.tool || '';
        if (!r.pin.crimpTool && r.tool) inp.classList.add('inherited');
        inp.addEventListener('input', () => { r.pin.crimpTool = inp.value; onEdit('crimp-alet'); });
        tdTool.appendChild(inp);
      } else {
        tdTool.textContent = r.tool || '—';
      }
      tr.appendChild(tdTool);

      td(r.positioner || '—');
      td(r.pull);
      table.appendChild(tr);
    });
    container.appendChild(table);

    /* --- Alet listesi ve kontak özeti --- */
    const side = h('div', 'drawing-side');
    side.style.marginTop = '20px';

    const toolCol = h('div', 'drawing-col');
    toolCol.appendChild(h('div', 'section-title', 'Hazırlanacak Alet Listesi'));
    const tt = document.createElement('table');
    tt.className = 'data-table';
    const tth = document.createElement('tr');
    ['Kıvırma Aleti', 'Pozisyoner', 'Kontak Boyutu', 'Uç Adedi'].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; tth.appendChild(th);
    });
    tt.appendChild(tth);
    const tools = toolSummary(rows);
    if (!tools.length) {
      const tr = document.createElement('tr');
      const tdE = document.createElement('td');
      tdE.colSpan = 4; tdE.className = 'empty-note';
      tdE.textContent = 'Alet bilgisi girilmemiş. "Eksik Kontak Bilgilerini Doldur" ile tamamlayabilirsiniz.';
      tr.appendChild(tdE); tt.appendChild(tr);
    }
    tools.forEach((t) => {
      const tr = document.createElement('tr');
      [t.tool, t.positioner || '—', t.sizes.join(', ') || '—', t.count].forEach((v, i) => {
        const e = document.createElement('td');
        e.textContent = v;
        if (i === 0) e.className = 'b';
        tr.appendChild(e);
      });
      tt.appendChild(tr);
    });
    toolCol.appendChild(tt);
    side.appendChild(toolCol);

    const cCol = h('div', 'drawing-col');
    cCol.appendChild(h('div', 'section-title', 'Kontak Sipariş Özeti'));
    const ct = document.createElement('table');
    ct.className = 'data-table';
    const cth = document.createElement('tr');
    ['Kontak P/N', 'Boyut', 'Tip', 'Adet', 'Konektörler'].forEach((t) => {
      const th = document.createElement('th'); th.textContent = t; cth.appendChild(th);
    });
    ct.appendChild(cth);
    contactSummary(rows).forEach((c) => {
      const tr = document.createElement('tr');
      [c.pn || '—', c.size || '—', c.type, c.count, c.refs.join(', ')].forEach((v, i) => {
        const e = document.createElement('td');
        e.textContent = v;
        if (i === 0) e.className = 'b';
        tr.appendChild(e);
      });
      ct.appendChild(tr);
    });
    cCol.appendChild(ct);
    side.appendChild(cCol);
    container.appendChild(side);

    /* --- Kabul kriterleri --- */
    container.appendChild(h('div', 'section-title', 'Kabul Kriterleri'));
    const acc = h('div', 'crimp-acceptance');
    [
      ['Görsel muayene', 'Tel telciklerinin tamamı kıvırma namlusunda olmalı; yalıtım kıvırma bölgesinde yalıtım kavranmış, ' +
        'iletken kıvırmasında dışarıda telcik kalmamış olmalıdır (IPC/WHMA-A-620 Sınıf 3).'],
      ['Çekme testi', 'Her kıvırma, AWG değerine karşılık gelen asgari çekme kuvvetinde kopmadan dayanmalıdır. ' +
        'Değerler yukarıdaki çizelgede uç bazında verilmiştir.'],
      ['Kıvırma yüksekliği', HCrimpSpec.CRIMP_HEIGHT_METHOD],
      ['Alet kalibrasyonu', 'Kıvırma aletleri kalibrasyon geçerlilik süresi içinde olmalı; her vardiya başında ' +
        'ilk parça onayı yapılmalıdır.']
    ].forEach(([t, d]) => {
      const item = h('div', 'crimp-acc-item');
      item.appendChild(h('div', 'crimp-acc-title', t));
      item.appendChild(h('div', 'crimp-acc-body', d));
      acc.appendChild(item);
    });
    container.appendChild(acc);
  }

  function init(opts) {
    container = opts.container;
    getState = opts.getState;
    onChange = opts.onChange;
    onEdit = opts.onEdit || opts.onChange;
  }

  window.HCrimp = { init, render, buildRows, toolSummary, contactSummary, toCsv };
})();
